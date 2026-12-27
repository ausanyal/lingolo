import { NextRequest, NextResponse } from "next/server";
import {
  createGeminiInteraction,
  extractOutputAudio,
  getGeminiApiKey,
} from "@/lib/gemini";

// Bounded in-memory cache so repeated clicks play with zero latency
const ttsCache = new Map<
  string,
  { data: string; mimeType: string; engine: "gemini" | "cloud-tts" }
>();
const MAX_CACHE = 240;

let cachedMetadataToken: { token: string; expiresAt: number } | null = null;

async function getCloudRunAccessToken(): Promise<string | null> {
  if (process.env.GOOGLE_CLOUD_ACCESS_TOKEN) {
    return process.env.GOOGLE_CLOUD_ACCESS_TOKEN;
  }
  const now = Date.now();
  if (cachedMetadataToken && cachedMetadataToken.expiresAt > now + 30_000) {
    return cachedMetadataToken.token;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(
      "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
      {
        headers: { "Metadata-Flavor": "Google" },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!data.access_token) return null;
    cachedMetadataToken = {
      token: data.access_token,
      expiresAt: now + (data.expires_in || 3000) * 1000,
    };
    return data.access_token;
  } catch {
    return null;
  }
}

async function synthesizeWithGoogleCloudTTS(params: {
  text: string;
  cloudLang: string;
  cloudVoice: string;
  gender: "female" | "male";
  speed: "slow" | "learner" | "native";
}): Promise<{ data: string; mimeType: string } | null> {
  const token = await getCloudRunAccessToken();
  if (!token) return null;

  const ssmlGender = params.gender === "male" ? "MALE" : "FEMALE";
  const rate =
    params.speed === "slow" ? 0.66 : params.speed === "native" ? 0.96 : 0.82;

  const makeRequest = async (useNamedVoice: boolean) => {
    const voicePayload = useNamedVoice
      ? {
          languageCode: params.cloudLang,
          name: params.cloudVoice,
        }
      : {
          languageCode: params.cloudLang,
          ssmlGender,
        };

    const audioConfig: Record<string, unknown> = {
      audioEncoding: "MP3",
      speakingRate: rate,
    };

    const res = await fetch(
      "https://texttospeech.googleapis.com/v1/text:synthesize",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          input: { text: params.text },
          voice: voicePayload,
          audioConfig,
        }),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { audioContent?: string };
    if (!json.audioContent) return null;
    return { data: json.audioContent, mimeType: "audio/mpeg" };
  };

  // Try requested Chirp 3 HD / Wavenet studio voice first, then automatic gender-matched Neural2/Wavenet fallback
  const named = await makeRequest(true);
  if (named) return named;
  return makeRequest(false);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      text?: string;
      style?: string;
      geminiVoice?: string;
      cloudVoice?: string;
      cloudLang?: string;
      gender?: "female" | "male";
      speed?: "slow" | "learner" | "native";
      slow?: boolean;
    };

    const text = (body.text || "").trim();
    if (!text) {
      return NextResponse.json({ error: "Missing text" }, { status: 400 });
    }

    const gender: "female" | "male" = body.gender === "male" ? "male" : "female";
    const speed: "slow" | "learner" | "native" = body.slow
      ? "slow"
      : body.speed === "slow" || body.speed === "native"
      ? body.speed
      : "learner";
    const geminiVoice =
      body.geminiVoice || (gender === "male" ? "Charon" : "Aoede");
    const cloudLang = body.cloudLang || "en-US";
    const cloudVoice =
      body.cloudVoice ||
      (gender === "male"
        ? "en-US-Chirp3-HD-Charon"
        : "en-US-Chirp3-HD-Aoede");

    const cacheKey = `${gender}|${geminiVoice}|${cloudVoice}|${speed}|${text}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      return NextResponse.json({
        fallback: false,
        audioBase64: cached.data,
        mimeType: cached.mimeType,
        engine: cached.engine,
        cached: true,
      });
    }

    // TIER 1 (Cost-Saver): Google Cloud Text-to-Speech Chirp 3 HD (1M free chars/month on Cloud Run!)
    try {
      const cloudAudio = await synthesizeWithGoogleCloudTTS({
        text,
        cloudLang,
        cloudVoice,
        gender,
        speed,
      });
      if (cloudAudio) {
        saveCache(cacheKey, { ...cloudAudio, engine: "cloud-tts" });
        return NextResponse.json({
          fallback: false,
          audioBase64: cloudAudio.data,
          mimeType: cloudAudio.mimeType,
          engine: "cloud-tts",
        });
      }
    } catch (err) {
      console.warn(
        "[Lingolo Cloud TTS fallback]",
        err instanceof Error ? err.message : err
      );
    }

    // TIER 2: Gemini 3.8 Flash TTS (used when Cloud TTS is unavailable, e.g. local dev with GEMINI_API_KEY)
    if (getGeminiApiKey()) {
      try {
        const paceHint =
          speed === "slow"
            ? "spoken very slowly, calmly, and clearly syllable by syllable for a beginner learner"
            : speed === "native"
            ? "spoken at a natural conversational native pace with lifelike prosody"
            : "spoken calmly, gently, and clearly at an unhurried learner-friendly pace with natural human warmth";
        const genderHint =
          gender === "male" ? "warm male voice" : "warm female voice";
        const style = body.style
          ? `${genderHint}, ${body.style}, ${paceHint}`
          : `${genderHint}, ${paceHint}`;

        const interaction = await createGeminiInteraction(
          {
            model: "gemini-3.8-flash-tts",
            input: [
              {
                type: "user_input",
                content: [
                  {
                    type: "text",
                    text,
                    annotations: [
                      {
                        type: "speech_metadata",
                        style,
                      },
                    ],
                  },
                ],
              },
            ],
            response_format: { type: "audio" },
            generation_config: {
              speech_config: [{ voice: geminiVoice }],
            },
          },
          22000
        );

        const audio = extractOutputAudio(interaction);
        if (audio) {
          saveCache(cacheKey, { ...audio, engine: "gemini" });
          return NextResponse.json({
            fallback: false,
            audioBase64: audio.data,
            mimeType: audio.mimeType,
            engine: "gemini",
          });
        }
      } catch (err) {
        console.warn(
          "[Lingolo Gemini TTS fallback]",
          err instanceof Error ? err.message : err
        );
      }
    }

    // TIER 3: Smart Ranked Browser Voice fallback
    return NextResponse.json({ fallback: true, reason: "no_cloud_tts_configured" });
  } catch (err) {
    console.warn("[Lingolo TTS error]", err instanceof Error ? err.message : err);
    return NextResponse.json({ fallback: true, reason: "tts_error" });
  }
}

function saveCache(
  key: string,
  entry: { data: string; mimeType: string; engine: "gemini" | "cloud-tts" }
) {
  if (ttsCache.size >= MAX_CACHE) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, entry);
}
