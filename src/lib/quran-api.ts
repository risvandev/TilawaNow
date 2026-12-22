// Quran.com API Types and Utilities

export interface Surah {
  id: number;
  revelation_place: string;
  revelation_order: number;
  bismillah_pre: boolean;
  name_simple: string;
  name_complex: string;
  name_arabic: string;
  verses_count: number;
  pages: number[];
  translated_name: {
    language_name: string;
    name: string;
  };
}

export interface Word {
  id: number;
  position: number;
  audio_url: string | null;
  char_type_name: string;
  code_v2?: string;
  v2_page?: number;
  line_number: number;
  page_number: number;
  text_uthmani: string;
  text_imlaei?: string;
  translation?: {
    text: string;
    language_name: string;
  };
  transliteration?: {
    text: string;
    language_name: string;
  };
}

export interface Verse {
  id: number;
  verse_number: number;
  verse_key: string;
  hizb_number: number;
  rub_el_hizb_number: number;
  ruku_number: number;
  manzil_number: number;
  sajdah_number: number | null;
  page_number: number;
  juz_number: number;
  text_uthmani: string;
  text_imlaei?: string;
  words?: Word[];
  translations?: Translation[];
  audio?: {
    url: string;
    segments?: number[][];
  };
}

export interface Translation {
  resource_id: number;
  text: string;
}

export interface Reciter {
  id: number;
  reciter_name: string;
  style: string | null;
  translated_name: {
    name: string;
    language_name: string;
  };
}

export interface AudioFile {
  url: string;
  segments?: number[][];
}

export const BASE_URL = "https://api.quran.com/api/v4";
export const VERSE_AUDIO_BASE_URL = "https://verses.quran.com/";
export const CHAPTERS_URL = `${BASE_URL}/chapters`;

export const resolveScriptField = (script: string) =>
  script === "text_indopak" ? "text_indopak" :
  script === "text_uthmani_tajweed" ? "text_uthmani_tajweed" :
  script === "text_imlaei" ? "text_imlaei" :
  "text_uthmani";

// These URL builders are shared with the offline downloader, which must store
// exactly the requests the reader makes so the service worker can answer them.
export const versesByChapterUrl = (
  surahNumber: number,
  translationId: number,
  page: number,
  perPage: number,
  script: string,
  wbwLanguage: string,
) => {
  const scriptField = resolveScriptField(script);
  const wordFields = [...new Set([scriptField, "text_uthmani", "code_v2", "v2_page", "audio_url", "line_number", "page_number"])].join(",");
  return `${BASE_URL}/verses/by_chapter/${surahNumber}?language=${wbwLanguage}&word_translation_language=${wbwLanguage}&words=true&word_fields=${wordFields}&translations=${translationId}&fields=${scriptField}&per_page=${perPage}&page=${page}`;
};

export const chapterVerseAudiosUrl = (surahNumber: number, reciterId: number, perPage: number) =>
  `${BASE_URL}/verses/by_chapter/${surahNumber}?audio=${reciterId}&per_page=${perPage}&fields=text_uthmani`;

export const resolveVerseAudioUrl = (url: string) =>
  url.startsWith("http://") ? url.replace("http://", "https://") :
  url.startsWith("https://") ? url :
  url.startsWith("//") ? `https:${url}` :
  `${VERSE_AUDIO_BASE_URL}${url}`;

