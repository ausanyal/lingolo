"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  SpeechSpeed,
  VocabItem,
  VoiceGender,
} from "@/types/lingolo";
import {
  isSpeechRecognitionSupported,
  speakPhrase,
  startListening,
  SpeechListenHandle,
} from "@/lib/speech";
import {
  playCorrectChime,
  playGentleNudge,
  playStampFanfare,
  playTapSound,
} from "@/lib/feedback";
import { ConceptIllustration, InteractiveRoomScene } from "./SceneIllustration";
import { ReviewGrade } from "@/lib/fsrs";

interface LessonPlayerProps {
  unit: LessonUnit;
  items: VocabItem[];
  language: LanguageMeta;
  nativeLanguage: LanguageMeta;
  accent: AccentOption;
  voiceGender: VoiceGender;
  speechSpeed: SpeechSpeed;
  onChangeVoiceGender: (g: VoiceGender) => void;
  onChangeSpeechSpeed: (s: SpeechSpeed) => void;
  register: RegisterMode;
  onToggleRegister: (r: RegisterMode) => void;
  learnerMode: LearnerMode;
  showBridge: boolean;
  onItemReviewed: (itemId: string, grade: ReviewGrade, spokenPhrase?: string) => void;
  onUnitComplete: (unit: LessonUnit) => void;
  onClose: () => void;
}

type Stage = "discover" | "listen" | "speak" | "build" | "celebrate";

function fisherYates<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function shuffleDeranged<T>(arr: T[], getKey: (x: T) => string): T[] {
  if (arr.length <= 1) return [...arr];
  const orig = arr.map(getKey).join("|");
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = fisherYates(arr);
    if (candidate.map(getKey).join("|") !== orig) return candidate;
  }
  return [...arr.slice(1), arr[0]];
}

