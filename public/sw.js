// TilawaNow service worker.
// - App pages: network first; the last copy is kept so the app opens offline.
// - /_next/static: content-addressed, cache first.
// - Quran.com API: network first, falling back to downloaded surahs.
// - Recitation audio and Mushaf fonts: served from downloads when saved.

const STATIC_CACHE = "tilawanow-static-v3";
const PAGES_CACHE = "tilawanow-pages-v1";
// Keep in sync with OFFLINE_CACHE in src/lib/offline/downloads.ts. Never
// delete it here: it holds what the user chose to download.
const OFFLINE_CACHE = "tilawanow-offline-v1";
const CURRENT_CACHES = [STATIC_CACHE, PAGES_CACHE, OFFLINE_CACHE];

const API_ORIGIN = "https://api.quran.com";
const MEDIA_ORIGINS = new Set([
  "https://verses.quran.com",
  "https://verses.quran.foundation",
  "https://mirrors.quranicaudio.com", // Al-Husary
]);
const NETWORK_TIMEOUT_MS = 6000;
const MAX_SAVED_PAGES = 60;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith("tilawanow-") && !CURRENT_CACHES.includes(name))
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

const withTimeout = (promise, ms) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("timeout")), ms);
  promise.then((value) => { clearTimeout(timer); resolve(value); }, (error) => { clearTimeout(timer); reject(error); });
});

const offlinePage = () => new Response(
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Offline · TilawaNow</title>
  <body style="font-family:system-ui,sans-serif;background:#000;color:#eee;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px">
  <div><h1 style="font-size:20px">You’re offline</h1>
  <p style="color:#aaa">This page hasn’t been saved on this device.</p>
  <p><a style="color:#fff" href="/downloads">Open your downloads</a></p></div></body>`,
  { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
);

async function savePage(path, response) {
  const cache = await caches.open(PAGES_CACHE);
  await cache.delete(path); // re-insert so the newest page is last
  await cache.put(path, response).catch(() => undefined);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_SAVED_PAGES)).map((key) => cache.delete(key)));
}

async function handleNavigation(event) {
  const { request } = event;
  const path = new URL(request.url).pathname;
  const fromPages = (p) => caches.match(p, { cacheName: PAGES_CACHE });
  const saved = (await fromPages(path)) || (await matchSaved(path));
  try {
    // On a slow connection only give up on the network when a saved copy can take over.
    const response = await (saved ? withTimeout(fetch(request), NETWORK_TIMEOUT_MS) : fetch(request));
    if (response.ok && response.type === "basic") event.waitUntil(savePage(path, response.clone()));
    return response;
  } catch {
    if (saved) return saved;
    // Send the user to their downloads, with the address bar matching the page.
    if (path !== "/downloads" && ((await fromPages("/downloads")) || (await matchSaved("/downloads")))) {
      return Response.redirect(new URL("/downloads?missing=1", self.location.origin).href, 302);
    }
    return offlinePage();
  }
}

async function handleStatic(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    const cache = await caches.open(STATIC_CACHE);
    await cache.put(request, response.clone()).catch(() => undefined);
  }
  return response;
}

// A downloaded surah is saved with the reader's settings at that time. If the
// reader now asks for another translation or script, the saved text is still
// better than nothing.
async function findSimilarApiResponse(cache, url) {
  const wantsAudio = url.searchParams.has("audio");
  const wantsWords = url.searchParams.get("words") === "true";
  for (const key of await cache.keys()) {
    const keyUrl = new URL(key.url);
    if (keyUrl.origin !== url.origin || keyUrl.pathname !== url.pathname) continue;
    if (wantsAudio && keyUrl.searchParams.get("audio") !== url.searchParams.get("audio")) continue;
    if (!wantsAudio && keyUrl.searchParams.has("audio")) continue;
    if (wantsWords !== (keyUrl.searchParams.get("words") === "true")) continue;
    return cache.match(key);
  }
  return undefined;
}

// Read saved downloads without creating an empty cache when there are none.
const matchSaved = (request) => caches.match(request, { cacheName: OFFLINE_CACHE });

async function handleApi(request) {
  const saved = await matchSaved(request);
  try {
    // Only wait a bounded time when a saved copy can take over.
    const response = await (saved ? withTimeout(fetch(request), NETWORK_TIMEOUT_MS) : fetch(request));
    if (!response.ok && saved) return saved;
    return response;
  } catch (error) {
    if (saved) return saved;
    if (!(await caches.has(OFFLINE_CACHE))) throw error;
    const similar = await findSimilarApiResponse(await caches.open(OFFLINE_CACHE), new URL(request.url));
    if (similar) return similar;
    throw error;
  }
}

// Audio elements ask for byte ranges; answer them from the saved file.
async function rangeResponse(request, saved) {
  const range = request.headers.get("range");
  if (!range) return saved;
  const blob = await saved.blob();
  const size = blob.size;
  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!match) return new Response(blob, { status: 200, headers: saved.headers });
  let start = match[1] === "" ? NaN : Number(match[1]);
  let end = match[2] === "" ? NaN : Number(match[2]);
  if (Number.isNaN(start)) {
    start = Math.max(0, size - end);
    end = size - 1;
  } else if (Number.isNaN(end) || end >= size) {
    end = size - 1;
  }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": saved.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}

async function handleMedia(request) {
  const saved = await matchSaved(request.url);
  if (saved) return rangeResponse(request, saved);
  return fetch(request);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (request.mode === "navigate") event.respondWith(handleNavigation(event));
    else if (url.pathname.startsWith("/_next/static/")) event.respondWith(handleStatic(request));
    return;
  }
  if (url.origin === API_ORIGIN) {
    event.respondWith(handleApi(request));
    return;
  }
  if (MEDIA_ORIGINS.has(url.origin)) event.respondWith(handleMedia(request));
});
