"use client";

import React, { useMemo, useState } from "react";
import {
  Volume2,
  Turtle,
  Mic,
  MicOff,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  RotateCcw,
  Award,
  Heart,
  Info,
} from "lucide-react";
import {
  AccentOption,
  LanguageMeta,
  LearnerMode,
  LessonUnit,
  RegisterMode,
  VocabItem,
} from "@/types/lingolo";
import {
  isSpeechRecognitionSupported,
  speakPhrase,
  startListening,
  SpeechListenHandle,
} from "@/lib/speech";
import { ConceptIllustration, InteractiveRoomScene } from "./SceneIllustration";
import { ReviewGrade } from "@/lib/fsrs";

interface LessonPlayerProps {
  unit: LessonUnit;
  items: VocabItem[];
  language: LanguageMeta;
  nativeLanguage: LanguageMeta;
  accent: AccentOption;
  register: RegisterMode;
  onToggleRegister: (r: RegisterMode) => void;
  learnerMode: LearnerMode;
  showBridge: boolean;
  onItemReviewed: (itemId: string, grade: ReviewGrade, spokenPhrase?: string) => void;
  onUnitComplete: (unit: LessonUnit) => void;
  onClose: () => void;
}

type Stage = "discover" | "listen" | "speak" | "build" | "celebrate";