// Fetch all surahs
export const fetchSurahs = async (): Promise<Surah[]> => {
  const response = await fetch(CHAPTERS_URL, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error("Could not load the Surah list");
  const data = await response.json();
  if (!Array.isArray(data.chapters) || data.chapters.length === 0) throw new Error("Invalid Surah list");
  return data.chapters;
};

// Fetch single surah details
export const fetchSurah = async (surahNumber: number): Promise<Surah | null> => {
  try {
    const response = await fetch(`${BASE_URL}/chapters/${surahNumber}`);
    const data = await response.json();
    return data.chapter;
  } catch (error) {
    console.error("Error fetching surah:", error);
    return null;
  }
};

// Fetch surah info (context/summary)
export const fetchSurahInfo = async (surahNumber: number): Promise<any | null> => {
  try {
    const response = await fetch(`${BASE_URL}/chapters/${surahNumber}/info`);
    const data = await response.json();
    return data.chapter_info;
  } catch (error) {
    console.error("Error fetching surah info:", error);
    return null;
  }
};

// Curated list of popular translations available in Quran.com API v4.
// Check an id with /verses/by_chapter/1?translations=<id> before adding it:
// a withdrawn id returns verses with no translation at all. When removing
// one, map it to a replacement in the head script in app/layout.tsx.
export const AVAILABLE_TRANSLATIONS = [
  { id: 20, name: "Saheeh International", language: "English" },
  { id: 85, name: "Abdul Haleem", language: "English" },
  { id: 97, name: "Abul A'la Maududi", language: "Urdu" },
  { id: 31, name: "Muhammad Hamidullah", language: "French" },
  { id: 33, name: "Indonesian Islamic affairs ministry", language: "Indonesian" },
  { id: 83, name: "Muhammad Isa García", language: "Spanish" },
  { id: 77, name: "Turkish (Diyanet İşleri)", language: "Turkish" },
  { id: 79, name: "Abu Adel", language: "Russian" },
  { id: 122, name: "Azizul Haque al-Umari", language: "Hindi" },
];


// Curated list of popular Word-by-Word languages
export const AVAILABLE_WBW_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "ur", name: "Urdu" },
  { code: "id", name: "Indonesian" },
  { code: "hi", name: "Hindi" },
  { code: "bn", name: "Bengali" },
  { code: "tr", name: "Turkish" },
  { code: "ru", name: "Russian" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "fa", name: "Persian" },
  { code: "zh", name: "Chinese" },
  { code: "ta", name: "Tamil" },
];

// Fetch verses of a surah with translations and word data
export const fetchVerses = async (
  surahNumber: number,
  translationId: number = 20,
  page: number = 1,
  perPage: number = 50,
  script: string = "text_uthmani", // 'text_uthmani' | 'text_indopak' | 'text_imlaei' | 'text_uthmani_tajweed'
  wbwLanguage: string = "en"
): Promise<{ verses: Verse[]; pagination: any }> => {
  try {
    const response = await fetch(
      versesByChapterUrl(surahNumber, translationId, page, perPage, script, wbwLanguage),
      { signal: AbortSignal.timeout(15_000) }
    );
    if (!response.ok) throw new Error("Could not load verses");
    const data = await response.json();
    if (!Array.isArray(data.verses) || data.verses.length === 0) throw new Error("Invalid verse response");
    return {
      verses: data.verses,
      pagination: data.pagination,
    };
  } catch (error) {
    console.error("Error fetching verses:", error);
    return { verses: [], pagination: null };
  }
};

// Fetch audio for a specific verse
export const fetchVerseAudio = async (
  verseKey: string,
  reciterId: number = 7 // Default: Mishary Rashid Alafasy
): Promise<string | null> => {
  try {
    const response = await fetch(
      `${BASE_URL}/recitations/${reciterId}/by_ayah/${verseKey}`
    );
    const data = await response.json();
    if (data.audio_files && data.audio_files.length > 0) {
      return `https://verses.quran.com/${data.audio_files[0].url}`;
    }
    return null;
  } catch (error) {
    console.error("Error fetching verse audio:", error);
    return null;
  }
};

// Fetch single verse by key (e.g., "1:1")
export const fetchSingleVerse = async (
  verseKey: string,
  translationId: number = 20
): Promise<Verse | null> => {
  try {
    const response = await fetch(
      `${BASE_URL}/verses/by_key/${verseKey}?language=en&words=true&translations=${translationId}&fields=text_uthmani`
    );
    const data = await response.json();
    return data.verse;
  } catch (error) {
    console.error("Error fetching single verse:", error);
    return null;
  }
};

