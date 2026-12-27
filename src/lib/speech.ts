import { AccentOption } from "@/types/lingolo";

const clientAudioCache = new Map<string, string>(); // key -> objectURL
let activeAudio: HTMLAudioElement | null = null;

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

function speakWithBrowserFallback(
  text: string,
  bcp47: string,
  slow: boolean
): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = bcp47;
    utterance.rate = slow ? 0.72 : 0.96;
    utterance.pitch = 1.02;

    const voices = window.speechSynthesis.getVoices();
    const exact = voices.find(
      (v) => v.lang.toLowerCase() === bcp47.toLowerCase()
    );
    const prefix = bcp47.split("-")[0].toLowerCase();
    const partial = voices.find((v) =>
      v.lang.toLowerCase().startsWith(prefix)
    );
    if (exact || partial) {
      utterance.voice = exact || partial || null;
    }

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
 * Speaks a phrase in the learner's selected regional accent.
 * Uses Gemini 3.8 Flash-Lite TTS (/api/tts) when configured, with
 * instant client caching and seamless browser Web Speech fallback.
 */
export async function speakPhrase(options: {
  text: string;
  accent: AccentOption;
  slow?: boolean;
  preferAi?: boolean;
}): Promise<"gemini" | "browser"> {
  const { text, accent, slow = false, preferAi = true } = options;
  stopSpeaking();

  const cacheKey = `${accent.id}|${slow ? "slow" : "normal"}|${text}`;
  const cachedUrl = clientAudioCache.get(cacheKey);
  if (cachedUrl) {
    await playObjectUrl(cachedUrl);
    return "gemini";
  }

  if (preferAi) {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          style: accent.ttsStyle,
          voice: accent.voiceName,
          slow,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          fallback?: boolean;
          audioBase64?: string;
          mimeType?: string;
        };
        if (!data.fallback && data.audioBase64) {
          const url = base64ToObjectUrl(
            data.audioBase64,
            data.mimeType || "audio/wav"
          );
          clientAudioCache.set(cacheKey, url);
          await playObjectUrl(url);
          return "gemini";
        }
      }
    } catch {
      // Fall through silently to browser speech
    }
  }

  await speakWithBrowserFallback(text, accent.bcp47, slow);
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