export function LessonPlayer({
  unit,
  items,
  language,
  nativeLanguage,
  accent,
  register,
  onToggleRegister,
  learnerMode,
  showBridge,
  onItemReviewed,
  onUnitComplete,
  onClose,
}: LessonPlayerProps) {
  const [stage, setStage] = useState<Stage>("discover");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [discoveredIds, setDiscoveredIds] = useState<Record<string, boolean>>({
    [items[0]?.id || ""]: true,
  });
  const [isSpeakingAudio, setIsSpeakingAudio] = useState(false);

  // Stage 2: Listen & Pick in Context
  const [listenIndex, setListenIndex] = useState(0);
  const [listenPickedId, setListenPickedId] = useState<string | null>(null);
  const [listenFeedback, setListenFeedback] = useState<"idle" | "correct" | "try">("idle");

  // Stage 3: Speak-Aloud Pronunciation Coach
  const [speakIndex, setSpeakIndex] = useState(0);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [listenHandle, setListenHandle] = useState<SpeechListenHandle | null>(null);
  const [spokenText, setSpokenText] = useState("");
  const [coachFeedback, setCoachFeedback] = useState<{
    score: number;
    praise: string;
    tip: string;
  } | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);

  // Stage 4: Active Sentence Builder
  const builderItem = items[1] ?? items[0];
  const builderVariant = builderItem[register];
  const sentenceTokens = useMemo(() => {
    const raw = builderVariant.sentence.split(/\s+/).filter(Boolean);
    if (raw.length <= 1) {
      // Mandarin / compact scripts without spaces: split cleanly into 2-char chunks
      const chars = Array.from(builderVariant.sentence);
      const chunks: string[] = [];
      for (let i = 0; i < chars.length; i += 2) {
        chunks.push(chars.slice(i, i + 2).join(""));
      }
      return chunks;
    }
    return raw;
  }, [builderVariant.sentence]);

  const shuffledTokens = useMemo(() => {
    return sentenceTokens
      .map((t, idx) => ({ id: `${idx}-${t}`, text: t }))
      .sort((a, b) => a.text.localeCompare(b.text));
  }, [sentenceTokens]);

  const [pickedTokenIds, setPickedTokenIds] = useState<string[]>([]);
  const [builderStatus, setBuilderStatus] = useState<"idle" | "correct" | "retry">("idle");

  const activeItem = items[selectedIdx] ?? items[0];
  const activeVariant = activeItem[register];
  const stageIndex = ["discover", "listen", "speak", "build", "celebrate"].indexOf(stage);
  const progressPct = Math.round(((stageIndex + 1) / 5) * 100);

  async function playAudio(text: string, slow = false) {
    setIsSpeakingAudio(true);
    try {
      await speakPhrase({ text, accent, slow });
    } finally {
      setIsSpeakingAudio(false);
    }
  }

  function handleSelectDiscovery(idx: number) {
    setSelectedIdx(idx);
    const item = items[idx];
    if (item) {
      setDiscoveredIds((prev) => ({ ...prev, [item.id]: true }));
      void playAudio(item[register].text);
    }
  }

  function handleSelectConceptId(conceptId: string) {
    const idx = items.findIndex((i) => i.conceptId === conceptId);
    if (idx >= 0) handleSelectDiscovery(idx);
  }

  function handleListenChoice(item: VocabItem) {
    const target = items[listenIndex];
    setListenPickedId(item.id);
    if (item.id === target.id) {
      setListenFeedback("correct");
      void playAudio(item[register].sentence);
      onItemReviewed(item.id, 3);
    } else {
      setListenFeedback("try");
      void playAudio(item[register].text);
      onItemReviewed(target.id, 2);
    }
  }

  async function evaluateSpoken(transcript: string) {
    const target = items[speakIndex];
    setIsEvaluating(true);
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pronunciation_coach",
          targetLanguage: language.code,
          nativeLanguage: nativeLanguage.code,
          learnerMode,
          register,
          accentLabel: accent.label,
          expectedText: target[register].text,
          spokenTranscript: transcript,
        }),
      });
      const data = (await res.json()) as {
        score: number;
        praise: string;
        tip: string;
      };
      setCoachFeedback(data);
      onItemReviewed(
        target.id,
        data.score >= 85 ? 4 : 3,
        transcript || target[register].text
      );
    } finally {
      setIsEvaluating(false);
    }
  }

  function toggleMic() {
    if (isListeningMic) {
      listenHandle?.stop();
      setIsListeningMic(false);
      return;
    }

    const target = items[speakIndex];
    setSpokenText("");
    setCoachFeedback(null);

    if (!isSpeechRecognitionSupported()) {
      // Graceful interactive shadow mode if browser lacks Web Speech Recognition
      setSpokenText(target[register].text);
      void evaluateSpoken(target[register].text);
      return;
    }

    setIsListeningMic(true);
    let latest = "";
    const handle = startListening({
      bcp47: accent.bcp47,
      onTranscript: (text) => {
        latest = text;
        setSpokenText(text);
      },
      onEnd: () => {
        setIsListeningMic(false);
        void evaluateSpoken(latest || target[register].text);
      },
      onError: () => {
        setIsListeningMic(false);
      },
    });
    setListenHandle(handle);
  }

  function handleCheckBuilder() {
    const built = pickedTokenIds
      .map((id) => shuffledTokens.find((t) => t.id === id)?.text || "")
      .join(language.code === "zh" ? "" : " ");
    const expected = sentenceTokens.join(language.code === "zh" ? "" : " ");
    if (built === expected) {
      setBuilderStatus("correct");
      void playAudio(builderVariant.sentence);
      onItemReviewed(builderItem.id, 4, builderVariant.sentence);
    } else {
      setBuilderStatus("retry");
    }
  }

  function finishLesson() {
    setStage("celebrate");
    onUnitComplete(unit);
  }

  const roomLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of items) {
      if (discoveredIds[item.id]) {
        map[item.conceptId] = item[register].text;
      }
    }
    return map;
  }, [items, discoveredIds, register]);

  return (
    <div className="space-y-5">
      {/* Top Progress + Zero-Stress Unlimited Hearts Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-extrabold text-orange-700">
            {language.flag} {language.name} • {accent.city}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
            <Heart className="h-3.5 w-3.5 fill-emerald-500 text-emerald-600" />
            Unlimited Hearts
          </span>
        </div>

        <div className="inline-flex rounded-full p-1 lingolo-muted text-xs font-bold">
          <button
            type="button"
            onClick={() => onToggleRegister("everyday")}
            className={`rounded-full px-3 py-1 transition ${
              register === "everyday"
                ? "bg-orange-500 text-white shadow-sm"
                : "opacity-75 hover:opacity-100"
            }`}
          >
            Everyday Spoken
          </button>
          <button
            type="button"
            onClick={() => onToggleRegister("formal")}
            className={`rounded-full px-3 py-1 transition ${
              register === "formal"
                ? "bg-indigo-600 text-white shadow-sm"
                : "opacity-75 hover:opacity-100"
            }`}
          >
            Polite / Formal
          </button>
        </div>
      </div>

      {/* Stage Stepper */}
      <div className="space-y-1.5">
        <div className="h-3 w-full overflow-hidden rounded-full lingolo-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-400 to-teal-400 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider opacity-70">
          <span className={stage === "discover" ? "text-orange-600 opacity-100" : ""}>1. Scene</span>
          <span className={stage === "listen" ? "text-orange-600 opacity-100" : ""}>2. Ear Train</span>
          <span className={stage === "speak" ? "text-orange-600 opacity-100" : ""}>3. Speak Aloud</span>
          <span className={stage === "build" ? "text-orange-600 opacity-100" : ""}>4. Build Sentence</span>
        </div>
      </div>

      {/* ===== STAGE 1: CONCEPT-FIRST IMMERSION SCENE ===== */}
      {stage === "discover" && (
        <div className="space-y-4">
          {unit.sceneTheme === "bedroom" ? (
            <InteractiveRoomScene
              activeConceptId={activeItem.conceptId}
              onSelectConcept={handleSelectConceptId}
              labels={roomLabels}
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {items.map((item, idx) => {
                const isSelected = idx === selectedIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectDiscovery(idx)}
                    className={`btn-tactile flex flex-col items-center rounded-2xl border-2 p-3 text-center transition ${
                      isSelected
                        ? "border-orange-500 bg-orange-50/90 dark:bg-orange-950/30"
                        : "lingolo-card hover:border-orange-300"
                    }`}
                  >
                    <ConceptIllustration visualKey={item.visualKey} size="sm" />
                    <span className="mt-2 text-base font-extrabold">
                      {item[register].text}
                    </span>
                    <span className="text-xs opacity-70">{item.englishMeaning}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Deep Concept Spotlight Card */}
          <div className="rounded-3xl border-2 border-orange-200 bg-gradient-to-br from-orange-50/80 via-white to-amber-50/70 p-5 dark:border-slate-700 dark:from-slate-800 dark:to-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="rounded-2xl bg-white p-2 shadow-sm dark:bg-slate-700">
                  <ConceptIllustration visualKey={activeItem.visualKey} size="md" />
                </div>
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-orange-600">
                    {activeItem.englishMeaning} • {register === "everyday" ? "Everyday Spoken" : "Polite Formal"}
                  </div>
                  <div className="mt-0.5 text-2xl font-black sm:text-3xl">
                    {activeVariant.text}
                  </div>
                  {showBridge && (
                    <div className="text-sm font-semibold text-teal-700 dark:text-teal-300">
                      {activeVariant.romanization}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => playAudio(activeVariant.text, false)}
                  disabled={isSpeakingAudio}
                  className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-orange-500 px-4 py-2.5 text-sm font-extrabold text-white"
                >
                  <Volume2 className="h-4 w-4" />
                  Hear Accent
                </button>
                <button
                  type="button"
                  onClick={() => playAudio(activeVariant.text, true)}
                  disabled={isSpeakingAudio}
                  title="Slow learner pace"
                  className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl bg-amber-100 px-3 py-2.5 text-sm font-extrabold text-amber-900"
                >
                  <Turtle className="h-4 w-4" />
                  Slow
                </button>
              </div>
            </div>

            {/* Natural Sentence in Context */}
            <div className="mt-4 rounded-2xl bg-white/90 p-3.5 shadow-sm dark:bg-slate-800/90">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase opacity-60">
                    In a real sentence
                  </div>
                  <div className="mt-0.5 text-lg font-extrabold">
                    {activeVariant.sentence}
                  </div>
                  {showBridge && (
                    <div className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                      {activeVariant.sentenceRomanization}
                    </div>
                  )}
                  <div className="mt-0.5 text-xs opacity-75">
                    “{activeVariant.sentenceGloss}”
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playAudio(activeVariant.sentence, false)}
                  className="rounded-xl bg-teal-500 p-2.5 text-white shadow hover:bg-teal-600"
                  aria-label="Play full sentence"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Pronunciation Mouth Tip & Cultural Spark */}
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-2xl bg-sky-50 p-3 text-xs text-sky-950 dark:bg-sky-950/40 dark:text-sky-100">
                <div className="font-extrabold">🗣️ Mouth & Sound Tip</div>
                <p className="mt-1 leading-relaxed">{activeItem.pronunciationTip}</p>
              </div>
              <div className="rounded-2xl bg-violet-50 p-3 text-xs text-violet-950 dark:bg-violet-950/40 dark:text-violet-100">
                <div className="font-extrabold">🌍 Local Secret</div>
                <p className="mt-1 leading-relaxed">{activeItem.culturalNote}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-bold opacity-70">
              Explored {Object.keys(discoveredIds).length} of {items.length} concepts
            </span>
            <button
              type="button"
              onClick={() => {
                setStage("listen");
                setListenIndex(0);
                setListenFeedback("idle");
                setListenPickedId(null);
                void playAudio(items[0][register].sentence);
              }}
              className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 px-6 py-3 text-sm font-extrabold text-white"
            >
              Next: Train Your Ear <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ===== STAGE 2: LISTEN & MATCH TO VISUAL CONCEPT ===== */}
      {stage === "listen" && (
        <div className="space-y-4">
          <div className="rounded-3xl border-2 border-teal-200 bg-teal-50/70 p-5 text-center dark:border-teal-800 dark:bg-teal-950/30">
            <div className="text-xs font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-300">
              Think Directly in {language.name} — Question {listenIndex + 1} of {items.length}
            </div>
            <h3 className="mt-1 text-xl font-black">
              Listen carefully & tap the matching scene!
            </h3>
            <div className="mt-4 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => playAudio(items[listenIndex][register].sentence, false)}
                className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-teal-600 px-5 py-3 text-sm font-extrabold text-white"
              >
                <Volume2 className="h-5 w-5" />
                Play Native Audio
              </button>
              <button
                type="button"
                onClick={() => playAudio(items[listenIndex][register].text, true)}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-3 text-sm font-extrabold text-slate-800"
              >
                <Turtle className="h-4 w-4 text-teal-600" />
                Slow Word
              </button>
            </div>
            {showBridge && (
              <p className="mt-3 text-sm font-bold opacity-80">
                “{items[listenIndex][register].sentence}”
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {items.map((item) => {
              const isCorrectChoice =
                listenPickedId === item.id && listenFeedback === "correct";
              const isWrongChoice =
                listenPickedId === item.id && listenFeedback === "try";
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleListenChoice(item)}
                  className={`btn-tactile flex flex-col items-center rounded-2xl border-2 p-4 text-center transition ${
                    isCorrectChoice
                      ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40"
                      : isWrongChoice
                      ? "border-amber-400 bg-amber-50 dark:bg-amber-950/30"
                      : "lingolo-card hover:border-teal-400"
                  }`}
                >
                  <ConceptIllustration visualKey={item.visualKey} size="md" />
                  <span className="mt-2 text-sm font-extrabold">
                    {item[register].text}
                  </span>
                  {showBridge && (
                    <span className="text-xs opacity-65">
                      {item[register].romanization}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {listenFeedback !== "idle" && (
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 ${
                listenFeedback === "correct"
                  ? "bg-emerald-100 text-emerald-950"
                  : "bg-amber-100 text-amber-950"
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-extrabold">
                {listenFeedback === "correct" ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    Spot on! “{items[listenIndex][register].text}” = {items[listenIndex].englishMeaning}!
                  </>
                ) : (
                  <>
                    <Info className="h-5 w-5 text-amber-700" />
                    Almost! Listen once more — no hearts lost, try again!
                  </>
                )}
              </div>
              {listenFeedback === "correct" && (
                <button
                  type="button"
                  onClick={() => {
                    if (listenIndex + 1 < items.length) {
                      const next = listenIndex + 1;
                      setListenIndex(next);
                      setListenFeedback("idle");
                      setListenPickedId(null);
                      void playAudio(items[next][register].sentence);
                    } else {
                      setStage("speak");
                      setSpeakIndex(0);
                      setCoachFeedback(null);
                      setSpokenText("");
                    }
                  }}
                  className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white"
                >
                  {listenIndex + 1 < items.length ? "Next Clip" : "Next: Speak Aloud"}{" "}
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===== STAGE 3: SPEAK-ALOUD PRONUNCIATION & TONE COACH ===== */}
      {stage === "speak" && (
        <div className="space-y-4">
          <div className="rounded-3xl border-2 border-violet-200 bg-gradient-to-br from-violet-50 via-white to-rose-50 p-6 text-center dark:border-violet-800 dark:from-slate-800 dark:to-slate-900">
            <div className="text-xs font-extrabold uppercase tracking-wider text-violet-600 dark:text-violet-300">
              AI Pronunciation & Accent Coach • Phrase {speakIndex + 1} of {Math.min(2, items.length)}
            </div>
            <div className="mt-3 flex justify-center">
              <ConceptIllustration visualKey={items[speakIndex].visualKey} size="md" />
            </div>
            <div className="mt-2 text-3xl font-black">
              {items[speakIndex][register].text}
            </div>
            {showBridge && (
              <div className="mt-1 text-base font-bold text-teal-700 dark:text-teal-300">
                {items[speakIndex][register].romanization}
              </div>
            )}
            <p className="mt-1 text-xs opacity-70">
              ({items[speakIndex].englishMeaning})
            </p>

            {/* Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => playAudio(items[speakIndex][register].text, false)}
                className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-slate-800 px-4 py-3 text-sm font-extrabold text-white"
              >
                <Volume2 className="h-4 w-4" />
                Model Voice
              </button>

              <button
                type="button"
                onClick={toggleMic}
                className={`btn-tactile inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-extrabold text-white ${
                  isListeningMic
                    ? "bg-rose-600 ring-4 ring-rose-300"
                    : "bg-gradient-to-r from-violet-600 to-fuchsia-600"
                }`}
              >
                {isListeningMic ? (
                  <>
                    <MicOff className="h-5 w-5" /> Stop Listening
                  </>
                ) : (
                  <>
                    <Mic className="h-5 w-5" /> Tap & Speak Aloud
                  </>
                )}
              </button>
            </div>

            {/* Live animated voice waveform */}
            {isListeningMic && (
              <div className="mt-4 flex h-10 items-center justify-center gap-1.5">
                {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
                  <span
                    key={bar}
                    className="wave-bar h-8 w-1.5 rounded-full bg-rose-500"
                    style={{ animationDelay: `${bar * 110}ms` }}
                  />
                ))}
              </div>
            )}

            {spokenText && (
              <div className="mt-3 text-sm font-bold opacity-80">
                Heard: “{spokenText}”
              </div>
            )}

            {isEvaluating && (
              <div className="mt-3 text-xs font-bold text-violet-600">
                Analyzing accent rhythm & clarity...
              </div>
            )}

            {coachFeedback && (
              <div className="mx-auto mt-4 max-w-lg rounded-2xl bg-emerald-50 p-4 text-left text-emerald-950 shadow-sm dark:bg-emerald-950/50 dark:text-emerald-100">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black">
                    ✨ Accent Score: {coachFeedback.score}/100
                  </span>
                  <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                    +Fluency
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold">{coachFeedback.praise}</p>
                <p className="mt-1 text-xs opacity-85">💡 {coachFeedback.tip}</p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            {speakIndex + 1 < Math.min(2, items.length) ? (
              <button
                type="button"
                onClick={() => {
                  setSpeakIndex(speakIndex + 1);
                  setCoachFeedback(null);
                  setSpokenText("");
                }}
                className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-violet-600 px-5 py-3 text-sm font-extrabold text-white"
              >
                Next Speaking Challenge <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setStage("build");
                  setPickedTokenIds([]);
                  setBuilderStatus("idle");
                }}
                className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 px-6 py-3 text-sm font-extrabold text-white"
              >
                Final Stage: Build a Real Sentence <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ===== STAGE 4: ACTIVE SENTENCE BUILDER ===== */}
      {stage === "build" && (
        <div className="space-y-4">
          <div className="rounded-3xl border-2 border-amber-200 bg-amber-50/70 p-5 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Active Sentence Builder
              </span>
              <button
                type="button"
                onClick={() => playAudio(builderVariant.sentence)}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1 text-xs font-extrabold text-white"
              >
                <Volume2 className="h-3.5 w-3.5" /> Hear Target
              </button>
            </div>
            <h3 className="mt-2 text-xl font-black">
              Build: “{builderVariant.sentenceGloss}”
            </h3>
            {showBridge && (
              <p className="mt-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
                Sound hint: {builderVariant.sentenceRomanization}
              </p>
            )}

            {/* Answer Tray */}
            <div className="mt-4 flex min-h-16 flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-amber-300 bg-white/90 p-3 dark:border-slate-600 dark:bg-slate-900">
              {pickedTokenIds.length === 0 && (
                <span className="text-xs font-semibold opacity-50">
                  Tap tiles below in order — each tile speaks aloud!
                </span>
              )}
              {pickedTokenIds.map((id) => {
                const tok = shuffledTokens.find((t) => t.id === id);
                if (!tok) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setPickedTokenIds((prev) => prev.filter((x) => x !== id));
                      setBuilderStatus("idle");
                    }}
                    className="btn-tactile rounded-xl bg-orange-500 px-3.5 py-2 text-sm font-extrabold text-white"
                  >
                    {tok.text}
                  </button>
                );
              })}
            </div>

            {/* Word Bank */}
            <div className="mt-4 flex flex-wrap gap-2">
              {shuffledTokens.map((tok) => {
                const used = pickedTokenIds.includes(tok.id);
                return (
                  <button
                    key={tok.id}
                    type="button"
                    disabled={used}
                    onClick={() => {
                      setPickedTokenIds((prev) => [...prev, tok.id]);
                      setBuilderStatus("idle");
                      void playAudio(tok.text);
                    }}
                    className={`btn-tactile rounded-xl border-2 px-3.5 py-2 text-sm font-extrabold transition ${
                      used
                        ? "border-transparent bg-slate-200 text-transparent dark:bg-slate-700"
                        : "lingolo-card hover:border-orange-400"
                    }`}
                  >
                    {tok.text}
                  </button>
                );
              })}
            </div>
          </div>

          {builderStatus === "retry" && (
            <div className="flex items-center justify-between rounded-2xl bg-amber-100 p-3.5 text-sm font-bold text-amber-950">
              <span>Not quite that order yet — tap “Hear Target” and shuffle the tiles!</span>
              <button
                type="button"
                onClick={() => {
                  setPickedTokenIds([]);
                  setBuilderStatus("idle");
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          )}

          {builderStatus === "correct" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-100 p-4 text-emerald-950">
              <div className="flex items-center gap-2 font-extrabold">
                <Sparkles className="h-5 w-5 text-emerald-600" />
                Nailed it! {builderVariant.sentence}
              </div>
              <button
                type="button"
                onClick={finishLesson}
                className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white"
              >
                Claim Passport Stamp <Award className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={pickedTokenIds.length === 0}
                onClick={handleCheckBuilder}
                className="btn-tactile rounded-2xl bg-orange-500 px-6 py-3 text-sm font-extrabold text-white disabled:opacity-40"
              >
                Check Sentence
              </button>
            </div>
          )}
        </div>
      )}

      {/* ===== STAGE 5: PASSPORT STAMP CELEBRATION ===== */}
      {stage === "celebrate" && (
        <div className="rounded-3xl bg-gradient-to-br from-amber-100 via-orange-50 to-teal-100 p-8 text-center text-slate-900">
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-white text-5xl shadow-lg animate-float-slow">
            {unit.passportStampEmoji}
          </div>
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-3.5 py-1 text-xs font-black uppercase tracking-wider text-white">
            Passport Stamp Unlocked!
          </div>
          <h3 className="mt-2 text-2xl font-black sm:text-3xl">
            {unit.passportStampTitle}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm font-medium text-slate-700">
            You explored real scenes, trained your ear in the{" "}
            <strong>{accent.label}</strong> accent, spoke aloud, and built a real{" "}
            <strong>{language.name}</strong> sentence — and FSRS scheduled your memory reviews automatically!
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="btn-tactile rounded-2xl bg-slate-900 px-6 py-3 text-sm font-extrabold text-white"
            >
              Back to Adventure Map
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