// Fetch all verse audios for a chapter (with word-level timing segments)
export const fetchChapterVerseAudios = async (
  surahNumber: number,
  reciterId: number = 7, // Default to Mishary
  perPage: number = 300
): Promise<Map<string, { url: string; segments: number[][] }>> => {
  const audioMap = new Map<string, { url: string; segments: number[][] }>();
  try {
    // Use the verses endpoint with ?audio= param — this is the ONLY endpoint
    // that returns word-level timing segments for highlighting
    const response = await fetch(
      chapterVerseAudiosUrl(surahNumber, reciterId, perPage),
      { signal: AbortSignal.timeout(10_000) }
    );
    const data = await response.json();
    if (data.verses) {
      data.verses.forEach((verse: { verse_key: string; audio?: { url: string; segments?: number[][] } }) => {
        if (verse.audio) {
          const url = resolveVerseAudioUrl(verse.audio.url);
          audioMap.set(verse.verse_key, {
            url,
            segments: verse.audio.segments || []
          });
        }
      });
    }
  } catch (error) {
    console.error("Error fetching chapter verse audios:", error);
  }
  return audioMap;
};

// Fetch chapter audio (full surah)
export const fetchChapterAudio = async (
  surahNumber: number,
  reciterId: number = 7
): Promise<string | null> => {
  try {
    const response = await fetch(
      `${BASE_URL}/chapter_recitations/${reciterId}/${surahNumber}`
    );
    const data = await response.json();
    return data.audio_file?.audio_url || null;
  } catch (error) {
    console.error("Error fetching chapter audio:", error);
    return null;
  }
};

// Fetch reciters list
export const fetchReciters = async (): Promise<Reciter[]> => {
  try {
    const response = await fetch(`${BASE_URL}/resources/recitations`);
    const data = await response.json();
    return data.recitations;
  } catch (error) {
    console.error("Error fetching reciters:", error);
    return [];
  }
};

// Fetch available translations
export const fetchTranslations = async () => {
  try {
    const response = await fetch(`${BASE_URL}/resources/translations`);
    const data = await response.json();
    return data.translations;
  } catch (error) {
    console.error("Error fetching translations:", error);
    return [];
  }
};

export interface VerseSearchResult {
  verse_key: string;
  text: string;
  translations?: { text: string }[];
}

export async function searchVerses(query: string, signal: AbortSignal): Promise<VerseSearchResult[]> {
  const params = new URLSearchParams({ q: query, size: "5", page: "1" });
  const response = await fetch(`${BASE_URL}/search?${params}`, { signal });
  if (!response.ok) throw new Error("Could not search Quran verses");
  const data = await response.json();
  return Array.isArray(data.search?.results) ? data.search.results : [];
}

// Recommended Tafsir Resource IDs (from Quran.com API v4)
export const TAFSIR_RESOURCES = {
  IBN_KATHIR_EN: 169,
  AL_MUYASSAR_AR: 16,
  AL_JALALAYN_AR: 2,
};

/**
 * Fetch Tafsir for a specific verse
 * @param verseKey format "1:1"
 * @param resourceId defaults to Ibn Kathir (English)
 */
export const fetchTafsir = async (
  verseKey: string,
  resourceId: number = TAFSIR_RESOURCES.IBN_KATHIR_EN
): Promise<{ text: string; resource_name?: string } | null> => {
  try {
    const response = await fetch(`${BASE_URL}/tafsirs/${resourceId}/by_ayah/${verseKey}`);
    const data = await response.json();
    if (!data || !data.tafsir) {
      return null;
    }
    return {
      text: data.tafsir.text,
      resource_name: data.tafsir.resource_name
    };
  } catch (error) {
    console.error("Error fetching tafsir:", verseKey, error);
    return null;
  }
};

/**
 * Fetch overview and metadata for a specific Surah
 * @param surahId 1-114
 */
export const fetchSurahOverview = async (
  surahId: number
): Promise<{ name: string; revelation_place: string; verses_count: number; info_text: string } | null> => {
  try {
    const [chapterRes, infoRes] = await Promise.all([
      fetch(`${BASE_URL}/chapters/${surahId}`),
      fetch(`${BASE_URL}/chapters/${surahId}/info`)
    ]);

    const chapterData = await chapterRes.json();
    const infoData = await infoRes.json();

    if (!chapterData?.chapter) return null;

    // The info text often contains HTML (e.g. <p>, <br>). We can strip it basic tags or let the AI summarize it.
    let cleanText = infoData?.chapter_info?.text || "No detailed info available.";
    cleanText = cleanText.replace(/<[^>]*>?/gm, ''); // Strip HTML tags for cleaner AI ingestion

    return {
      name: chapterData.chapter.name_simple,
      revelation_place: chapterData.chapter.revelation_place,
      verses_count: chapterData.chapter.verses_count,
      info_text: cleanText
    };
  } catch (error) {
    console.error("Error fetching surah info:", surahId, error);
    return null;
  }
};

