import { AccentOption, SpeechSpeed, VoiceGender } from "@/types/lingolo";

const clientAudioCache = new Map<string, string>(); // key -> objectURL
let activeAudio: HTMLAudioElement | null = null;

// Known robotic/novelty voices to heavily penalize when browser fallback is used
const ROBOTIC_VOICE_PATTERNS = [
  "compact",
  "albert",
  "bad news",
  "bahh",
  "bells",
  "boing",
  "bubbles",
  "cellos",
  "fred",
  "good news",
  "jester",
  "junior",
  "kathy",
  "organ",
  "ralph",
  "superstar",
  "trinoids",
  "whisper",
  "wobble",
  "zarvox",
  "espeak",
];

// High-quality neural/natural browser voice indicators
const NATURAL_VOICE_PATTERNS = [
  "premium",
  "enhanced",
  "natural",
  "neural",
  "google",
  "siri",
  "online",
  "wavenet",
  "chirp",
];

const FEMALE_NAME_HINTS = [
  "female",
  "woman",
  "samantha",
  "allison",
  "ava",
  "zoe",
  "nicky",
  "victoria",
  "karen",
  "moira",
  "serena",
  "kate",
  "marisol",
  "monica",
  "mónica",
  "paulina",
  "angelica",
  "jimena",
  "isabela",
  "amelie",
  "amélie",
  "audrey",
  "aurelie",
  "thomas", // handled below
  "anna",
  "petra",
  "helena",
  "tingting",
  "meijia",
  "sinji",
  "lekha",
  "vani",
  "swara",
  "sapna",
  "shruti",
  "sobhana",
  "dhwani",
  "aarohi",
  "tanishaa",
  "neerja",
  "heera",
  "kalpana",
  "veena",
  "sangeeta",
  "xiaoxiao",
  "elvira",
  "dalia",
  "denise",
  "katja",
  "sonia",
];

const MALE_NAME_HINTS = [
  "male",
  "man",
  "alex",
  "daniel",
  "oliver",
  "arthur",
  "evan",
  "nathan",
  "tom",
  "aaron",
  "jorge",
  "diego",
  "juan",
  "carlos",
  "alvaro",
  "thomas",
  "nicolas",
  "henri",
  "jean",
  "markus",
  "martin",
  "yannick",
  "conrad",
  "rishi",
  "neel",
  "prabhat",
  "madhur",
  "gagan",
  "mohan",
  "manohar",
  "midhun",
  "niranjan",
  "bashkar",
  "yunxi",
  "kangkang",
  "ryan",
  "andrew",
  "guy",
];

export function stopSpeaking(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function loadBrowserVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve([]);
      return;
    }
    const existing = window.speechSynthesis.getVoices();
    if (existing.length > 0) {
      resolve(existing);
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener("voiceschanged", finish, {
      once: true,
    });
    setTimeout(finish, 400);
  });
}

function pickBestBrowserVoice(
  voices: SpeechSynthesisVoice[],
  bcp47: string,
  gender: VoiceGender
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const targetLower = bcp47.toLowerCase();
  const langPrefix = targetLower.split("-")[0];

  const candidates = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(langPrefix)
  );
  if (candidates.length === 0) return null;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -9999;

  for (const voice of candidates) {
    const name = voice.name.toLowerCase();
    const lang = voice.lang.toLowerCase();
    let score = 0;

    if (lang === targetLower) score += 35;
    if (!voice.localService) score += 45; // Cloud neural browser voices (e.g. Chrome Google voices)

    for (const good of NATURAL_VOICE_PATTERNS) {
      if (name.includes(good)) score += 65;
    }
    for (const bad of ROBOTIC_VOICE_PATTERNS) {
      if (name.includes(bad)) score -= 120;
    }

    const isMaleHint = MALE_NAME_HINTS.some((h) => name.includes(h));
    const isFemaleHint =
      FEMALE_NAME_HINTS.some((h) => h !== "thomas" && name.includes(h)) &&
      !isMaleHint;

    if (gender === "male") {
      if (isMaleHint) score += 55;
      else if (isFemaleHint) score -= 25;
    } else {
      if (isFemaleHint) score += 55;
      else if (isMaleHint) score -= 25;
    }

    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }

  return best;
}

