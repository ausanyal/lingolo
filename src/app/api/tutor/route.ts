import { NextRequest, NextResponse } from "next/server";
import {
  createGeminiInteraction,
  extractOutputText,
  getGeminiApiKey,
} from "@/lib/gemini";
import { LANGUAGE_MAP } from "@/data/languages";
import { CURRICULUM_BY_LANGUAGE } from "@/data/curriculum";
import { LanguageCode, LearnerMode, RegisterMode } from "@/types/lingolo";

interface TutorRequest {
  action:
    | "conversation_turn"
    | "pronunciation_coach"
    | "micro_story"
    | "snap_and_learn"
    | "translate_phrase";
  targetLanguage: LanguageCode;
  nativeLanguage: LanguageCode;
  learnerMode: LearnerMode;
  register: RegisterMode;
  accentLabel?: string;
  // translate_phrase
  inputText?: string;
  // conversation_turn
  worldTitle?: string;
  characterName?: string;
  characterRole?: string;
  missionGoal?: string;
  history?: Array<{ role: "user" | "assistant"; text: string }>;
  userMessage?: string;
  // pronunciation_coach
  expectedText?: string;
  spokenTranscript?: string;
  // micro_story
  dueWords?: Array<{ text: string; romanization: string; meaning: string }>;
  // snap_and_learn
  imageBase64?: string;
  imageMimeType?: string;
  fallbackLabel?: string;
}

