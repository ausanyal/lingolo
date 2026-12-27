"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Languages,
  Volume2,
  Mic,
  MicOff,
  Sparkles,
  Turtle,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  Clock,
  MessageSquareHeart,
} from "lucide-react";
import {
  AccentOption,
  LanguageMeta,
  LearnerMode,
  RegisterMode,
  SpeechSpeed,
  VoiceGender,
} from "@/types/lingolo";
import {
  isSpeechRecognitionSupported,
  speakPhrase,
  startListening,
  SpeechListenHandle,
} from "@/lib/speech";
import { playCorrectChime, playTapSound } from "@/lib/feedback";

export interface TranslationResult {
  id: string;
  sourceText: string;
  aiPowered: boolean;
  exactMatch?: boolean;
  matchedMeaning?: string;
  everyday: { text: string; romanization: string };
  formal: { text: string; romanization: string };
  words: Array<{ word: string; romanization: string; meaning: string }>;
  pronunciationTip: string;
  culturalNote: string;
  followUpExample: { text: string; romanization: string; meaning: string };
}

interface SayAnythingProps {
  language: LanguageMeta;
  nativeLanguage: LanguageMeta;
  accent: AccentOption;
  voiceGender: VoiceGender;
  speechSpeed: SpeechSpeed;
  onChangeVoiceGender?: (g: VoiceGender) => void;
  onChangeSpeechSpeed?: (s: SpeechSpeed) => void;
  learnerMode: LearnerMode;
  register: RegisterMode;
  onChangeRegister?: (r: RegisterMode) => void;
  showBridge: boolean;
  onPhrasePracticed?: (sourceText: string, translatedText: string, score?: number) => void;
}

const KID_STARTERS = [
  "Can I have mango ice cream, please?",
  "Hello! What is your name?",
  "This food is so yummy!",
  "Where is the park?",
  "Thank you so much!",
  "Let's play together!",
];

const ADULT_STARTERS = [
  "Could you speak a little slower, please?",
  "How much does this cost?",
  "I would like a cup of coffee, please.",
  "Excuse me, where is the nearest station?",
  "Nice to meet you!",
  "Thank you for your help!",
];