export function LessonPlayer({
  unit,
  items,
  language,
  nativeLanguage,
  accent,
  voiceGender,
  speechSpeed,
  onChangeVoiceGender,
  onChangeSpeechSpeed,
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

  // Stage 2: Listen & Pick in Context (randomized question order + reshuffled cards per question!)
  const [listenQueue, setListenQueue] = useState<VocabItem[]>(() => fisherYates(items));
  const [listenCardOptions, setListenCardOptions] = useState<VocabItem[]>(() =>
    fisherYates(items)
  );
  const [listenIndex, setListenIndex] = useState(0);
  const [listenPickedId, setListenPickedId] = useState<string | null>(null);
  const [listenFeedback, setListenFeedback] = useState<"idle" | "correct" | "try">("idle");

  // Stage 3: Speak-Aloud Pronunciation Coach (randomized subset)
  const [speakQueue, setSpeakQueue] = useState<VocabItem[]>(() =>
    fisherYates(items).slice(0, Math.min(2, items.length))
  );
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

  // Stage 4: Active Sentence Builder (randomized target + true Fisher-Yates tile shuffle)
  const [builderItem, setBuilderItem] = useState<VocabItem>(
    () => items[Math.floor(Math.random() * items.length)] ?? items[0]
  );
  const builderVariant = builderItem[register];
  const sentenceTokens = useMemo(() => {
    const raw = builderVariant.sentence.split(/\s+/).filter(Boolean);
    if (raw.length <= 1) {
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
    const tagged = sentenceTokens.map((t, idx) => ({ id: `${idx}-${t}`, text: t }));
    return shuffleDeranged(tagged, (x) => x.text);
  }, [sentenceTokens]);

  const [pickedTokenIds, setPickedTokenIds] = useState<string[]>([]);
  const [builderStatus, setBuilderStatus] = useState<"idle" | "correct" | "retry">("idle");

  const activeItem = items[selectedIdx] ?? items[0];
  const activeVariant = activeItem[register];
  const stageIndex = ["discover", "listen", "speak", "build", "celebrate"].indexOf(stage);
  const progressPct = Math.round(((stageIndex + 1) / 5) * 100);

  async function playAudio(
    text: string,
    slow = false,
    genderOverride?: VoiceGender,
    speedOverride?: SpeechSpeed
  ) {
    setIsSpeakingAudio(true);
    try {
      await speakPhrase({
        text,
        accent,
        gender: genderOverride ?? voiceGender,
        speed: speedOverride ?? speechSpeed,
        slow,
      });
    } finally {
      setIsSpeakingAudio(false);
    }
  }

  function handleSelectDiscovery(idx: number) {
    playTapSound();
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

  const currentListenTarget = listenQueue[listenIndex] ?? items[0];
  const currentSpeakTarget = speakQueue[speakIndex] ?? items[0];

  function handleListenChoice(item: VocabItem) {
    const target = currentListenTarget;
    setListenPickedId(item.id);
    if (item.id === target.id) {
      playCorrectChime();
      setListenFeedback("correct");
      void playAudio(item[register].sentence);
      onItemReviewed(item.id, 3);
    } else {
      playGentleNudge();
      setListenFeedback("try");
      void playAudio(item[register].text);
      onItemReviewed(target.id, 2);
    }
  }

  function advanceListenStage() {
    if (listenIndex + 1 < listenQueue.length) {
      const next = listenIndex + 1;
      setListenIndex(next);
      setListenCardOptions(fisherYates(items));
      setListenFeedback("idle");
      setListenPickedId(null);
      void playAudio(listenQueue[next][register].sentence);
    } else {
      const freshSpeak = fisherYates(items).slice(0, Math.min(2, items.length));
      setSpeakQueue(freshSpeak);
      setStage("speak");
      setSpeakIndex(0);
      setCoachFeedback(null);
      setSpokenText("");
    }
  }

  // Keyboard shortcuts: 1-4 select displayed cards, R replays audio, Enter advances
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (["1", "2", "3", "4"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (stage === "discover" && idx < items.length) {
          handleSelectDiscovery(idx);
        } else if (
          stage === "listen" &&
          listenFeedback !== "correct" &&
          idx < listenCardOptions.length
        ) {
          handleListenChoice(listenCardOptions[idx]);
        }
      } else if (e.key.toLowerCase() === "r") {
        if (stage === "discover") void playAudio(activeVariant.text);
        else if (stage === "listen") void playAudio(currentListenTarget[register].sentence);
        else if (stage === "speak") void playAudio(currentSpeakTarget[register].text);
      } else if (e.key === "Enter" && stage === "listen" && listenFeedback === "correct") {
        advanceListenStage();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  async function evaluateSpoken(transcript: string) {
    const target = currentSpeakTarget;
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
      playCorrectChime();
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
    playTapSound();
    if (isListeningMic) {
      listenHandle?.stop();
      setIsListeningMic(false);
      return;
    }

    const target = currentSpeakTarget;
    setSpokenText("");
    setCoachFeedback(null);

    if (!isSpeechRecognitionSupported()) {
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
      playCorrectChime();
      setBuilderStatus("correct");
      void playAudio(builderVariant.sentence);
      onItemReviewed(builderItem.id, 4, builderVariant.sentence);
    } else {
      playGentleNudge();
      setBuilderStatus("retry");
    }
  }

  function finishLesson() {
    playStampFanfare();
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
    <div className="space-y-6 animate-panel-in">
      {/* Calm Header Bar: Accent + Unlimited Hearts + Register Control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-full lingolo-muted px-3 py-1 text-xs font-bold">
            {language.flag} {language.name} · {accent.city}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <Heart className="h-3.5 w-3.5 fill-current" />
            Unlimited
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full p-0.5 lingolo-muted text-xs font-bold">
            {(["female", "male"] as VoiceGender[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  playTapSound();
                  onChangeVoiceGender(g);
                  void playAudio(activeVariant.text, false, g);
                }}
                className={`rounded-full px-3 py-1 transition ${
                  voiceGender === g
                    ? "lingolo-card shadow-xs"
                    : "opacity-65 hover:opacity-100"
                }`}
              >
                {g === "female" ? "Female" : "Male"}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-full p-0.5 lingolo-muted text-xs font-bold">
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
                  void playAudio(activeVariant.text, false, undefined, sp.id);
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
          <div className="inline-flex rounded-full p-0.5 lingolo-muted text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onToggleRegister("everyday");
              }}
              className={`rounded-full px-3 py-1 transition ${
                register === "everyday"
                  ? "lingolo-card shadow-xs"
                  : "opacity-65 hover:opacity-100"
              }`}
            >
              Everyday
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onToggleRegister("formal");
              }}
              className={`rounded-full px-3 py-1 transition ${
                register === "formal"
                  ? "lingolo-card shadow-xs"
                  : "opacity-65 hover:opacity-100"
              }`}
            >
              Formal
            </button>
          </div>
        </div>
      </div>

      {/* Slim Crisp Progress Bar */}
      <div className="space-y-2">
        <div className="h-2 w-full overflow-hidden rounded-full lingolo-muted">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progressPct}%`,
              backgroundColor: "var(--brand)",
            }}
          />
        </div>
        <div className="flex justify-between text-[11px] font-semibold opacity-60">
          <span className={stage === "discover" ? "font-extrabold text-[var(--brand)] opacity-100" : ""}>
            1. Scene
          </span>
          <span className={stage === "listen" ? "font-extrabold text-[var(--brand)] opacity-100" : ""}>
            2. Ear Train
          </span>
          <span className={stage === "speak" ? "font-extrabold text-[var(--brand)] opacity-100" : ""}>
            3. Speak
          </span>
          <span className={stage === "build" ? "font-extrabold text-[var(--brand)] opacity-100" : ""}>
            4. Build
          </span>
        </div>
      </div>

      {/* ===== STAGE 1: CONCEPT-FIRST IMMERSION SCENE ===== */}
      {stage === "discover" && (
        <div className="space-y-5">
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
                    className={`btn-tactile relative flex flex-col items-center rounded-2xl p-4 text-center transition ${
                      isSelected
                        ? "lingolo-card ring-2 ring-[var(--brand)]"
                        : "lingolo-card hover:border-slate-300 dark:hover:border-slate-600"
                    }`}
                  >
                    <kbd className="absolute right-2.5 top-2.5 hidden rounded-md lingolo-muted px-1.5 py-0.5 text-[10px] font-bold opacity-55 sm:inline">
                      {idx + 1}
                    </kbd>
                    <ConceptIllustration visualKey={item.visualKey} size="sm" />
                    <span className="mt-2.5 text-base font-extrabold tracking-tight">
                      {item[register].text}
                    </span>
                    <span className="mt-0.5 text-xs" style={{ color: "var(--text-subtle)" }}>
                      {item.englishMeaning}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Clean Bento Concept Spotlight */}
          <div className="lingolo-card rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="rounded-2xl lingolo-muted p-2.5">
                  <ConceptIllustration visualKey={activeItem.visualKey} size="md" />
                </div>
                <div>
                  <div
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--text-subtle)" }}
                  >
                    {activeItem.englishMeaning} ·{" "}
                    {register === "everyday" ? "Everyday" : "Formal"}
                  </div>
                  <div className="font-display mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">
                    {activeVariant.text}
                  </div>
                  {showBridge && (
                    <div
                      className="mt-0.5 text-sm font-semibold"
                      style={{ color: "var(--semantic-info)" }}
                    >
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
                  className="btn-primary inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold"
                >
                  <Volume2 className="h-4 w-4" />
                  Listen
                </button>
                <button
                  type="button"
                  onClick={() => playAudio(activeVariant.text, true)}
                  disabled={isSpeakingAudio}
                  title="Slow learner pace"
                  className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl lingolo-muted px-3.5 py-2.5 text-sm font-bold"
                >
                  <Turtle className="h-4 w-4 opacity-75" />
                  Slow
                </button>
              </div>
            </div>

            {/* Natural Sentence in Context */}
            <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl lingolo-muted p-4">
              <div className="min-w-0">
                <div
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: "var(--text-subtle)" }}
                >
                  In natural conversation
                </div>
                <div className="mt-1 text-base font-extrabold sm:text-lg">
                  {activeVariant.sentence}
                </div>
                {showBridge && (
                  <div
                    className="text-xs font-semibold"
                    style={{ color: "var(--semantic-info)" }}
                  >
                    {activeVariant.sentenceRomanization}
                  </div>
                )}
                <div className="mt-0.5 text-xs" style={{ color: "var(--text-subtle)" }}>
                  “{activeVariant.sentenceGloss}”
                </div>
              </div>
              <button
                type="button"
                onClick={() => playAudio(activeVariant.sentence, false)}
                className="btn-tactile shrink-0 rounded-2xl lingolo-card p-3"
                aria-label="Play full sentence"
              >
                <Volume2 className="h-4 w-4" style={{ color: "var(--brand)" }} />
              </button>
            </div>

            {/* Minimal Typography Notes */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border p-3.5 text-xs" style={{ borderColor: "var(--border-soft)" }}>
                <div className="font-bold">Mouth & Sound Tip</div>
                <p className="mt-1 leading-relaxed" style={{ color: "var(--text-subtle)" }}>
                  {activeItem.pronunciationTip}
                </p>
              </div>
              <div className="rounded-2xl border p-3.5 text-xs" style={{ borderColor: "var(--border-soft)" }}>
                <div className="font-bold">Local Context</div>
                <p className="mt-1 leading-relaxed" style={{ color: "var(--text-subtle)" }}>
                  {activeItem.culturalNote}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold" style={{ color: "var(--text-subtle)" }}>
              {Object.keys(discoveredIds).length} of {items.length} discovered · Press 1–4 or R to replay
            </span>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                const freshQueue = fisherYates(items);
                setListenQueue(freshQueue);
                setListenCardOptions(fisherYates(items));
                setStage("listen");
                setListenIndex(0);
                setListenFeedback("idle");
                setListenPickedId(null);
                void playAudio(freshQueue[0][register].sentence);
              }}
              className="btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold"
            >
              Train Your Ear <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ===== STAGE 2: LISTEN & MATCH TO VISUAL CONCEPT ===== */}
      {stage === "listen" && (
        <div className="space-y-5 animate-panel-in">
          <div className="lingolo-card rounded-3xl p-6 text-center">
            <div
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-subtle)" }}
            >
              Ear Training · {listenIndex + 1} of {items.length}
            </div>
            <h3 className="font-display mt-1.5 text-xl font-bold">
              Listen & pick the matching concept
            </h3>
            <div className="mt-4 flex justify-center gap-2.5">
              <button
                type="button"
                onClick={() => playAudio(currentListenTarget[register].sentence, false)}
                className="btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold"
              >
                <Volume2 className="h-4 w-4" />
                Play Native Audio
              </button>
              <button
                type="button"
                onClick={() => playAudio(currentListenTarget[register].text, true)}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl lingolo-muted px-4 py-3 text-sm font-bold"
              >
                <Turtle className="h-4 w-4 opacity-75" />
                Slow
              </button>
            </div>
            {showBridge && (
              <p className="mt-3 text-sm font-semibold opacity-75">
                “{currentListenTarget[register].sentence}”
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {listenCardOptions.map((item, idx) => {
              const isCorrectChoice =
                listenPickedId === item.id && listenFeedback === "correct";
              const isWrongChoice =
                listenPickedId === item.id && listenFeedback === "try";
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleListenChoice(item)}
                  className={`btn-tactile relative flex flex-col items-center rounded-2xl p-4 text-center transition ${
                    isCorrectChoice
                      ? "lingolo-card ring-2 ring-emerald-500 bg-emerald-500/5"
                      : isWrongChoice
                      ? "lingolo-card ring-2 ring-amber-500 bg-amber-500/5"
                      : "lingolo-card hover:border-slate-300 dark:hover:border-slate-600"
                  }`}
                >
                  <kbd className="absolute right-2.5 top-2.5 hidden rounded-md lingolo-muted px-1.5 py-0.5 text-[10px] font-bold opacity-55 sm:inline">
                    {idx + 1}
                  </kbd>
                  <ConceptIllustration visualKey={item.visualKey} size="md" />
                  <span className="mt-2.5 text-sm font-extrabold">
                    {item[register].text}
                  </span>
                  {showBridge && (
                    <span className="text-xs" style={{ color: "var(--text-subtle)" }}>
                      {item[register].romanization}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {listenFeedback !== "idle" && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
              style={{
                backgroundColor:
                  listenFeedback === "correct"
                    ? "var(--semantic-success-bg)"
                    : "var(--semantic-warn-bg)",
                color:
                  listenFeedback === "correct"
                    ? "var(--semantic-success-ink)"
                    : "var(--semantic-warn-ink)",
              }}
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                {listenFeedback === "correct" ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                    Spot on! “{currentListenTarget[register].text}” ={" "}
                    {currentListenTarget.englishMeaning}
                  </>
                ) : (
                  <>
                    <Info className="h-5 w-5 shrink-0 text-amber-500" />
                    Close — replay and try again (zero hearts lost).
                  </>
                )}
              </div>
              {listenFeedback === "correct" && (
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    advanceListenStage();
                  }}
                  className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                >
                  {listenIndex + 1 < listenQueue.length ? "Continue" : "Speak Aloud"}{" "}
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===== STAGE 3: SPEAK-ALOUD PRONUNCIATION COACH ===== */}
      {stage === "speak" && (
        <div className="space-y-5 animate-panel-in">
          <div className="lingolo-card rounded-3xl p-6 text-center">
            <div
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-subtle)" }}
            >
              Pronunciation Coach · {speakIndex + 1} of {Math.min(2, items.length)}
            </div>
            <div className="mt-4 flex justify-center">
              <ConceptIllustration visualKey={currentSpeakTarget.visualKey} size="md" />
            </div>
            <div className="font-display mt-3 text-3xl font-bold tracking-tight">
              {currentSpeakTarget[register].text}
            </div>
            {showBridge && (
              <div
                className="mt-1 text-base font-semibold"
                style={{ color: "var(--semantic-info)" }}
              >
                {currentSpeakTarget[register].romanization}
              </div>
            )}
            <p className="mt-1 text-xs" style={{ color: "var(--text-subtle)" }}>
              {currentSpeakTarget.englishMeaning}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => playAudio(currentSpeakTarget[register].text, false)}
                className="btn-tactile inline-flex items-center gap-2 rounded-2xl lingolo-muted px-4 py-3 text-sm font-bold"
              >
                <Volume2 className="h-4 w-4" />
                Hear Model
              </button>

              <button
                type="button"
                onClick={toggleMic}
                className={`inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold text-white transition ${
                  isListeningMic
                    ? "bg-rose-600 ring-4 ring-rose-500/30"
                    : "btn-primary"
                }`}
              >
                {isListeningMic ? (
                  <>
                    <MicOff className="h-4 w-4" /> Stop
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" /> Tap & Speak
                  </>
                )}
              </button>
            </div>

            {isListeningMic && (
              <div className="mt-5 flex h-10 items-center justify-center gap-1.5">
                {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
                  <span
                    key={bar}
                    className="wave-bar h-8 w-1.5 rounded-full bg-rose-500"
                    style={{ animationDelay: `${bar * 100}ms` }}
                  />
                ))}
              </div>
            )}

            {spokenText && !isListeningMic && (
              <div className="mt-3 text-xs font-semibold" style={{ color: "var(--text-subtle)" }}>
                Heard: “{spokenText}”
              </div>
            )}

            {/* Shimmer skeleton while evaluating pronunciation (zero spinners!) */}
            {isEvaluating && (
              <div className="mx-auto mt-5 max-w-md space-y-2.5 rounded-2xl lingolo-muted p-4 text-left">
                <div className="lingolo-skeleton h-4 w-1/3 rounded-lg" />
                <div className="lingolo-skeleton h-3.5 w-full rounded-lg" />
                <div className="lingolo-skeleton h-3 w-4/5 rounded-lg" />
              </div>
            )}

            {coachFeedback && !isEvaluating && (
              <div className="mx-auto mt-5 max-w-md rounded-2xl bg-emerald-500/10 p-4 text-left">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                    Accent Score · {coachFeedback.score}/100
                  </span>
                  <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    +Fluency
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold">{coachFeedback.praise}</p>
                <p className="mt-1 text-xs" style={{ color: "var(--text-subtle)" }}>
                  {coachFeedback.tip}
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            {speakIndex + 1 < speakQueue.length ? (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setSpeakIndex(speakIndex + 1);
                  setCoachFeedback(null);
                  setSpokenText("");
                }}
                className="btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold"
              >
                Next Phrase <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setBuilderItem(
                    items[Math.floor(Math.random() * items.length)] ?? items[0]
                  );
                  setStage("build");
                  setPickedTokenIds([]);
                  setBuilderStatus("idle");
                }}
                className="btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold"
              >
                Build a Sentence <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ===== STAGE 4: ACTIVE SENTENCE BUILDER ===== */}
      {stage === "build" && (
        <div className="space-y-5 animate-panel-in">
          <div className="lingolo-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-subtle)" }}
              >
                Active Sentence Builder
              </span>
              <button
                type="button"
                onClick={() => playAudio(builderVariant.sentence)}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-full lingolo-muted px-3 py-1.5 text-xs font-bold"
              >
                <Volume2 className="h-3.5 w-3.5" style={{ color: "var(--brand)" }} />
                Hear Target
              </button>
            </div>
            <h3 className="font-display mt-2 text-xl font-bold">
              “{builderVariant.sentenceGloss}”
            </h3>
            {showBridge && (
              <p
                className="mt-1 text-xs font-semibold"
                style={{ color: "var(--semantic-info)" }}
              >
                {builderVariant.sentenceRomanization}
              </p>
            )}

            <div
              className="mt-4 flex min-h-16 flex-wrap items-center gap-2 rounded-2xl border border-dashed p-3.5 lingolo-muted"
              style={{ borderColor: "var(--border-soft)" }}
            >
              {pickedTokenIds.length === 0 && (
                <span className="text-xs" style={{ color: "var(--text-subtle)" }}>
                  Tap word tiles below in order — each tile speaks aloud.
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
                      playTapSound();
                      setPickedTokenIds((prev) => prev.filter((x) => x !== id));
                      setBuilderStatus("idle");
                    }}
                    className="btn-primary rounded-xl px-3.5 py-2 text-sm font-bold"
                  >
                    {tok.text}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {shuffledTokens.map((tok) => {
                const used = pickedTokenIds.includes(tok.id);
                return (
                  <button
                    key={tok.id}
                    type="button"
                    disabled={used}
                    onClick={() => {
                      playTapSound();
                      setPickedTokenIds((prev) => [...prev, tok.id]);
                      setBuilderStatus("idle");
                      void playAudio(tok.text);
                    }}
                    className={`btn-tactile rounded-xl px-3.5 py-2 text-sm font-bold transition ${
                      used
                        ? "lingolo-muted text-transparent"
                        : "lingolo-card hover:border-[var(--brand)]"
                    }`}
                  >
                    {tok.text}
                  </button>
                );
              })}
            </div>
          </div>

          {builderStatus === "retry" && (
            <div
              className="flex items-center justify-between rounded-2xl p-4 text-sm font-semibold"
              style={{
                backgroundColor: "var(--semantic-warn-bg)",
                color: "var(--semantic-warn-ink)",
              }}
            >
              <span>Not quite that order — listen once more and rearrange.</span>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setPickedTokenIds([]);
                  setBuilderStatus("idle");
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          )}

          {builderStatus === "correct" ? (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
              style={{
                backgroundColor: "var(--semantic-success-bg)",
                color: "var(--semantic-success-ink)",
              }}
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                <Sparkles className="h-5 w-5 shrink-0 text-emerald-500" />
                {builderVariant.sentence}
              </div>
              <button
                type="button"
                onClick={finishLesson}
                className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white"
              >
                Claim Stamp <Award className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={pickedTokenIds.length === 0}
                onClick={handleCheckBuilder}
                className="btn-primary rounded-2xl px-6 py-3 text-sm font-bold disabled:opacity-40"
              >
                Check Sentence
              </button>
            </div>
          )}
        </div>
      )}

      {/* ===== STAGE 5: PASSPORT STAMP CELEBRATION ===== */}
      {stage === "celebrate" && (
        <div className="lingolo-card rounded-3xl p-8 text-center animate-panel-in">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl lingolo-muted text-5xl">
            {unit.passportStampEmoji}
          </div>
          <div
            className="mt-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider"
            style={{ backgroundColor: "var(--brand-soft)", color: "var(--brand-ink)" }}
          >
            Passport Stamp Unlocked
          </div>
          <h3 className="font-display mt-2 text-2xl font-bold sm:text-3xl">
            {unit.passportStampTitle}
          </h3>
          <p
            className="mx-auto mt-2 max-w-md text-sm"
            style={{ color: "var(--text-subtle)" }}
          >
            Completed in the <strong>{accent.label}</strong> accent. FSRS has scheduled your next contextual review automatically.
          </p>
          <div className="mt-6">
            <button
              type="button"
              onClick={onClose}
              className="btn-primary rounded-2xl px-6 py-3 text-sm font-bold"
            >
              Back to Adventure Map
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
