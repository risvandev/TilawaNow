const routes = new Set(["/", "/library", "/downloads", "/read", "/reciters", "/dashboard", "/ai", "/settings", "/about", "/help", "/contact", "/donate"]);

/** Surah pages the assistant may link to: /read/18, /explained/18, /info/18 (1–114). */
const surahRoute = /^\/(read|explained|info)\/(\d{1,3})$/;

export function getAssistantPath(value: string): string | null {
  const path = value.split("|", 1)[0].trim().toLowerCase();
  if (routes.has(path)) return path;
  const match = path.match(surahRoute);
  if (match && Number(match[2]) >= 1 && Number(match[2]) <= 114) return `/${match[1]}/${Number(match[2])}`;
  return null;
}