// Core Reciters with known good segment data
// IDs based on Quran.com API v4
// IDs are Quran.com recitation IDs. `short` is used on cards and in the player;
// `arabic` is the name each reciter is best known by, shown on their channel.
export const AVAILABLE_RECITERS = [
  { id: 7, name: "Mishary Rashid Alafasy (Default)", short: "Mishary Alafasy", arabic: "العفاسي", style: "Murattal" },
  { id: 2, name: "AbdulBaset AbdulSamad", short: "AbdulBaset", arabic: "عبد الباسط", style: "Murattal" },
  { id: 1, name: "AbdulBaset AbdulSamad (Mujawwad)", short: "AbdulBaset (Mujawwad)", arabic: "عبد الباسط", style: "Mujawwad" },
  { id: 6, name: "Mahmoud Khalil Al-Husary", short: "Al-Husary", arabic: "الحصري", style: "Murattal" },
  { id: 4, name: "Abu Bakr al-Shatri", short: "Abu Bakr al-Shatri", arabic: "الشاطري", style: "Murattal" },
  { id: 3, name: "Abdur-Rahman as-Sudais", short: "As-Sudais", arabic: "السديس", style: "Murattal" },
  { id: 5, name: "Hani Ar-Rifai", short: "Hani Ar-Rifai", arabic: "الرفاعي", style: "Murattal" },
  { id: 10, name: "Saud Al-Shuraim", short: "Saud Al-Shuraim", arabic: "الشريم", style: "Murattal" },
  { id: 9, name: "Mohamed Siddiq Al-Minshawi", short: "Al-Minshawi", arabic: "المنشاوي", style: "Murattal" },
];

export const getReciter = (reciterId: number) => AVAILABLE_RECITERS.find((r) => r.id === reciterId);
export const reciterDisplayName = (reciterId: number) =>
  getReciter(reciterId)?.name.replace(" (Default)", "") ?? `Reciter ${reciterId}`;

export const DEFAULT_RECITER_ID = 7;
export const RECITER_CHANGED_EVENT = "tilawa:reciter-changed";

export const getPreferredReciterId = (): number => {
  if (typeof window === "undefined") return DEFAULT_RECITER_ID;
  const saved = parseInt(localStorage.getItem("reciterId") || "", 10);
  return AVAILABLE_RECITERS.some((r) => r.id === saved) ? saved : DEFAULT_RECITER_ID;
};

export const setPreferredReciterId = (reciterId: number) => {
  localStorage.setItem("reciterId", String(reciterId));
  window.dispatchEvent(new Event(RECITER_CHANGED_EVENT));
};

export const getReciterShortName = (reciterId: number) =>
  AVAILABLE_RECITERS.find((r) => r.id === reciterId)?.short ?? `Reciter ${reciterId}`;

// Quran Statistics
export const QURAN_STATS = {
  totalAyahs: 6236,
  totalSurahs: 114,
  totalJuz: 30,
  totalPages: 604,
  totalWords: 77430,
  totalLetters: 323671,
};

// Popular Surahs for quick access
export const POPULAR_SURAHS = [
  { number: 1, name: "Al-Fatihah", arabicName: "الفاتحة", verses: 7 },
  { number: 18, name: "Al-Kahf", arabicName: "الكهف", verses: 110 },
  { number: 36, name: "Ya-Sin", arabicName: "يس", verses: 83 },
  { number: 55, name: "Ar-Rahman", arabicName: "الرحمن", verses: 78 },
  { number: 56, name: "Al-Waqi'ah", arabicName: "الواقعة", verses: 96 },
  { number: 67, name: "Al-Mulk", arabicName: "الملك", verses: 30 },
];