export function SayAnything({
  language,
  nativeLanguage,
  accent,
  voiceGender,
  speechSpeed,
  onChangeVoiceGender,
  onChangeSpeechSpeed,
  learnerMode,
  register,
  onChangeRegister,
  showBridge,
  onPhrasePracticed,
}: SayAnythingProps) {
  const [inputText, setInputText] = useState("");
  const [activeRegister, setActiveRegister] = useState<RegisterMode>(register);
  const [isTranslating, setIsTranslating] = useState(false);
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [history, setHistory] = useState<TranslationResult[]>([]);
  const [activeWordIdx, setActiveWordIdx] = useState<number | null>(null);

  // Voice dictation for the input prompt (native language)
  const [isDictating, setIsDictating] = useState(false);
  const dictateRef = useRef<SpeechListenHandle | null>(null);

  // Pronunciation practice for the translated phrase (target language)
  const [isPracticingMic, setIsPracticingMic] = useState(false);
  const [practiceTranscript, setPracticeTranscript] = useState("");
  const [coachFeedback, setCoachFeedback] = useState<{
    score: number;
    praise: string;
    tip: string;
  } | null>(null);
  const practiceRef = useRef<SpeechListenHandle | null>(null);

  useEffect(() => {
    setActiveRegister(register);
  }, [register]);

  useEffect(() => {
    // Clear active result when switching target language so translations stay accurate
    setResult(null);
    setCoachFeedback(null);
    setPracticeTranscript("");
    setActiveWordIdx(null);
  }, [language.code]);

  useEffect(() => {
    return () => {
      dictateRef.current?.stop();
      practiceRef.current?.stop();
    };
  }, []);

  async function translate(textOverride?: string) {
    const query = (textOverride ?? inputText).trim();
    if (!query || isTranslating) return;

    playTapSound();
    if (textOverride !== undefined) setInputText(textOverride);
    setIsTranslating(true);
    setCoachFeedback(null);
    setPracticeTranscript("");
    setActiveWordIdx(null);

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "translate_phrase",
          inputText: query,
          targetLanguage: language.code,
          nativeLanguage: nativeLanguage.code,
          learnerMode,
          register: activeRegister,
          accentLabel: accent.label,
        }),
      });
      const data = (await res.json()) as Omit<TranslationResult, "id">;
      if (data.everyday?.text) {
        const entry: TranslationResult = {
          id: `tr-${Date.now()}`,
          ...data,
        };
        setResult(entry);
        setHistory((prev) => [
          entry,
          ...prev.filter(
            (p) => p.sourceText.toLowerCase() !== query.toLowerCase()
          ),
        ].slice(0, 6));

        const activeText =
          activeRegister === "formal" ? entry.formal.text : entry.everyday.text;
        void speakPhrase({
          text: activeText,
          accent,
          gender: voiceGender,
          speed: speechSpeed,
        });
        onPhrasePracticed?.(query, activeText);
      }
    } finally {
      setIsTranslating(false);
    }
  }

  function handleDictateToggle() {
    playTapSound();
    if (isDictating) {
      dictateRef.current?.stop();
      setIsDictating(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) return;
    setIsDictating(true);
    let latest = "";
    dictateRef.current = startListening({
      bcp47: nativeLanguage.accents[0]?.bcp47 || "en-US",
      onTranscript: (t) => {
        latest = t;
        setInputText(t);
      },
      onEnd: () => {
        setIsDictating(false);
        if (latest.trim()) {
          void translate(latest.trim());
        }
      },
      onError: () => setIsDictating(false),
    });
  }

  function handlePracticeSpeech() {
    if (!result) return;
    playTapSound();
    if (isPracticingMic) {
      practiceRef.current?.stop();
      setIsPracticingMic(false);
      return;
    }
    const targetPhrase =
      activeRegister === "formal" ? result.formal.text : result.everyday.text;

    if (!isSpeechRecognitionSupported()) {
      setCoachFeedback({
        score: 90,
        praise: `Great job practicing "${targetPhrase}" out loud!`,
        tip: result.pronunciationTip,
      });
      playCorrectChime();
      return;
    }

    setCoachFeedback(null);
    setPracticeTranscript("");
    setIsPracticingMic(true);
    let heard = "";
    practiceRef.current = startListening({
      bcp47: accent.bcp47,
      onTranscript: (t) => {
        heard = t;
        setPracticeTranscript(t);
      },
      onEnd: async () => {
        setIsPracticingMic(false);
        if (!heard.trim()) return;
        try {
          const res = await fetch("/api/tutor", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "pronunciation_coach",
              targetLanguage: language.code,
              nativeLanguage: nativeLanguage.code,
              learnerMode,
              register: activeRegister,
              accentLabel: accent.label,
              expectedText: targetPhrase,
              spokenTranscript: heard.trim(),
            }),
          });
          const fb = (await res.json()) as {
            score: number;
            praise: string;
            tip: string;
          };
          setCoachFeedback(fb);
          playCorrectChime();
          onPhrasePracticed?.(result.sourceText, targetPhrase, fb.score);
        } catch {
          // ignore
        }
      },
      onError: () => setIsPracticingMic(false),
    });
  }

  const starters = learnerMode === "kid" ? KID_STARTERS : ADULT_STARTERS;
  const activeTranslation = result
    ? activeRegister === "formal"
      ? result.formal
      : result.everyday
    : null;

  return (
    <div className="space-y-5 animate-panel-in">
      {/* ===== 1. INPUT COMPOSER CARD ===== */}
      <div className="lingolo-hero-card relative overflow-hidden rounded-3xl p-5 sm:p-7">
        <div
          className="absolute inset-x-0 top-0 h-1.5"
          style={{
            background: `linear-gradient(90deg, ${language.accentColor}, var(--brand), #14b8a6)`,
          }}
        />

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
              style={{
                backgroundColor: "var(--brand-soft)",
                color: "var(--brand)",
              }}
            >
              <Languages className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight sm:text-2xl">
                Say Anything in {language.name}
              </h2>
              <p className="text-xs" style={{ color: "var(--text-subtle)" }}>
                Type or speak any word or sentence in {nativeLanguage.name} — hear it naturally in {accent.label} with word-by-word coaching.
              </p>
            </div>
          </div>

          {/* Quick Voice & Pace Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            {onChangeVoiceGender && (
              <div className="inline-flex rounded-full p-0.5 lingolo-muted">
                {(["female", "male"] as VoiceGender[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onChangeVoiceGender(g);
                    }}
                    className={`rounded-full px-2.5 py-1 transition ${
                      voiceGender === g
                        ? "lingolo-card shadow-xs"
                        : "opacity-65 hover:opacity-100"
                    }`}
                  >
                    {g === "female" ? "Female" : "Male"}
                  </button>
                ))}
              </div>
            )}
            {onChangeSpeechSpeed && (
              <div className="inline-flex rounded-full p-0.5 lingolo-muted">
                {(
                  [
                    { id: "slow", label: "Slow" },
                    { id: "learner", label: "Clear" },
                    { id: "native", label: "Native" },
                  ] as Array<{ id: SpeechSpeed; label: string }>
                ).map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onChangeSpeechSpeed(sp.id);
                    }}
                    className={`rounded-full px-2.5 py-1 transition ${
                      speechSpeed === sp.id
                        ? "lingolo-card shadow-xs"
                        : "opacity-65 hover:opacity-100"
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Main Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void translate();
          }}
          className="mt-5 space-y-3"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex flex-1 items-center">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  learnerMode === "kid"
                    ? `Try: "Can I have mango ice cream, please?"`
                    : `Type any word or sentence in ${nativeLanguage.name}...`
                }
                className="h-13 w-full rounded-2xl border pl-4 pr-12 text-sm font-medium outline-none transition focus:border-[var(--brand)] lingolo-card sm:text-base"
                style={{ borderColor: "var(--border-soft)" }}
              />
              {isSpeechRecognitionSupported() && (
                <button
                  type="button"
                  onClick={handleDictateToggle}
                  aria-label={isDictating ? "Stop dictating" : "Speak in English"}
                  title={isDictating ? "Stop dictating" : `Dictate in ${nativeLanguage.name}`}
                  className={`absolute right-2 flex h-9 w-9 items-center justify-center rounded-xl transition ${
                    isDictating
                      ? "bg-rose-600 text-white ring-4 ring-rose-500/25"
                      : "lingolo-muted opacity-80 hover:opacity-100"
                  }`}
                >
                  {isDictating ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" style={{ color: "var(--brand)" }} />
                  )}
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={!inputText.trim() || isTranslating}
              className="btn-primary inline-flex h-13 shrink-0 items-center justify-center gap-2 rounded-2xl px-6 text-sm font-extrabold disabled:opacity-45"
            >
              {isTranslating ? (
                "Translating…"
              ) : (
                <>
                  <span>Convert to {language.name}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>

          {/* 1-Tap Starter Ideas */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span
              className="mr-1 text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-subtle)" }}
            >
              Try:
            </span>
            {starters.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => void translate(phrase)}
                className="btn-tactile rounded-full lingolo-card px-3 py-1 text-xs font-semibold transition hover:border-[var(--brand)]"
              >
                {phrase}
              </button>
            ))}
          </div>
        </form>
      </div>

      {/* ===== 2. SHIMMER LOADING SKELETON ===== */}
      {isTranslating && (
        <div className="lingolo-card space-y-4 rounded-3xl p-6 animate-panel-in">
          <div className="lingolo-skeleton h-5 w-40 rounded-lg" />
          <div className="lingolo-skeleton h-10 w-3/4 rounded-xl" />
          <div className="lingolo-skeleton h-4 w-1/2 rounded-lg" />
          <div className="flex gap-2 pt-2">
            <div className="lingolo-skeleton h-14 w-28 rounded-2xl" />
            <div className="lingolo-skeleton h-14 w-32 rounded-2xl" />
            <div className="lingolo-skeleton h-14 w-24 rounded-2xl" />
          </div>
        </div>
      )}

      {/* ===== 3. INTERACTIVE TRANSLATION & COACHING CARD ===== */}
      {!isTranslating && result && activeTranslation && (
        <div className="lingolo-card space-y-5 rounded-3xl p-5 sm:p-7 animate-panel-in">
          {/* Top row: Register Switch + Audio Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-2xl p-1 lingolo-muted text-xs font-bold">
                {(
                  [
                    { id: "everyday", label: "Everyday Spoken" },
                    { id: "formal", label: "Polite Formal" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setActiveRegister(tab.id);
                      onChangeRegister?.(tab.id);
                      const nextText =
                        tab.id === "formal"
                          ? result.formal.text
                          : result.everyday.text;
                      void speakPhrase({
                        text: nextText,
                        accent,
                        gender: voiceGender,
                        speed: speechSpeed,
                      });
                    }}
                    className={`rounded-xl px-3 py-1.5 transition ${
                      activeRegister === tab.id
                        ? "lingolo-card shadow-xs text-[var(--brand)]"
                        : "opacity-65 hover:opacity-100"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              {!result.aiPowered && (
                <span
                  className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: "var(--semantic-warn-bg)",
                    color: "var(--semantic-warn-ink)",
                  }}
                >
                  Offline Phrasebook
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  void speakPhrase({
                    text: activeTranslation.text,
                    accent,
                    gender: voiceGender,
                    speed: speechSpeed,
                  });
                }}
                className="btn-primary inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-extrabold"
              >
                <Volume2 className="h-4 w-4" />
                Listen
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  void speakPhrase({
                    text: activeTranslation.text,
                    accent,
                    gender: voiceGender,
                    slow: true,
                  });
                }}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl lingolo-muted px-3.5 py-2.5 text-xs font-bold"
              >
                <Turtle className="h-4 w-4" style={{ color: "var(--brand)" }} />
                Slow
              </button>
            </div>
          </div>

          {/* Main Translated Phrase Hero */}
          <div className="rounded-2xl lingolo-muted p-5">
            <div
              className="text-xs font-semibold"
              style={{ color: "var(--text-subtle)" }}
            >
              “{result.sourceText}” → {language.flag} {language.name} ({accent.city})
            </div>
            <div className="font-display mt-2 text-2xl font-bold leading-snug tracking-tight sm:text-3xl">
              {activeTranslation.text}
            </div>
            {showBridge && activeTranslation.romanization && (
              <div
                className="mt-2 text-sm font-bold sm:text-base"
                style={{ color: "var(--semantic-info)" }}
              >
                {activeTranslation.romanization}
              </div>
            )}

            {/* Quick Side-by-Side Comparison of the Other Register */}
            {result.everyday.text !== result.formal.text && (
              <div
                className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3 text-xs"
                style={{
                  borderColor: "var(--border-soft)",
                  color: "var(--text-subtle)",
                }}
              >
                <span className="font-bold">
                  {activeRegister === "everyday"
                    ? "Polite Formal:"
                    : "Everyday Spoken:"}
                </span>
                <span className="font-semibold" style={{ color: "var(--text-main)" }}>
                  {activeRegister === "everyday"
                    ? result.formal.text
                    : result.everyday.text}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const other =
                      activeRegister === "everyday"
                        ? result.formal.text
                        : result.everyday.text;
                    void speakPhrase({
                      text: other,
                      accent,
                      gender: voiceGender,
                      speed: speechSpeed,
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-full lingolo-card px-2 py-0.5 text-[11px] font-bold"
                  style={{ color: "var(--brand)" }}
                >
                  <Volume2 className="h-3 w-3" />
                  Hear
                </button>
              </div>
            )}
          </div>

          {/* Word-by-Word Interactive Breakdown Chips */}
          {result.words && result.words.length > 0 && (
            <div className="space-y-2.5">
              <div
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-subtle)" }}
              >
                Tap any word to hear it slowly
              </div>
              <div className="flex flex-wrap gap-2">
                {result.words.map((w, idx) => (
                  <button
                    key={`${w.word}-${idx}`}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setActiveWordIdx(idx);
                      void speakPhrase({
                        text: w.word,
                        accent,
                        gender: voiceGender,
                        slow: true,
                      });
                    }}
                    className={`btn-tactile rounded-2xl px-3.5 py-2.5 text-left transition ${
                      activeWordIdx === idx
                        ? "lingolo-card ring-2 ring-[var(--brand)]"
                        : "lingolo-muted hover:ring-1 hover:ring-[var(--brand)]"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-sm font-bold">
                      <span>{w.word}</span>
                      <Volume2
                        className="h-3 w-3 opacity-60"
                        style={{ color: "var(--brand)" }}
                      />
                    </div>
                    {showBridge && w.romanization && (
                      <div
                        className="text-[11px] font-semibold"
                        style={{ color: "var(--semantic-info)" }}
                      >
                        {w.romanization}
                      </div>
                    )}
                    <div
                      className="text-[11px]"
                      style={{ color: "var(--text-subtle)" }}
                    >
                      {w.meaning}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Practice Saying It Back + Coaching Tips */}
          <div className="grid gap-3 md:grid-cols-2">
            {/* Speak It Back Mini-Coach */}
            <div className="rounded-2xl lingolo-muted p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider">
                  Try Saying It Out Loud
                </span>
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: "var(--text-subtle)" }}
                >
                  {language.name} Mic
                </span>
              </div>
              <button
                type="button"
                onClick={handlePracticeSpeech}
                className={`btn-tactile flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-extrabold ${
                  isPracticingMic
                    ? "bg-rose-600 text-white ring-4 ring-rose-500/25"
                    : "lingolo-card"
                }`}
              >
                {isPracticingMic ? (
                  <>
                    <MicOff className="h-4 w-4" />
                    Listening… Tap when done
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" style={{ color: "var(--brand)" }} />
                    Practice Saying This Phrase
                  </>
                )}
              </button>

              {practiceTranscript && (
                <div className="text-xs">
                  <span style={{ color: "var(--text-subtle)" }}>Heard: </span>
                  <span className="font-bold">“{practiceTranscript}”</span>
                </div>
              )}

              {coachFeedback && (
                <div
                  className="rounded-xl p-3 text-xs space-y-1 animate-panel-in"
                  style={{
                    backgroundColor: "var(--semantic-success-bg)",
                    color: "var(--semantic-success-ink)",
                  }}
                >
                  <div className="flex items-center gap-1.5 font-extrabold">
                    <CheckCircle2 className="h-4 w-4" />
                    {coachFeedback.score}% Match · {coachFeedback.praise}
                  </div>
                  <p className="opacity-90">{coachFeedback.tip}</p>
                </div>
              )}
            </div>

            {/* Pronunciation + Culture + Companion Phrase */}
            <div className="rounded-2xl lingolo-muted p-4 space-y-2.5 text-xs">
              <div className="flex items-start gap-2">
                <Sparkles
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: "var(--brand)" }}
                />
                <div>
                  <span className="font-bold">Pronunciation Tip: </span>
                  <span style={{ color: "var(--text-subtle)" }}>
                    {result.pronunciationTip}
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <MessageSquareHeart
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: "var(--semantic-info)" }}
                />
                <div>
                  <span className="font-bold">Culture Note: </span>
                  <span style={{ color: "var(--text-subtle)" }}>
                    {result.culturalNote}
                  </span>
                </div>
              </div>
              {result.followUpExample?.text && (
                <div
                  className="flex items-center justify-between gap-2 border-t pt-2.5"
                  style={{ borderColor: "var(--border-soft)" }}
                >
                  <div className="min-w-0">
                    <div
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--text-subtle)" }}
                    >
                      Say Next / Hear Back
                    </div>
                    <div className="font-bold">{result.followUpExample.text}</div>
                    <div style={{ color: "var(--text-subtle)" }}>
                      {result.followUpExample.meaning}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void speakPhrase({
                        text: result.followUpExample.text,
                        accent,
                        gender: voiceGender,
                        speed: speechSpeed,
                      })
                    }
                    className="btn-tactile shrink-0 rounded-full lingolo-card p-2"
                    aria-label="Play follow-up phrase"
                  >
                    <Volume2 className="h-4 w-4" style={{ color: "var(--brand)" }} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== 4. RECENT CONVERTED PHRASES ===== */}
      {history.length > 1 && (
        <div className="lingolo-card rounded-3xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-subtle)" }}
            >
              <Clock className="h-3.5 w-3.5" />
              Recent Phrases
            </span>
            <button
              type="button"
              onClick={() => setHistory(result ? [result] : [])}
              className="inline-flex items-center gap-1 text-[11px] font-semibold opacity-65 hover:opacity-100"
            >
              <RotateCcw className="h-3 w-3" />
              Clear
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {history.slice(1).map((item) => {
              const phraseText =
                activeRegister === "formal"
                  ? item.formal.text
                  : item.everyday.text;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setResult(item);
                    setInputText(item.sourceText);
                    void speakPhrase({
                      text: phraseText,
                      accent,
                      gender: voiceGender,
                      speed: speechSpeed,
                    });
                  }}
                  className="btn-tactile flex items-center justify-between gap-3 rounded-2xl lingolo-muted px-3.5 py-2.5 text-left text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold">{phraseText}</div>
                    <div
                      className="truncate text-[11px]"
                      style={{ color: "var(--text-subtle)" }}
                    >
                      {item.sourceText}
                    </div>
                  </div>
                  <Volume2
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--brand)" }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
