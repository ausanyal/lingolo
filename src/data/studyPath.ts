import { LanguageCode } from "@/types/lingolo";
import { LESSON_UNITS } from "./curriculum/units";
import { CONVERSATION_WORLDS } from "./curriculum/worlds";
import { LANGUAGE_MAP } from "./languages";

export type PathStepKind =
  | "lesson"
  | "script"
  | "voice-world"
  | "story"
  | "snap";

export interface StudyPathStep {
  id: string;
  stepNumber: number;
  chapter: 1 | 2;
  kind: PathStepKind;
  kindLabel: string;
  title: string;
  kidTitle: string;
  description: string;
  emoji: string;
  estimatedMinutes: number;
  unitId?: string;
  worldIndex?: number;
}

/**
 * Builds one clean, linear, zero-decision-fatigue Study Path for any of the 13 languages,
 * weaving Lessons, Script Studio, Live Voice Worlds, FSRS Stories, and Snap & Learn
 * into one cohesive guided journey — followed by Endless Mastery in Chapter 2!
 */
export function buildStudyPath(language: LanguageCode): StudyPathStep[] {
  const meta = LANGUAGE_MAP[language];
  const worlds = CONVERSATION_WORLDS[language];
  const world1 = worlds[0];
  const world2 = worlds[1] ?? worlds[0];
  const [u1, u2, u3, u4] = LESSON_UNITS;

  const scriptStepTitle =
    meta.scriptFamily === "hanzi"
      ? "4-Tone Curves & Radical Stories"
      : meta.scriptFamily === "latin"
      ? `${meta.name} Accent & Mouth Coach`
      : `${meta.scriptName} Matra Lego Lab`;

  const scriptStepDesc =
    meta.scriptFamily === "hanzi"
      ? "Hear all 4 Mandarin tones, decode visual character stories, and trace your first Hanzi."
      : meta.scriptFamily === "latin"
      ? "Master tricky native sounds with mouth-position guides and trace special characters."
      : "Snap consonants and vowel matras together like Lego and trace your first native letter.";

  return [
    // ===== CHAPTER 1: FOUNDATION TO FIRST REAL CONVERSATION =====
    {
      id: "step-1-greetings",
      stepNumber: 1,
      chapter: 1,
      kind: "lesson",
      kindLabel: "Scene Lesson",
      title: u1.title,
      kidTitle: u1.kidTitle,
      description: u1.subtitle,
      emoji: u1.passportStampEmoji,
      estimatedMinutes: 3,
      unitId: u1.id,
    },
    {
      id: "step-2-script",
      stepNumber: 2,
      chapter: 1,
      kind: "script",
      kindLabel: "Script & Sound Lab",
      title: scriptStepTitle,
      kidTitle: `Unlock ${meta.name} Sounds & Writing!`,
      description: scriptStepDesc,
      emoji: "🧩",
      estimatedMinutes: 3,
    },
    {
      id: "step-3-room",
      stepNumber: 3,
      chapter: 1,
      kind: "lesson",
      kindLabel: "Interactive Scene",
      title: u2.title,
      kidTitle: u2.kidTitle,
      description: u2.subtitle,
      emoji: u2.passportStampEmoji,
      estimatedMinutes: 4,
      unitId: u2.id,
    },
    {
      id: "step-4-world-1",
      stepNumber: 4,
      chapter: 1,
      kind: "voice-world",
      kindLabel: "Voice Milestone",
      title: world1.title,
      kidTitle: world1.kidTitle,
      description: `Put what you learned into a live conversation with ${world1.characterName}.`,
      emoji: world1.characterEmoji,
      estimatedMinutes: 3,
      worldIndex: 0,
    },
    {
      id: "step-5-food",
      stepNumber: 5,
      chapter: 1,
      kind: "lesson",
      kindLabel: "Scene Lesson",
      title: u3.title,
      kidTitle: u3.kidTitle,
      description: u3.subtitle,
      emoji: u3.passportStampEmoji,
      estimatedMinutes: 4,
      unitId: u3.id,
    },
    {
      id: "step-6-story",
      stepNumber: 6,
      chapter: 1,
      kind: "story",
      kindLabel: "Memory Checkpoint",
      title: "60-Second Personalized Mini-Story",
      kidTitle: "Interactive Story Checkpoint!",
      description: `FSRS weaves your ${meta.name} words into a voiced story right before you forget them.`,
      emoji: "📖",
      estimatedMinutes: 2,
    },
    {
      id: "step-7-travel",
      stepNumber: 7,
      chapter: 1,
      kind: "lesson",
      kindLabel: "Scene Lesson",
      title: u4.title,
      kidTitle: u4.kidTitle,
      description: u4.subtitle,
      emoji: u4.passportStampEmoji,
      estimatedMinutes: 4,
      unitId: u4.id,
    },
    {
      id: "step-8-finale",
      stepNumber: 8,
      chapter: 1,
      kind: "voice-world",
      kindLabel: "Chapter 1 Finale",
      title: world2.title,
      kidTitle: world2.kidTitle,
      description: `Complete your conversation with ${world2.characterName} to graduate Chapter 1!`,
      emoji: world2.characterEmoji,
      estimatedMinutes: 4,
      worldIndex: 1,
    },

    // ===== CHAPTER 2: ENDLESS REAL-WORLD FLUENCY LOOP =====
    {
      id: "step-9-snap-quest",
      stepNumber: 9,
      chapter: 2,
      kind: "snap",
      kindLabel: "Real-World Quest",
      title: "Snap & Learn Your Surroundings",
      kidTitle: "Camera Scavenger Hunt!",
      description: `Photograph an everyday object near you to add custom ${meta.name} words to your personal deck.`,
      emoji: "📸",
      estimatedMinutes: 2,
    },
    {
      id: "step-10-daily-story",
      stepNumber: 10,
      chapter: 2,
      kind: "story",
      kindLabel: "Daily Memory Loop",
      title: "Adaptive FSRS Review Story",
      kidTitle: "New Daily Adventure Story!",
      description: "Fresh story generated every session from the exact words your memory needs today.",
      emoji: "🧠",
      estimatedMinutes: 2,
    },
    {
      id: "step-11-native-voice",
      stepNumber: 11,
      chapter: 2,
      kind: "voice-world",
      kindLabel: "Native-Speed Challenge",
      title: `Local Pro: ${world1.title} (Pure Script)`,
      kidTitle: `Superstar Replay: ${world1.kidTitle}`,
      description: "Try holding the conversation at Native speed with phonetics turned off!",
      emoji: "🏆",
      estimatedMinutes: 4,
      worldIndex: 0,
    },
  ];
}
