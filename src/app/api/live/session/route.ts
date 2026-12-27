import { NextRequest, NextResponse } from "next/server";
import {
  createGeminiInteraction,
  getGeminiApiKey,
  mintLiveAuthToken,
} from "@/lib/gemini";
import { LANGUAGE_MAP } from "@/data/languages";
import { LanguageCode, LearnerMode, RegisterMode, VoiceGender } from "@/types/lingolo";

export async function POST(req: NextRequest) {
  try {
    if (!getGeminiApiKey()) {
      return NextResponse.json({
        fallback: true,
        reason: "Add GEMINI_API_KEY in .env.local to unlock real-time Gemini Live WebRTC voice calls!",
      });
    }

    const body = (await req.json()) as {
      targetLanguage: LanguageCode;
      nativeLanguage: LanguageCode;
      accentId?: string;
      voiceGender?: VoiceGender;
      learnerMode: LearnerMode;
      register: RegisterMode;
      characterName: string;
      characterRole: string;
      setting: string;
      missionGoal: string;
    };

    const targetMeta = LANGUAGE_MAP[body.targetLanguage] ?? LANGUAGE_MAP.es;
    const nativeMeta = LANGUAGE_MAP[body.nativeLanguage] ?? LANGUAGE_MAP.en;
    const accent =
      targetMeta.accents.find((a) => a.id === body.accentId) ??
      targetMeta.accents[0];

    const systemInstruction = [
      `You are ${body.characterName}, a ${body.characterRole} in ${body.setting}.`,
      `You are having a warm, joyful, real-time spoken voice roleplay to help a ${body.learnerMode === "kid" ? "child/young explorer" : "adult learner"} practice ${targetMeta.name} (${accent.label} accent).`,
      `Their native language is ${nativeMeta.name}. Use ${body.register === "everyday" ? "natural everyday spoken" : "polite formal"} ${targetMeta.name}.`,
      `Mission goal: ${body.missionGoal}.`,
      `Rules: Keep every turn short (1-2 sentences), speak clearly in authentic ${accent.label} ${targetMeta.name}, celebrate every attempt warmly, gently recast mistakes without breaking character, and if they hesitate or ask in ${nativeMeta.name}, give a quick friendly hint and invite them to try repeating in ${targetMeta.name}!`,
    ].join(" ");

    const interaction = await createGeminiInteraction(
      {
        model: "gemini-live-1",
        store: false,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: "minimal",
          speech_config: [
            {
              voice:
                body.voiceGender === "male"
                  ? accent.maleVoice.gemini
                  : accent.femaleVoice.gemini,
              language: accent.bcp47,
            },
          ],
        },
      },
      20000
    );

    if (!interaction.id) {
      throw new Error("Live interaction did not return an ID");
    }

    const authToken = await mintLiveAuthToken(interaction.id);

    return NextResponse.json({
      fallback: false,
      interactionId: interaction.id,
      authToken,
      webrtcEndpoint: `https://generativelanguage.googleapis.com/v1beta/interactions/${encodeURIComponent(interaction.id)}:webrtc`,
    });
  } catch (err) {
    console.warn("[Lingolo Live session fallback]", err instanceof Error ? err.message : err);
    return NextResponse.json({
      fallback: true,
      reason: err instanceof Error ? err.message : "Live voice unavailable",
    });
  }
}
