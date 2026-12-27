export type LanguageCode =
  | "es"
  | "fr"
  | "de"
  | "zh"
  | "en"
  | "hi"
  | "bn"
  | "kn"
  | "mr"
  | "ml"
  | "te"
  | "pa"
  | "gu";

export type ScriptFamily =
  | "latin"
  | "devanagari"
  | "bengali"
  | "kannada"
  | "malayalam"
  | "telugu"
  | "gurmukhi"
  | "gujarati"
  | "hanzi";

export type LanguageFamily =
  | "romance"
  | "germanic"
  | "sinitic"
  | "indo-aryan"
  | "dravidian";

export type RegisterMode = "everyday" | "formal";
export type LearnerMode = "kid" | "adult";
export type ThemePreference = "system" | "light" | "dark";
export type VoiceGender = "female" | "male";
export type SpeechSpeed = "slow" | "learner" | "native";
export type BuddyId = "pip" | "kavi" | "luma" | "rio";

export interface AccentOption {
  id: string;
  label: string;
  city: string;
  bcp47: string;
  ttsStyle: string;
  voiceName: string;
  femaleVoice: {
    gemini: string;
    cloudTts: string;
    cloudLang: string;
  };
  maleVoice: {
    gemini: string;
    cloudTts: string;
    cloudLang: string;
  };
}

export interface LanguageMeta {
  code: LanguageCode;
  name: string;
  nativeName: string;
  regionTag: string;
  flag: string;
  scriptName: string;
  scriptFamily: ScriptFamily;
  family: LanguageFamily;
  wordOrder: "SVO" | "SOV";
  accentColor: string;
  heroGradient: string;
  greeting: string;
  greetingRomanized: string;
  accents: AccentOption[];
  registerNote: string;
}

export interface RegisterVariant {
  text: string;
  romanization: string;
  sentence: string;
  sentenceRomanization: string;
  sentenceGloss: string;
}

export interface VocabItem {
  id: string;
  conceptId: string;
  unitId: string;
  visualKey: string;
  englishMeaning: string;
  category: "greeting" | "object" | "food" | "travel";
  everyday: RegisterVariant;
  formal: RegisterVariant;
  pronunciationTip: string;
  culturalNote: string;
  toneMarks?: number[]; // For Mandarin 1-4 + 5 neutral
}

export interface LessonUnit {
  id: string;
  number: number;
  title: string;
  kidTitle: string;
  subtitle: string;
  sceneTheme: "plaza" | "bedroom" | "cafe" | "adventure";
  passportStampTitle: string;
  passportStampEmoji: string;
  itemIds: string[];
}

export interface ConversationWorld {
  id: string;
  language: LanguageCode;
  title: string;
  kidTitle: string;
  setting: string;
  characterName: string;
  characterRole: string;
  characterEmoji: string;
  difficulty: "Explorer" | "Conversational" | "Local Pro";
  missionGoal: string;
  openingLine: string;
  openingRomanized: string;
  openingMeaning: string;
  starterHints: Array<{
    text: string;
    romanization: string;
    meaning: string;
  }>;
  passportStamp: string;
}

export interface AbugidaConsonant {
  char: string;
  roman: string;
  soundTip: string;
  group: "Unaspirated" | "Aspirated" | "Retroflex" | "Flowing";
}

export interface AbugidaMatra {
  sign: string; // empty string for inherent 'a'
  vowelChar: string;
  roman: string;
  exampleSound: string;
}

export interface HanziRadicalCard {
  char: string;
  pinyin: string;
  tone: 1 | 2 | 3 | 4;
  meaning: string;
  radicals: Array<{ part: string; meaning: string }>;
  story: string;
}

export interface PhonemeLabCard {
  symbol: string;
  exampleWord: string;
  exampleMeaning: string;
  mouthGuide: string;
  contrastPair: string;
}

export interface ScriptStudioPack {
  language: LanguageCode;
  mode: "abugida" | "hanzi" | "phoneme";
  headline: string;
  subtitle: string;
  consonants?: AbugidaConsonant[];
  matras?: AbugidaMatra[];
  radicals?: HanziRadicalCard[];
  phonemes?: PhonemeLabCard[];
  traceCharacters: Array<{ char: string; roman: string; label: string }>;
}

export interface FSRSCardState {
  itemId: string;
  language: LanguageCode;
  stability: number; // days
  difficulty: number; // 1..10
  reps: number;
  lapses: number;
  lastReviewedAt: number;
  dueAt: number;
  mastery: number; // 0..100
}

export interface PassportStamp {
  id: string;
  language: LanguageCode;
  title: string;
  emoji: string;
  earnedAt: number;
}

export interface PracticeLog {
  id: string;
  timestamp: number;
  language: LanguageCode;
  type: "lesson" | "voice-world" | "script" | "snap" | "story";
  summary: string;
  spokenPhrase?: string;
  score?: number;
}

export interface LearnerProfile {
  id: string;
  name: string;
  mode: LearnerMode;
  buddy: BuddyId;
  nativeLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  accentByLanguage: Partial<Record<LanguageCode, string>>;
  register: RegisterMode;
  voiceGender: VoiceGender;
  speechSpeed: SpeechSpeed;
  showPhoneticBridge: boolean;
  bridgeFadeLevel: number; // 0 = full bridge, 1 = hover/hint only, 2 = pure native script
  streakDays: number;
  lastActiveDate: string;
  completedUnits: Record<string, boolean>; // `${lang}:${unitId}`
  completedPathSteps?: Record<string, boolean>; // `${lang}:${stepId}`
  passportStamps: PassportStamp[];
  fsrsCards: Record<string, FSRSCardState>; // `${lang}:${itemId}`
  tracedGlyphs: Record<string, number>;
  practiceLogs: PracticeLog[];
  fluencyMetrics: {
    speaking: number;
    listening: number;
    activeRecall: number;
    scriptLiteracy: number;
  };
}
