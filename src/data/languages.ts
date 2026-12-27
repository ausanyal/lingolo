import { LanguageCode, LanguageMeta } from "@/types/lingolo";

export const LANGUAGES: LanguageMeta[] = [
  {
    code: "es",
    name: "Spanish",
    nativeName: "Español",
    regionTag: "Global",
    flag: "🇪🇸",
    scriptName: "Latin",
    scriptFamily: "latin",
    family: "romance",
    wordOrder: "SVO",
    accentColor: "#E63946",
    heroGradient: "from-rose-500 via-orange-500 to-amber-400",
    greeting: "¡Hola!",
    greetingRomanized: "OH-lah",
    registerNote: "Uses informal 'tú' with friends & kids, polite 'usted' with elders or formal service.",
    accents: [
      {
        id: "es-ES",
        label: "Madrid (Spain)",
        city: "Madrid",
        bcp47: "es-ES",
        ttsStyle: "warm, cheerful native Madrid Castilian Spanish accent, crisp pronunciation",
        voiceName: "Kore",
      },
      {
        id: "es-MX",
        label: "Mexico City",
        city: "Mexico City",
        bcp47: "es-MX",
        ttsStyle: "warm, melodic native Mexican Spanish accent, clear friendly pace",
        voiceName: "Aoede",
      },
      {
        id: "es-AR",
        label: "Buenos Aires",
        city: "Buenos Aires",
        bcp47: "es-AR",
        ttsStyle: "expressive native Rioplatense Argentine Spanish accent, welcoming tone",
        voiceName: "Puck",
      },
    ],
  },
  {
    code: "fr",
    name: "French",
    nativeName: "Français",
    regionTag: "Global",
    flag: "🇫🇷",
    scriptName: "Latin",
    scriptFamily: "latin",
    family: "romance",
    wordOrder: "SVO",
    accentColor: "#3B82F6",
    heroGradient: "from-blue-600 via-indigo-500 to-sky-400",
    greeting: "Bonjour !",
    greetingRomanized: "bohn-ZHOOR",
    registerNote: "Everyday speech uses 'tu' and lively contractions; polite speech uses 'vous'.",
    accents: [
      {
        id: "fr-FR",
        label: "Paris (France)",
        city: "Paris",
        bcp47: "fr-FR",
        ttsStyle: "natural Parisian French native accent, warm encouraging pace",
        voiceName: "Aoede",
      },
      {
        id: "fr-CA",
        label: "Montréal (Québec)",
        city: "Montréal",
        bcp47: "fr-CA",
        ttsStyle: "friendly Québecois French native accent, clear learner articulation",
        voiceName: "Kore",
      },
    ],
  },
  {
    code: "de",
    name: "German",
    nativeName: "Deutsch",
    regionTag: "Global",
    flag: "🇩🇪",
    scriptName: "Latin",
    scriptFamily: "latin",
    family: "germanic",
    wordOrder: "SVO",
    accentColor: "#D97706",
    heroGradient: "from-amber-500 via-orange-500 to-yellow-400",
    greeting: "Hallo!",
    greetingRomanized: "HAH-loh",
    registerNote: "Friends & kids use 'du'; polite strangers and workplaces use 'Sie'.",
    accents: [
      {
        id: "de-DE",
        label: "Berlin (Standard)",
        city: "Berlin",
        bcp47: "de-DE",
        ttsStyle: "clear standard High German native accent, warm and upbeat",
        voiceName: "Puck",
      },
      {
        id: "de-AT",
        label: "Vienna (Austria)",
        city: "Vienna",
        bcp47: "de-AT",
        ttsStyle: "gentle Austrian German native accent, friendly conversational rhythm",
        voiceName: "Kore",
      },
    ],
  },
  {
    code: "zh",
    name: "Mandarin",
    nativeName: "中文 (普通话)",
    regionTag: "Global",
    flag: "🇨🇳",
    scriptName: "Hanzi (汉字)",
    scriptFamily: "hanzi",
    family: "sinitic",
    wordOrder: "SVO",
    accentColor: "#DC2626",
    heroGradient: "from-red-600 via-rose-500 to-amber-500",
    greeting: "你好！",
    greetingRomanized: "nǐ hǎo",
    registerNote: "Everyday uses '你 (nǐ)'; respectful formal speech uses '您 (nín)'. Tones change word meaning!",
    accents: [
      {
        id: "zh-CN",
        label: "Beijing (Putonghua)",
        city: "Beijing",
        bcp47: "zh-CN",
        ttsStyle: "clear standard Beijing Mandarin Putonghua native accent with crisp four tones",
        voiceName: "Kore",
      },
      {
        id: "zh-TW",
        label: "Taipei (Guoyu)",
        city: "Taipei",
        bcp47: "zh-TW",
        ttsStyle: "soft warm Taiwanese Mandarin native accent with clear tones",
        voiceName: "Aoede",
      },
    ],
  },
  {
    code: "en",
    name: "English",
    nativeName: "English",
    regionTag: "Global",
    flag: "🌍",
    scriptName: "Latin",
    scriptFamily: "latin",
    family: "germanic",
    wordOrder: "SVO",
    accentColor: "#0EA5E9",
    heroGradient: "from-sky-500 via-cyan-500 to-teal-400",
    greeting: "Hello!",
    greetingRomanized: "heh-LOH",
    registerNote: "Everyday English uses warm contractions ('I'm', 'what's up'); formal uses fuller phrasing.",
    accents: [
      {
        id: "en-US",
        label: "American (US)",
        city: "San Francisco",
        bcp47: "en-US",
        ttsStyle: "warm, expressive standard American English native accent",
        voiceName: "Fola",
      },
      {
        id: "en-GB",
        label: "British (London)",
        city: "London",
        bcp47: "en-GB",
        ttsStyle: "crisp, friendly modern British English accent",
        voiceName: "Aoede",
      },
      {
        id: "en-IN",
        label: "Indian English",
        city: "Bengaluru",
        bcp47: "en-IN",
        ttsStyle: "clear, articulate educated Indian English accent, warm tone",
        voiceName: "Kore",
      },
    ],
  },
  {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    regionTag: "India",
    flag: "🇮🇳",
    scriptName: "Devanagari (देवनागरी)",
    scriptFamily: "devanagari",
    family: "indo-aryan",
    wordOrder: "SOV",
    accentColor: "#F97316",
    heroGradient: "from-orange-500 via-amber-500 to-rose-400",
    greeting: "नमस्ते!",
    greetingRomanized: "na-mas-TEY",
    registerNote: "Everyday friends use 'तुम (tum)'; respectful/polite speech uses 'आप (aap)'.",
    accents: [
      {
        id: "hi-IN-delhi",
        label: "Delhi (North)",
        city: "New Delhi",
        bcp47: "hi-IN",
        ttsStyle: "warm, natural North Indian Delhi Hindi native accent with crisp aspirated consonants",
        voiceName: "Kore",
      },
      {
        id: "hi-IN-mumbai",
        label: "Mumbai Conversational",
        city: "Mumbai",
        bcp47: "hi-IN",
        ttsStyle: "friendly, modern conversational Mumbai Hindi native accent",
        voiceName: "Puck",
      },
    ],
  },
  {
    code: "bn",
    name: "Bengali",
    nativeName: "বাংলা",
    regionTag: "India",
    flag: "🪷",
    scriptName: "Bengali (বাংলা)",
    scriptFamily: "bengali",
    family: "indo-aryan",
    wordOrder: "SOV",
    accentColor: "#10B981",
    heroGradient: "from-emerald-600 via-teal-500 to-lime-400",
    greeting: "নমস্কার!",
    greetingRomanized: "no-mosh-KAR",
    registerNote: "Everyday Cholti Bangla uses 'তুমি (tumi)'; polite formal uses 'আপনি (apni)' with distinct verb endings.",
    accents: [
      {
        id: "bn-IN",
        label: "Kolkata (West Bengal)",
        city: "Kolkata",
        bcp47: "bn-IN",
        ttsStyle: "warm, sweet native Kolkata Bengali Cholti Bhasha accent, melodic rounded vowels",
        voiceName: "Aoede",
      },
      {
        id: "bn-BD",
        label: "Dhaka",
        city: "Dhaka",
        bcp47: "bn-BD",
        ttsStyle: "friendly native Dhaka Bengali accent, natural conversational cadence",
        voiceName: "Kore",
      },
    ],
  },
  {
    code: "kn",
    name: "Kannada",
    nativeName: "ಕನ್ನಡ",
    regionTag: "India",
    flag: "🌻",
    scriptName: "Kannada (ಕನ್ನಡ)",
    scriptFamily: "kannada",
    family: "dravidian",
    wordOrder: "SOV",
    accentColor: "#EAB308",
    heroGradient: "from-yellow-500 via-amber-500 to-red-500",
    greeting: "ನಮಸ್ಕಾರ!",
    greetingRomanized: "na-mas-KAA-ra",
    registerNote: "Spoken Bengaluru Kannada smoothly contracts endings ('ಹೇಗಿದ್ದೀರಾ' → 'ಹೇಗಿದೀರಾ'); formal uses full literary endings.",
    accents: [
      {
        id: "kn-IN-blr",
        label: "Bengaluru Spoken",
        city: "Bengaluru",
        bcp47: "kn-IN",
        ttsStyle: "friendly, modern spoken Bengaluru Kannada native accent, natural everyday cadence",
        voiceName: "Kore",
      },
      {
        id: "kn-IN-mys",
        label: "Mysuru Classic",
        city: "Mysuru",
        bcp47: "kn-IN",
        ttsStyle: "crisp, melodious classic Mysuru Kannada native accent",
        voiceName: "Aoede",
      },
    ],
  },
  {
    code: "mr",
    name: "Marathi",
    nativeName: "मराठी",
    regionTag: "India",
    flag: "🧡",
    scriptName: "Devanagari (देवनागरी)",
    scriptFamily: "devanagari",
    family: "indo-aryan",
    wordOrder: "SOV",
    accentColor: "#EA580C",
    heroGradient: "from-orange-600 via-red-500 to-amber-400",
    greeting: "नमस्कार!",
    greetingRomanized: "na-mas-KAAR",
    registerNote: "Uses 'तू (tū)' with close friends & kids, and respectful 'तुम्ही (tumhī)' with elders or strangers.",
    accents: [
      {
        id: "mr-IN-pune",
        label: "Pune Standard",
        city: "Pune",
        bcp47: "mr-IN",
        ttsStyle: "crisp, articulate Pune Marathi native accent with clear retroflex ळ sound",
        voiceName: "Kore",
      },
      {
        id: "mr-IN-mum",
        label: "Mumbai Everyday",
        city: "Mumbai",
        bcp47: "mr-IN",
        ttsStyle: "warm, upbeat everyday Mumbai Marathi native accent",
        voiceName: "Puck",
      },
    ],
  },
  {
    code: "ml",
    name: "Malayalam",
    nativeName: "മലയാളം",
    regionTag: "India",
    flag: "🌴",
    scriptName: "Malayalam (മലയാളം)",
    scriptFamily: "malayalam",
    family: "dravidian",
    wordOrder: "SOV",
    accentColor: "#059669",
    heroGradient: "from-emerald-500 via-green-500 to-cyan-500",
    greeting: "നമസ്കാരം!",
    greetingRomanized: "na-mas-KAA-ram",
    registerNote: "Everyday Kerala speech flows rapidly and drops textbook endings; polite speech adds '-ഓ' / respectful 'നിങ്ങൾ / താങ്കൾ'.",
    accents: [
      {
        id: "ml-IN-kochi",
        label: "Kochi (Central Kerala)",
        city: "Kochi",
        bcp47: "ml-IN",
        ttsStyle: "warm, rhythmic Kochi Malayalam native accent, crisp retroflex sounds",
        voiceName: "Aoede",
      },
      {
        id: "ml-IN-tvm",
        label: "Thiruvananthapuram",
        city: "Thiruvananthapuram",
        bcp47: "ml-IN",
        ttsStyle: "melodic southern Kerala Malayalam native accent, gentle learner pace",
        voiceName: "Kore",
      },
    ],
  },
  {
    code: "te",
    name: "Telugu",
    nativeName: "తెలుగు",
    regionTag: "India",
    flag: "✨",
    scriptName: "Telugu (తెలుగు)",
    scriptFamily: "telugu",
    family: "dravidian",
    wordOrder: "SOV",
    accentColor: "#7C3AED",
    heroGradient: "from-violet-600 via-purple-500 to-fuchsia-400",
    greeting: "నమస్కారం!",
    greetingRomanized: "na-mas-KAA-ram",
    registerNote: "Known as the 'Italian of the East' for vowel-ending words! Add '-అండి (-andi)' to instantly make any phrase warmly polite.",
    accents: [
      {
        id: "te-IN-hyd",
        label: "Hyderabad",
        city: "Hyderabad",
        bcp47: "te-IN",
        ttsStyle: "warm, lively Hyderabad Telugu native accent with clear musical vowel endings",
        voiceName: "Kore",
      },
      {
        id: "te-IN-vja",
        label: "Vijayawada (Coastal)",
        city: "Vijayawada",
        bcp47: "te-IN",
        ttsStyle: "crisp, melodious coastal Andhra Telugu native accent",
        voiceName: "Aoede",
      },
    ],
  },
  {
    code: "pa",
    name: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    regionTag: "India",
    flag: "💛",
    scriptName: "Gurmukhi (ਗੁਰਮੁਖੀ)",
    scriptFamily: "gurmukhi",
    family: "indo-aryan",
    wordOrder: "SOV",
    accentColor: "#F59E0B",
    heroGradient: "from-amber-500 via-yellow-500 to-orange-500",
    greeting: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ!",
    greetingRomanized: "sat sree a-KAAL",
    registerNote: "Punjabi is a tonal Indo-Aryan language! Adding 'ਜੀ (ji)' adds warmth and respect to almost every phrase.",
    accents: [
      {
        id: "pa-IN-amr",
        label: "Amritsar (Majhi)",
        city: "Amritsar",
        bcp47: "pa-IN",
        ttsStyle: "energetic, joyful Amritsar Majhi Punjabi native accent with natural Punjabi tones",
        voiceName: "Puck",
      },
      {
        id: "pa-IN-chd",
        label: "Chandigarh",
        city: "Chandigarh",
        bcp47: "pa-IN",
        ttsStyle: "warm, clear Chandigarh Punjabi native accent, friendly conversational rhythm",
        voiceName: "Kore",
      },
    ],
  },
  {
    code: "gu",
    name: "Gujarati",
    nativeName: "ગુજરાતી",
    regionTag: "India",
    flag: "🪁",
    scriptName: "Gujarati (ગુજરાતી)",
    scriptFamily: "gujarati",
    family: "indo-aryan",
    wordOrder: "SOV",
    accentColor: "#EC4899",
    heroGradient: "from-pink-500 via-rose-500 to-orange-400",
    greeting: "નમસ્તે! કેમ છો?",
    greetingRomanized: "na-mas-TEY! kem chho?",
    registerNote: "Notice Gujarati script drops the top bar (shirorekha) of Devanagari! Uses 'તું (tū)' casually and 'તમે (tame)' politely.",
    accents: [
      {
        id: "gu-IN-amd",
        label: "Ahmedabad (Standard)",
        city: "Ahmedabad",
        bcp47: "gu-IN",
        ttsStyle: "warm, cheerful Ahmedabad Gujarati native accent, clear melodic vowels",
        voiceName: "Aoede",
      },
      {
        id: "gu-IN-srt",
        label: "Surat",
        city: "Surat",
        bcp47: "gu-IN",
        ttsStyle: "friendly, expressive Surat Gujarati native accent",
        voiceName: "Kore",
      },
    ],
  },
];

