import { NextResponse } from "next/server";
import { getGeminiApiKey } from "@/lib/gemini";

export async function GET() {
  const geminiEnabled = Boolean(getGeminiApiKey());
  return NextResponse.json({
    ok: true,
    geminiEnabled,
    models: {
      tutor: "gemini-helium",
      tts: "gemini-3.8-flash-lite-tts",
      liveVoice: "gemini-live-1",
    },
  });
}
