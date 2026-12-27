import { BuddyId, LanguageCode, LearnerMode, LearnerProfile } from "@/types/lingolo";

const STORAGE_KEY = "lingolo_profiles_v1";
const ACTIVE_KEY = "lingolo_active_profile_v1";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createProfile(params: {
  id: string;
  name: string;
  mode: LearnerMode;
  buddy: BuddyId;
  nativeLanguage: LanguageCode;
  targetLanguage: LanguageCode;
}): LearnerProfile {
  return {
    id: params.id,
    name: params.name,
    mode: params.mode,
    buddy: params.buddy,
    nativeLanguage: params.nativeLanguage,
    targetLanguage: params.targetLanguage,
    accentByLanguage: {},
    register: "everyday",
    voiceGender: "female",
    speechSpeed: "learner",
    showPhoneticBridge: true,
    bridgeFadeLevel: 0,
    streakDays: 1,
    lastActiveDate: todayIso(),
    completedUnits: {},
    passportStamps: [
      {
        id: "welcome-stamp",
        language: params.targetLanguage,
        title: "First Passport Issued",
        emoji: "🛂",
        earnedAt: Date.now(),
      },
    ],
    fsrsCards: {},
    tracedGlyphs: {},
    practiceLogs: [
      {
        id: "seed-1",
        timestamp: Date.now() - 1000 * 60 * 15,
        language: params.targetLanguage,
        type: "lesson",
        summary: "Started Lingolo immersion journey!",
        score: 94,
      },
    ],
    fluencyMetrics: {
      speaking: params.mode === "kid" ? 42 : 35,
      listening: params.mode === "kid" ? 48 : 40,
      activeRecall: 36,
      scriptLiteracy: 32,
    },
  };
}

export function getDefaultProfiles(): LearnerProfile[] {
  const kidProfile = createProfile({
    id: "kid-explorer",
    name: "Little Explorer",
    mode: "kid",
    buddy: "pip",
    nativeLanguage: "en",
    targetLanguage: "es",
  });
  kidProfile.completedUnits["es:unit-1"] = true;
  kidProfile.streakDays = 7;
  kidProfile.passportStamps.push({
    id: "stamp-es-1",
    language: "es",
    title: "Friendly Greeter",
    emoji: "🤝",
    earnedAt: Date.now() - 86400000,
  });

  const adultProfile = createProfile({
    id: "adult-mastery",
    name: "Adult Learner",
    mode: "adult",
    buddy: "kavi",
    nativeLanguage: "en",
    targetLanguage: "kn",
  });
  adultProfile.streakDays = 4;

  return [kidProfile, adultProfile];
}

export function loadProfiles(): {
  profiles: LearnerProfile[];
  activeId: string;
} {
  if (typeof window === "undefined") {
    const defaults = getDefaultProfiles();
    return { profiles: defaults, activeId: defaults[0].id };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const activeRaw = window.localStorage.getItem(ACTIVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LearnerProfile[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const normalized = parsed.map((p) => ({
          ...p,
          voiceGender: p.voiceGender || "female",
          speechSpeed: p.speechSpeed || "learner",
        }));
        const activeId =
          normalized.find((p) => p.id === activeRaw)?.id ?? normalized[0].id;
        return { profiles: normalized, activeId };
      }
    }
  } catch {
    // ignore corrupted storage
  }
  const defaults = getDefaultProfiles();
  saveProfiles(defaults, defaults[0].id);
  return { profiles: defaults, activeId: defaults[0].id };
}

export function saveProfiles(
  profiles: LearnerProfile[],
  activeId: string
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
    window.localStorage.setItem(ACTIVE_KEY, activeId);
  } catch {
    // ignore quota error
  }
}

export const BUDDIES: Record<
  BuddyId,
  { name: string; emoji: string; tagline: string; color: string }
> = {
  pip: {
    name: "Pip the Fox",
    emoji: "🦊",
    tagline: "Curious explorer who cheers every spoken word!",
    color: "#FF6B35",
  },
  kavi: {
    name: "Kavi the Peacock",
    emoji: "🦚",
    tagline: "Loves Indian scripts, songs, and vivid stories!",
    color: "#0EA5E9",
  },
  luma: {
    name: "Luma the Panda",
    emoji: "🐼",
    tagline: "Master of Mandarin tones and calm pronunciation!",
    color: "#10B981",
  },
  rio: {
    name: "Rio the Toucan",
    emoji: "🦜",
    tagline: "Accent mimic who speaks 13 languages!",
    color: "#8B5CF6",
  },
};
