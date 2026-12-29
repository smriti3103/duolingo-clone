const LANGUAGE_LOCALE_MAP: Record<string, string> = {
  Spanish: "es-ES",
  French: "fr-FR",
  Italian: "it-IT",
  Croatian: "hr-HR",
  German: "de-DE",
  Portuguese: "pt-PT",
  Dutch: "nl-NL",
  Swedish: "sv-SE",
  Polish: "pl-PL",
  Japanese: "ja-JP",
  Hindi: "hi-IN",
  Korean: "ko-KR",
  Chinese: "zh-CN",
  Russian: "ru-RU",
  Arabic: "ar-SA",
  Turkish: "tr-TR",
  Greek: "el-GR",
  Vietnamese: "vi-VN",
};

export const getLocaleForCourse = (courseTitle?: string | null): string => {
  if (!courseTitle) return "en-US";
  return LANGUAGE_LOCALE_MAP[courseTitle] ?? "en-US";
};

/**
 * Strips parenthesized romanization (e.g. "男 (otoko)" -> "男")
 * so speech synthesis pronounces the native script naturally.
 */
export const stripRomanization = (text: string): string => {
  return text.replace(/\s*\([^)]*\)\s*/g, " ").trim();
};

/**
 * Extracts a clean English meaning from challenge questions like:
 * - `"hello"` -> `hello`
 * - `Which one of these is "the man"?` -> `the man`
 */
export const extractEnglishMeaning = (question: string): string => {
  const quoted = question.match(/"([^"]+)"/);
  if (quoted?.[1]) return quoted[1].trim();
  return question.trim();
};

type SpeakOptions = {
  text: string;
  audioSrc?: string | null;
  languageTitle?: string | null;
  rate?: number;
};

let activeAudio: HTMLAudioElement | null = null;

export const speakWord = ({
  text,
  audioSrc,
  languageTitle,
  rate = 0.95,
}: SpeakOptions): void => {
  if (typeof window === "undefined") return;

  // Cancel any ongoing speech or MP3 playback
  try {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore cleanup errors
  }

  const speakWithSynthesis = () => {
    if (!("speechSynthesis" in window)) return;
    const spokenText = stripRomanization(text);
    if (!spokenText) return;

    const utterance = new SpeechSynthesisUtterance(spokenText);
    const locale = getLocaleForCourse(languageTitle);
    utterance.lang = locale;
    utterance.rate = rate;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ??
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(locale.split("-")[0].toLowerCase())
      );

    if (matchedVoice) utterance.voice = matchedVoice;
    window.speechSynthesis.speak(utterance);
  };

  if (audioSrc) {
    try {
      const audio = new Audio(audioSrc);
      audio.playbackRate = rate;
      activeAudio = audio;
      audio.play().catch(() => {
        speakWithSynthesis();
      });
      return;
    } catch {
      speakWithSynthesis();
      return;
    }
  }

  speakWithSynthesis();
};
