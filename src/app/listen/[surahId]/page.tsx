import type { Metadata } from "next";
import { CHAPTERS_URL, DEFAULT_RECITER_ID, getReciter, reciterDisplayName } from "@/lib/quran-api";
import ListenView from "./ListenView";

type Params = { params: Promise<{ surahId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

async function resolve({ params, searchParams }: Params) {
  const [{ surahId }, query] = await Promise.all([params, searchParams]);
  const id = Number(surahId);
  const requested = Number(one(query.reciter));
  const reciterId = getReciter(requested) ? requested : DEFAULT_RECITER_ID;
  const verse = Number(one(query.verse)) || undefined;
  return { surahId: Number.isInteger(id) && id >= 1 && id <= 114 ? id : 0, reciterId, verse };
}

export async function generateMetadata(props: Params): Promise<Metadata> {
  const { surahId, reciterId, verse } = await resolve(props);
  if (!surahId) return { title: "TilawaNow" };
  let name = `Surah ${surahId}`;
  try {
    const response = await fetch(CHAPTERS_URL, { next: { revalidate: 86_400 } });
    const data = await response.json();
    const chapter = data.chapters?.find((c: { id: number }) => c.id === surahId);
    if (chapter) name = `${chapter.name_simple} (${chapter.translated_name.name})`;
  } catch { /* keep the generic name */ }
  const title = `${name}${verse && verse > 1 ? `, verse ${verse}` : ""}, recited by ${reciterDisplayName(reciterId)}`;
  return {
    title: `${title} · TilawaNow`,
    description: "Listen on TilawaNow, a free Quran app you can use offline.",
    openGraph: { title, description: "Listen on TilawaNow.", type: "music.song" },
  };
}

export default async function ListenPage(props: Params) {
  const { surahId, reciterId, verse } = await resolve(props);
  return <ListenView surahId={surahId} reciterId={reciterId} verse={verse} />;
}