async function speakWithBrowserFallback(
  text: string,
  bcp47: string,
  gender: VoiceGender,
  speed: SpeechSpeed
): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const voices = await loadBrowserVoices();
  const chosen = pickBestBrowserVoice(voices, bcp47, gender);

  return new Promise((resolve) => {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = chosen?.lang || bcp47;
    if (chosen) utterance.voice = chosen;
    utterance.rate = speed === "slow" ? 0.68 : speed === "native" ? 0.95 : 0.82;
    utterance.pitch = 1.0;

    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

function base64ToObjectUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

/**
 * Speaks a phrase in the learner's chosen regional accent & gender (Female / Male).
 * Tier 1: Gemini 3.8 Flash TTS (when GEMINI_API_KEY is set)
 * Tier 2: Google Cloud Chirp 3 HD / Neural2 TTS (automatic on Cloud Run!)
 * Tier 3: Smart-ranked natural browser voice (filters out robotic voices)
 */
export async function speakPhrase(options: {
  text: string;
  accent: AccentOption;
  gender?: VoiceGender;
  speed?: SpeechSpeed;
  slow?: boolean;
  preferAi?: boolean;
}): Promise<"gemini" | "cloud-tts" | "browser"> {
  const {
    text,
    accent,
    gender = "female",
    speed = "learner",
    slow = false,
    preferAi = true,
  } = options;
  stopSpeaking();

  const effectiveSpeed: SpeechSpeed = slow ? "slow" : speed;
  const voiceSpec = gender === "male" ? accent.maleVoice : accent.femaleVoice;
  const cacheKey = `${accent.id}|${gender}|${effectiveSpeed}|${text}`;
  const cachedUrl = clientAudioCache.get(cacheKey);
  if (cachedUrl) {
    await playObjectUrl(cachedUrl);
    return "cloud-tts";
  }

  if (preferAi) {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          style: accent.ttsStyle,
          geminiVoice: voiceSpec.gemini,
          cloudVoice: voiceSpec.cloudTts,
          cloudLang: voiceSpec.cloudLang,
          gender,
          speed: effectiveSpeed,
          slow,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          fallback?: boolean;
          audioBase64?: string;
          mimeType?: string;
          engine?: "gemini" | "cloud-tts";
        };
        if (!data.fallback && data.audioBase64) {
          const url = base64ToObjectUrl(
            data.audioBase64,
            data.mimeType || "audio/mpeg"
          );
          clientAudioCache.set(cacheKey, url);
          await playObjectUrl(url);
          return data.engine || "cloud-tts";
        }
      }
    } catch {
      // Fall through cleanly to ranked browser voice
    }
  }

  await speakWithBrowserFallback(text, accent.bcp47, gender, effectiveSpeed);
  return "browser";
}

function playObjectUrl(url: string): Promise<void> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    activeAudio = audio;
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      resolve();
    };
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      resolve();
    };
    audio.play().catch(() => resolve());
  });
}

export interface SpeechListenHandle {
  stop: () => void;
}

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startListening(options: {
  bcp47: string;
  onTranscript: (text: string, isFinal: boolean) => void;
  onEnd: () => void;
  onError?: (reason: string) => void;
}): SpeechListenHandle | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    options.onError?.("unsupported");
    options.onEnd();
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = options.bcp47;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  recognition.onresult = (event) => {
    const lastIdx = event.results.length - 1;
    const transcript = event.results[lastIdx]?.[0]?.transcript || "";
    const resultObj = event.results[lastIdx] as unknown as {
      isFinal?: boolean;
    };
    options.onTranscript(transcript, Boolean(resultObj?.isFinal));
  };
  recognition.onerror = (event) => {
    options.onError?.(event.error || "mic_error");
  };
  recognition.onend = () => {
    options.onEnd();
  };

  try {
    recognition.start();
  } catch {
    options.onError?.("start_failed");
    options.onEnd();
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    },
  };
}
