import { NextResponse } from "next/server";
import { getGeminiApiKey } from "@/lib/gemini";

export const dynamic = "force-dynamic";

async function checkCloudTtsAvailable(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 900);
    const tokenRes = await fetch(
      "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
      {
        headers: { "Metadata-Flavor": "Google" },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!tokenRes.ok) return false;
    const { access_token } = (await tokenRes.json()) as {
      access_token?: string;
    };
    if (!access_token) return false;

    const probe = await fetch(
      "https://texttospeech.googleapis.com/v1/voices?languageCode=en-US",
      {
        headers: { Authorization: `Bearer ${access_token}` },
      }
    );
    return probe.ok;
  } catch {
    return false;
  }
}

export async function GET() {
  const geminiEnabled = Boolean(getGeminiApiKey());
  const cloudTtsEnabled = await checkCloudTtsAvailable();
  return NextResponse.json({
    ok: true,
    geminiEnabled,
    studioVoiceEnabled: cloudTtsEnabled || geminiEnabled,
    ttsEngine: cloudTtsEnabled
      ? "google-cloud-chirp3-hd"
      : geminiEnabled
      ? "gemini-3.8-flash-tts"
      : "browser-ranked",
    models: {
      tutor: "gemini-helium",
      tts: cloudTtsEnabled ? "google-cloud-chirp3-hd" : "gemini-3.8-flash-tts",
      liveVoice: "gemini-live-1",
    },
  });
}