export const LANGUAGE_MAP: Record<LanguageCode, LanguageMeta> = Object.fromEntries(
  LANGUAGES.map((lang) => [lang.code, lang])
) as Record<LanguageCode, LanguageMeta>;

export function getCognateBridgeTip(
  nativeCode: LanguageCode,
  targetCode: LanguageCode
): string {
  if (nativeCode === targetCode) {
    return "Refining native nuance, regional accents, and expressive speaking style.";
  }
  const src = LANGUAGE_MAP[nativeCode];
  const tgt = LANGUAGE_MAP[targetCode];

  if (src.family === "indo-aryan" && tgt.family === "indo-aryan") {
    return `Cognate Superpower: Both ${src.name} and ${tgt.name} share Sanskrit/Prakrit roots & SOV sentence order — you already know 40%+ of the structure!`;
  }
  if (src.family === "dravidian" && tgt.family === "dravidian") {
    return `Dravidian Bridge: ${src.name} and ${tgt.name} share agglutinative suffixes, retroflex sounds, and SOV order — watch how endings snap on similarly!`;
  }
  if (
    (src.family === "indo-aryan" && tgt.family === "dravidian") ||
    (src.family === "dravidian" && tgt.family === "indo-aryan")
  ) {
    return `Indian Language Bridge: Both ${src.name} and ${tgt.name} use Subject-Object-Verb order, postpositions, and shared Sanskrit loanwords (like namaskāra, samaya, mitra).`;
  }
  if (src.family === "romance" && tgt.family === "romance") {
    return `Romance Bridge: ${src.name} and ${tgt.name} share Latin roots, gendered nouns, and familiar verb rhythms!`;
  }
  if (src.family === "germanic" && tgt.family === "germanic") {
    return `Germanic Bridge: ${src.name} and ${tgt.name} share core everyday vocabulary (water/Wasser, house/Haus, friend/Freund).`;
  }
  if (
    (src.code === "en" && tgt.family === "romance") ||
    (src.family === "romance" && tgt.code === "en")
  ) {
    return `Cognate Accelerator: Over 30% of ${src.name} and ${tgt.name} vocabulary shares Latin roots — focus on pronunciation rhythm and watch for false friends!`;
  }
  if (tgt.code === "zh") {
    return `Zero Conjugation Bonus: Mandarin has no verb tenses or noun genders! Master the 4 tones + clean SVO order and you unlock rapid fluency.`;
  }
  if (src.wordOrder !== tgt.wordOrder) {
    return `Word Order Tip: ${src.name} is ${src.wordOrder} while ${tgt.name} is ${tgt.wordOrder} — Lingolo highlights the verb position so your brain flips naturally.`;
  }
  return `Direct Immersion Bridge: Thinking directly in ${tgt.name} visuals & audio from ${src.name} — no slow mental translation!`;
}
