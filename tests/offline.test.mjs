import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { formatBytes } from "../src/lib/offline/format.ts";

// Load public/sw.js into a sandbox so its helpers can be called directly.
function loadServiceWorker() {
  const listeners = {};
  const sandbox = {
    self: { addEventListener: (type, fn) => { listeners[type] = fn; }, location: { origin: "https://app.test" } },
    caches: {},
    Response,
    Headers,
    URL,
    setTimeout,
    clearTimeout,
  };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), sandbox);
  return { sandbox, listeners };
}

const audio = () => new Response(new Uint8Array(Array.from({ length: 1000 }, (_, i) => i % 256)), {
  headers: { "Content-Type": "audio/mpeg" },
});
const ranged = (range) => new Request("https://verses.quran.com/a.mp3", range ? { headers: { Range: range } } : {});

test("the service worker registers install, activate and fetch handlers", () => {
  const { listeners } = loadServiceWorker();
  assert.deepEqual(Object.keys(listeners).sort(), ["activate", "fetch", "install"]);
});

test("saved audio answers byte-range requests so seeking works offline", async () => {
  const { sandbox } = loadServiceWorker();
  const rangeResponse = sandbox.rangeResponse;

  const middle = await rangeResponse(ranged("bytes=100-199"), audio());
  assert.equal(middle.status, 206);
  assert.equal(middle.headers.get("Content-Range"), "bytes 100-199/1000");
  assert.equal(middle.headers.get("Content-Type"), "audio/mpeg");
  const bytes = new Uint8Array(await middle.arrayBuffer());
  assert.equal(bytes.length, 100);
  assert.equal(bytes[0], 100);

  const open = await rangeResponse(ranged("bytes=900-"), audio());
  assert.equal(open.headers.get("Content-Range"), "bytes 900-999/1000");

  const suffix = await rangeResponse(ranged("bytes=-50"), audio());
  assert.equal(suffix.headers.get("Content-Range"), "bytes 950-999/1000");

  const pastEnd = await rangeResponse(ranged("bytes=500-5000"), audio());
  assert.equal(pastEnd.headers.get("Content-Range"), "bytes 500-999/1000");

  const invalid = await rangeResponse(ranged("bytes=2000-"), audio());
  assert.equal(invalid.status, 416);

  const whole = await rangeResponse(ranged(null), audio());
  assert.equal(whole.status, 200);
});

test("download sizes are readable", () => {
  assert.equal(formatBytes(0), "0 MB");
  assert.equal(formatBytes(48_192), "48 KB");
  assert.equal(formatBytes(7_900_000), "7.9 MB");
  assert.equal(formatBytes(348_000_000), "348 MB");
  assert.equal(formatBytes(1_722_899_470), "1.7 GB");
});