// Translation options with languages
export const TRANSLATIONS = [
  // English
  { id: "20", name: "Saheeh International", language: "English" },
  { id: "85", name: "Abdul Haleem", language: "English" },
  { id: "203", name: "Mustafa Khattab (Clear Quran)", language: "English" },
  { id: "84", name: "Mufti Taqi Usmani", language: "English" },
  { id: "95", name: "Dr. Ghali", language: "English" },
  { id: "22", name: "Pickthall", language: "English" },
  { id: "19", name: "Yusuf Ali", language: "English" },

  // Arabic
  { id: "78", name: "Tafsir Al-Muyassar", language: "Arabic" },
  { id: "91", name: "Tafsir Al-Waseet", language: "Arabic" },

  // Urdu
  { id: "97", name: "Fateh Muhammad Jalandhry", language: "Urdu" },
  { id: "234", name: "Abul Ala Maududi", language: "Urdu" },

  // Bengali
  { id: "161", name: "Muhiuddin Khan", language: "Bengali" },
  { id: "163", name: "Taisirul Quran", language: "Bengali" },

  // Indonesian
  { id: "33", name: "Indonesian Ministry of Religious Affairs", language: "Indonesian" },

  // Turkish
  { id: "77", name: "Diyanet İşleri", language: "Turkish" },
  { id: "112", name: "Elmalılı Hamdi Yazır", language: "Turkish" },

  // French
  { id: "31", name: "Muhammad Hamidullah", language: "French" },
  { id: "136", name: "Rashid Maash", language: "French" },

  // German
  { id: "27", name: "Bubenheim & Elyas", language: "German" },

  // Spanish
  { id: "140", name: "Isa Garcia", language: "Spanish" },

  // Russian
  { id: "45", name: "Elmir Kuliev", language: "Russian" },
  { id: "79", name: "Abu Adel", language: "Russian" },

  // Persian/Farsi
  { id: "29", name: "Ayatollah Makarem Shirazi", language: "Persian" },

  // Malay
  { id: "39", name: "Abdullah Muhammad Basmeih", language: "Malay" },

  // Hindi
  { id: "122", name: "Suhel Farooq Khan", language: "Hindi" },

  // Tamil
  { id: "229", name: "Jan Trust Foundation", language: "Tamil" },

  // Chinese
  { id: "109", name: "Ma Jian", language: "Chinese" },

  // Japanese
  { id: "35", name: "Japanese Translation", language: "Japanese" },

  // Korean
  { id: "219", name: "Korean Translation", language: "Korean" },

  // Portuguese
  { id: "43", name: "Samir El-Hayek", language: "Portuguese" },

  // Italian
  { id: "153", name: "Hamza Roberto Piccardo", language: "Italian" },

  // Dutch
  { id: "144", name: "Salomo Keyzer", language: "Dutch" },

  // Somali
  { id: "46", name: "Abdullahi Yusuf Ali", language: "Somali" },

  // Swahili
  { id: "48", name: "Ali Muhsin Al-Barwani", language: "Swahili" },

  // Thai
  { id: "211", name: "Thai Translation", language: "Thai" },

  // Vietnamese
  { id: "220", name: "Hasan Abdul-Karim", language: "Vietnamese" },

  // Malayalam
  { id: "37", name: "Cheriyamundam Abdul Hameed", language: "Malayalam" },
  { id: "80", name: "Muhammed Karakunnu", language: "Malayalam" },
];

// Group translations by language
export const getTranslationsByLanguage = () => {
  const grouped: { [key: string]: typeof TRANSLATIONS } = {};
  TRANSLATIONS.forEach((t) => {
    if (!grouped[t.language]) {
      grouped[t.language] = [];
    }
    grouped[t.language].push(t);
  });
  return grouped;
};

// --- Which reciter is playing ----------------------------------------------

// Folder of each reciter's verse audio on verses.quran.com.
const RECITER_AUDIO_FOLDERS: [string, number][] = [
  ["Alafasy/", 7], ["AbdulBaset/Murattal/", 2], ["AbdulBaset/Mujawwad/", 1], ["Shatri/", 4],
  ["Sudais/", 3], ["Rifai/", 5], ["Shuraym/", 10], ["Minshawi/Murattal/", 9], ["everyayah/Husary_64kbps/", 6],
];

/** The reciter of a verse audio URL, or null when it isn't one of ours. */
export function reciterFromAudioUrl(url: string | undefined | null): number | null {
  if (!url) return null;
  const path = url.replace(/^https?:\/\/[^/]+\//, "").replace(/^\/+/, "");
  return RECITER_AUDIO_FOLDERS.find(([folder]) => path.startsWith(folder))?.[1] ?? null;
}
