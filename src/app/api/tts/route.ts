import { NextRequest, NextResponse } from "next/server";
import {
  createGeminiInteraction,
  extractOutputAudio,
  getGeminiApiKey,
} from "@/lib/gemini";

// Bounded in-memory cache so tapping words repeatedly plays instantly
const ttsCache = new Map<string, { data: string; mimeType: string }>();
const MAX_CACHE = 140;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      text?: string;
      style?: string;
      voice?: string;
      slow?: boolean;
    };

    const text = (body.text || "").trim();
    if (!text) {
      return NextResponse.json({ error: "Missing text" }, { status: 400 });
    }

    if (!getGeminiApiKey()) {
      return NextResponse.json({ fallback: true, reason: "no_api_key" });
    }

    const voice = body.voice || "Kore";
    const paceHint = body.slow
      ? "spoken slowly and clearly syllable by syllable for a beginner learner"
      : "spoken naturally, warmly, and clearly";
    const style = body.style
      ? `${body.style}, ${paceHint}`
      : `warm native pronunciation, ${paceHint}`;

    const cacheKey = `${voice}|${style}|${text}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      return NextResponse.json({
        fallback: false,
        audioBase64: cached.data,
        mimeType: cached.mimeType,
        cached: true,
      });
    }

    const interaction = await createGeminiInteraction(
      {
        model: "gemini-3.8-flash-lite-tts",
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
          speech_config: [{ voice }],
        },
      },
      20000
    );

    const audio = extractOutputAudio(interaction);
    if (!audio) {
      return NextResponse.json({ fallback: true, reason: "empty_audio" });
    }

    if (ttsCache.size >= MAX_CACHE) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, audio);

    return NextResponse.json({
      fallback: false,
      audioBase64: audio.data,
      mimeType: audio.mimeType,
    });
  } catch (err) {
    console.warn("[Lingolo TTS fallback]", err instanceof Error ? err.message : err);
    return NextResponse.json({ fallback: true, reason: "tts_unavailable" });
  }
}