function similarityScore(expected: string, spoken: string): number {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\p{L}\p{N}\s]/gu, "")
      .trim();
  const a = clean(expected);
  const b = clean(spoken);
  if (!a || !b) return 68;
  if (a === b) return 98;
  const wordsA = new Set(a.split(/\s+/));
  const wordsB = new Set(b.split(/\s+/));
  let overlap = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) overlap++;
  }
  const ratio = overlap / Math.max(wordsA.size, wordsB.size, 1);
  return Math.min(97, Math.max(62, Math.round(58 + ratio * 40)));
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as TutorRequest;
  const targetMeta = LANGUAGE_MAP[body.targetLanguage] ?? LANGUAGE_MAP.es;
  const nativeMeta = LANGUAGE_MAP[body.nativeLanguage] ?? LANGUAGE_MAP.en;
  const hasKey = Boolean(getGeminiApiKey());

  // 1) CONVERSATION WORLD TURN
  if (body.action === "conversation_turn") {
    if (hasKey) {
      try {
        const transcript = (body.history || [])
          .slice(-6)
          .map((m) => `${m.role === "user" ? "Learner" : body.characterName}: ${m.text}`)
          .join("\n");

        const prompt = [
          `You are ${body.characterName} (${body.characterRole}) in "${body.worldTitle}".`,
          `Learner profile: ${body.learnerMode === "kid" ? "child explorer (keep fun, playful, super encouraging)" : "adult learner"}.`,
          `Target language: ${targetMeta.name} (${body.accentLabel || targetMeta.accents[0].label}), register: ${body.register}.`,
          `Native language for glosses & coaching: ${nativeMeta.name}.`,
          `Mission goal: ${body.missionGoal}.`,
          `Conversation so far:\n${transcript}\nLearner just said: "${body.userMessage}"`,
          `Respond strictly as JSON with: reply (natural 1-2 sentence reply in ${targetMeta.name}), romanization (phonetic guide), translation (meaning in ${nativeMeta.name}), coachTip (1 short encouraging pronunciation or phrase tip in ${nativeMeta.name}), nextHints (array of 2 short reply options in ${targetMeta.name} with romanization & meaning), missionProgress (integer 25-100).`,
        ].join("\n\n");

        const resp = await createGeminiInteraction({
          model: "gemini-helium",
          input: prompt,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                reply: { type: "string" },
                romanization: { type: "string" },
                translation: { type: "string" },
                coachTip: { type: "string" },
                missionProgress: { type: "integer" },
                nextHints: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      text: { type: "string" },
                      romanization: { type: "string" },
                      meaning: { type: "string" },
                    },
                    required: ["text", "romanization", "meaning"],
                  },
                },
              },
              required: [
                "reply",
                "romanization",
                "translation",
                "coachTip",
                "missionProgress",
                "nextHints",
              ],
            },
          },
        });

        const parsed = JSON.parse(extractOutputText(resp));
        return NextResponse.json({ aiPowered: true, ...parsed });
      } catch (err) {
        console.warn("[Tutor conversation fallback]", err);
      }
    }

    // Smart local interactive fallback
    const items = CURRICULUM_BY_LANGUAGE[targetMeta.code];
    const userTurns =
      (body.history?.filter((m) => m.role === "user").length || 0);
    const delicious = items.find((i) => i.conceptId === "delicious")?.[body.register];
    const thanks = items.find((i) => i.conceptId === "thank_you")?.[body.register];
    const letsGo = items.find((i) => i.conceptId === "lets_go")?.[body.register];
    const howMuch = items.find((i) => i.conceptId === "how_much")?.[body.register];

    const progress =
      userTurns >= 3 ? 100 : userTurns === 2 ? 75 : 45;
    const reply =
      userTurns >= 3
        ? `${delicious?.text || targetMeta.greeting} ${thanks?.text || ""} ${letsGo?.text || ""}`
        : `${delicious?.sentence || targetMeta.greeting} ${howMuch?.text || ""}`;

    return NextResponse.json({
      aiPowered: false,
      reply,
      romanization:
        userTurns >= 3
          ? `${delicious?.romanization || ""} • ${thanks?.romanization || ""}`
          : `${delicious?.sentenceRomanization || targetMeta.greetingRomanized}`,
      translation:
        userTurns >= 3
          ? `Wonderful job! Thank you so much — you completed the ${body.worldTitle} mission!`
          : `Awesome! You sounded so natural in ${targetMeta.name}! Try one more reply to earn your Passport Stamp!`,
      coachTip:
        body.learnerMode === "kid"
          ? `Super star speaking! Tap the speaker icon to echo ${body.characterName}'s ${targetMeta.name} melody!`
          : `Great natural flow! Notice the ${body.register} register tone — tap audio to shadow the native cadence.`,
      missionProgress: progress,
      nextHints: [
        {
          text: thanks?.text || targetMeta.greeting,
          romanization: thanks?.romanization || targetMeta.greetingRomanized,
          meaning: "Thank you!",
        },
        {
          text: letsGo?.text || targetMeta.greeting,
          romanization: letsGo?.romanization || targetMeta.greetingRomanized,
          meaning: "Let's go!",
        },
      ],
    });
  }

  // 2) PRONUNCIATION & ACCENT COACH
  if (body.action === "pronunciation_coach") {
    const baseScore = similarityScore(
      body.expectedText || "",
      body.spokenTranscript || ""
    );

    if (hasKey && body.spokenTranscript) {
      try {
        const resp = await createGeminiInteraction({
          model: "gemini-helium",
          input: `You are a joyful, expert ${targetMeta.name} (${body.accentLabel || ""}) pronunciation coach for a ${body.learnerMode}. Target phrase: "${body.expectedText}". Learner said: "${body.spokenTranscript}". Return JSON: { score (0-100), praise (1 warm sentence), tip (1 concrete mouth/tongue/tone tip in ${nativeMeta.name}) }.`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                score: { type: "integer" },
                praise: { type: "string" },
                tip: { type: "string" },
              },
              required: ["score", "praise", "tip"],
            },
          },
        });
        const parsed = JSON.parse(extractOutputText(resp));
        return NextResponse.json({ aiPowered: true, ...parsed });
      } catch (err) {
        console.warn("[Pronunciation fallback]", err);
      }
    }

    return NextResponse.json({
      aiPowered: false,
      score: baseScore,
      praise:
        baseScore >= 85
          ? `Brilliant ${targetMeta.name} rhythm! Your voice sounded confident and clear!`
          : `Awesome effort! Every time you speak aloud, your brain wires ${targetMeta.name} faster.`,
      tip: `Listen to the slow playback once and mirror the vowel melody in "${body.expectedText}".`,
    });
  }

  // 3) FSRS CONTEXTUAL MICRO-STORY GENERATOR
  if (body.action === "micro_story") {
    const dueWords = body.dueWords || [];
    if (hasKey && dueWords.length > 0) {
      try {
        const wordList = dueWords
          .map((w) => `${w.text} (${w.romanization} = ${w.meaning})`)
          .join(", ");
        const resp = await createGeminiInteraction({
          model: "gemini-helium",
          input: `Write a charming 4-sentence ${body.learnerMode === "kid" ? "magical storybook" : "real-life travel"} micro-story in ${targetMeta.name} (${body.register} register) that naturally weaves in these FSRS review words: ${wordList}. Return JSON: { title, lines: [{ target, romanization, gloss }], question, options (3 short choices in ${nativeMeta.name}), correctIndex (0-2) }.`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                title: { type: "string" },
                lines: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      target: { type: "string" },
                      romanization: { type: "string" },
                      gloss: { type: "string" },
                    },
                    required: ["target", "romanization", "gloss"],
                  },
                },
                question: { type: "string" },
                options: { type: "array", items: { type: "string" } },
                correctIndex: { type: "integer" },
              },
              required: ["title", "lines", "question", "options", "correctIndex"],
            },
          },
        });
        const parsed = JSON.parse(extractOutputText(resp));
        return NextResponse.json({ aiPowered: true, ...parsed });
      } catch (err) {
        console.warn("[Micro-story fallback]", err);
      }
    }

    const items = [...CURRICULUM_BY_LANGUAGE[targetMeta.code]];
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    const picked = items.slice(0, 4);
    const answerItem = picked[Math.floor(Math.random() * 3)];
    const optionItems = picked.slice(0, 3);
    for (let i = optionItems.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [optionItems[i], optionItems[j]] = [optionItems[j], optionItems[i]];
    }
    const correctIndex = optionItems.findIndex((o) => o.id === answerItem.id);
    return NextResponse.json({
      aiPowered: false,
      title: `A Sunny Morning in ${targetMeta.accents[0].city}`,
      lines: picked.map((item) => ({
        target: item[body.register].sentence,
        romanization: item[body.register].sentenceRomanization,
        gloss: item[body.register].sentenceGloss,
      })),
      question: `Which word did you hear for "${answerItem.englishMeaning}"?`,
      options: optionItems.map(
        (item) => `${item[body.register].text} (${item[body.register].romanization})`
      ),
      correctIndex: correctIndex >= 0 ? correctIndex : 0,
    });
  }

  // 4) SNAP & LEARN (Multimodal Camera Vision)
  if (body.action === "snap_and_learn") {
    if (hasKey && body.imageBase64) {
      try {
        const resp = await createGeminiInteraction({
          model: "gemini-helium",
          input: [
            {
              type: "image",
              data: body.imageBase64,
              mime_type: body.imageMimeType || "image/jpeg",
            },
            {
              type: "text",
              text: `Identify the main everyday object in this photo and teach it in ${targetMeta.name} (${body.register} register) to a ${body.learnerMode} whose native language is ${nativeMeta.name}. Return JSON: { objectEnglish, targetWord, romanization, exampleSentence, sentenceRomanization, sentenceMeaning, pronunciationTip, funFact }.`,
            },
          ],
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                objectEnglish: { type: "string" },
                targetWord: { type: "string" },
                romanization: { type: "string" },
                exampleSentence: { type: "string" },
                sentenceRomanization: { type: "string" },
                sentenceMeaning: { type: "string" },
                pronunciationTip: { type: "string" },
                funFact: { type: "string" },
              },
              required: [
                "objectEnglish",
                "targetWord",
                "romanization",
                "exampleSentence",
                "sentenceRomanization",
                "sentenceMeaning",
                "pronunciationTip",
                "funFact",
              ],
            },
          },
        });
        const parsed = JSON.parse(extractOutputText(resp));
        return NextResponse.json({ aiPowered: true, ...parsed });
      } catch (err) {
        console.warn("[Snap & Learn fallback]", err);
      }
    }

    const items = CURRICULUM_BY_LANGUAGE[targetMeta.code];
    const match =
      items.find(
        (i) =>
          i.conceptId === body.fallbackLabel ||
          i.englishMeaning.toLowerCase().includes((body.fallbackLabel || "").toLowerCase())
      ) ?? items.find((i) => i.conceptId === "wallet") ?? items[0];

    const variant = match[body.register];
    return NextResponse.json({
      aiPowered: false,
      objectEnglish: match.englishMeaning,
      targetWord: variant.text,
      romanization: variant.romanization,
      exampleSentence: variant.sentence,
      sentenceRomanization: variant.sentenceRomanization,
      sentenceMeaning: variant.sentenceGloss,
      pronunciationTip: match.pronunciationTip,
      funFact: match.culturalNote,
    });
  }

  // 5) SAY ANYTHING (Interactive Translator + Everyday/Formal Coach + Word Breakdown)
  if (body.action === "translate_phrase") {
    const inputText = (body.inputText || "").trim();
    if (!inputText) {
      return NextResponse.json({ error: "Missing inputText" }, { status: 400 });
    }

    if (hasKey) {
      try {
        const prompt = [
          `You are a world-class ${targetMeta.name} (${body.accentLabel || targetMeta.accents[0].label}) language coach teaching a ${body.learnerMode === "kid" ? "child explorer" : "adult learner"} whose native language is ${nativeMeta.name}.`,
          `Convert this word or sentence into natural, authentic ${targetMeta.name}: "${inputText}"`,
          `Provide BOTH natural Everyday Spoken (casual/friends/family) AND Polite Formal (elders/shops/respectful) versions in ${targetMeta.name}.`,
          `Break down the ${body.register} version into word-by-word (or short phrase-by-phrase) learning chips (max 8 items) with easy phonetic romanization and literal meaning in ${nativeMeta.name}.`,
          `Also provide a short, friendly pronunciationTip (mouth/syllable/tone guidance), a 1-sentence culturalNote explaining when to use everyday vs polite, and a natural followUpExample (a short phrase someone might say back or you might say next).`,
          `Return strictly valid JSON matching the schema.`,
        ].join("\n\n");

        const resp = await createGeminiInteraction({
          model: "gemini-helium",
          input: prompt,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                everyday: {
                  type: "object",
                  properties: {
                    text: { type: "string" },
                    romanization: { type: "string" },
                  },
                  required: ["text", "romanization"],
                },
                formal: {
                  type: "object",
                  properties: {
                    text: { type: "string" },
                    romanization: { type: "string" },
                  },
                  required: ["text", "romanization"],
                },
                words: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      word: { type: "string" },
                      romanization: { type: "string" },
                      meaning: { type: "string" },
                    },
                    required: ["word", "romanization", "meaning"],
                  },
                },
                pronunciationTip: { type: "string" },
                culturalNote: { type: "string" },
                followUpExample: {
                  type: "object",
                  properties: {
                    text: { type: "string" },
                    romanization: { type: "string" },
                    meaning: { type: "string" },
                  },
                  required: ["text", "romanization", "meaning"],
                },
              },
              required: [
                "everyday",
                "formal",
                "words",
                "pronunciationTip",
                "culturalNote",
                "followUpExample",
              ],
            },
          },
        });

        const parsed = JSON.parse(extractOutputText(resp));
        return NextResponse.json({
          aiPowered: true,
          sourceText: inputText,
          ...parsed,
        });
      } catch (err) {
        console.warn("[Say Anything fallback]", err);
      }
    }

    // Smart local curriculum matcher fallback (works offline / zero credits!)
    const items = CURRICULUM_BY_LANGUAGE[targetMeta.code];
    const queryLower = inputText.toLowerCase();
    const queryWords = queryLower
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2);

    let bestItem = items[0];
    let bestScore = -1;
    for (const item of items) {
      const hay = `${item.englishMeaning} ${item.everyday.sentenceGloss} ${item.formal.sentenceGloss} ${item.conceptId}`.toLowerCase();
      let score = 0;
      if (hay.includes(queryLower)) score += 10;
      for (const qw of queryWords) {
        if (hay.includes(qw)) score += 3;
      }
      if (score > bestScore) {
        bestScore = score;
        bestItem = item;
      }
    }

    const activeVariant = bestItem[body.register];
    const splitWords = activeVariant.sentence.split(/\s+/).slice(0, 8);
    const splitRoman = activeVariant.sentenceRomanization.split(/\s+/);
    const words = splitWords.map((w, idx) => ({
      word: w,
      romanization: splitRoman[idx] || "",
      meaning:
        idx === 0
          ? bestItem.englishMeaning
          : `Part of "${activeVariant.sentenceGloss}"`,
    }));

    const followUp =
      items.find((i) => i.conceptId === "thank_you") ?? items[1] ?? items[0];

    return NextResponse.json({
      aiPowered: false,
      exactMatch: bestScore > 0,
      sourceText: inputText,
      matchedMeaning: bestItem.englishMeaning,
      everyday: {
        text: bestItem.everyday.sentence,
        romanization: bestItem.everyday.sentenceRomanization,
      },
      formal: {
        text: bestItem.formal.sentence,
        romanization: bestItem.formal.sentenceRomanization,
      },
      words,
      pronunciationTip: bestItem.pronunciationTip,
      culturalNote:
        bestScore > 0
          ? bestItem.culturalNote
          : `Offline phrase match ("${bestItem.englishMeaning}"). Add Gemini API credits to translate any custom sentence live!`,
      followUpExample: {
        text: followUp[body.register].text,
        romanization: followUp[body.register].romanization,
        meaning: followUp.englishMeaning,
      },
    });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
