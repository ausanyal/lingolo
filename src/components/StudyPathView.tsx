"use client";

import React from "react";
import {
  CheckCircle2,
  Play,
  Volume2,
  ArrowRight,
  Sparkles,
  Award,
  Clock,
  Globe2,
} from "lucide-react";
import {
  AccentOption,
  LanguageMeta,
  LearnerProfile,
  RegisterMode,
  SpeechSpeed,
  VoiceGender,
} from "@/types/lingolo";
import { buildStudyPath, StudyPathStep } from "@/data/studyPath";
import { getUnitItems } from "@/data/curriculum";
import { speakPhrase } from "@/lib/speech";
import { playTapSound } from "@/lib/feedback";

interface StudyPathViewProps {
  profile: LearnerProfile;
  targetMeta: LanguageMeta;
  nativeMeta: LanguageMeta;
  activeAccent: AccentOption;
  cognateTip: string;
  isStepCompleted: (step: StudyPathStep) => boolean;
  onLaunchStep: (step: StudyPathStep) => void;
  onOpenLanguagePicker: () => void;
  onChangeVoiceGender: (g: VoiceGender) => void;
  onChangeSpeechSpeed: (s: SpeechSpeed) => void;
  onChangeRegister: (r: RegisterMode) => void;
  onTogglePhonetics: () => void;
  onLevelUpNativeChallenge: () => void;
}

export function StudyPathView({
  profile,
  targetMeta,
  nativeMeta,
  activeAccent,
  cognateTip,
  isStepCompleted,
  onLaunchStep,
  onOpenLanguagePicker,
  onChangeVoiceGender,
  onChangeSpeechSpeed,
  onChangeRegister,
  onTogglePhonetics,
  onLevelUpNativeChallenge,
}: StudyPathViewProps) {
  const allSteps = buildStudyPath(targetMeta.code);
  const chapter1Steps = allSteps.filter((s) => s.chapter === 1);
  const chapter2Steps = allSteps.filter((s) => s.chapter === 2);

  const chapter1DoneCount = chapter1Steps.filter(isStepCompleted).length;
  const chapter1Complete = chapter1DoneCount === chapter1Steps.length;
  const chapter1Pct = Math.round(
    (chapter1DoneCount / chapter1Steps.length) * 100
  );

  // Pick the exact single "Up Next" step so the learner never wonders what to click
  const nextStep =
    allSteps.find((s) => !isStepCompleted(s)) ?? chapter2Steps[0];

  return (
    <div className="space-y-6 animate-panel-in">
      {/* ===== 1. UP NEXT GUIDED HERO CARD ===== */}
      <div className="lingolo-hero-card relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div
          className="absolute inset-x-0 top-0 h-1.5"
          style={{
            background: `linear-gradient(90deg, ${targetMeta.accentColor}, var(--brand), #14b8a6)`,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: targetMeta.accentColor }}
        />

        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-xl space-y-2">
            <div
              className="inline-flex flex-wrap items-center gap-2 text-xs font-semibold"
              style={{ color: "var(--text-subtle)" }}
            >
              <span>
                {nativeMeta.flag} {nativeMeta.name} → {targetMeta.flag}{" "}
                {targetMeta.name}
              </span>
              <span>·</span>
              <span>{activeAccent.label}</span>
              <span>·</span>
              <span style={{ color: "var(--brand)" }} className="font-bold">
                {chapter1Complete
                  ? "Chapter 1 Mastered · Endless Fluency"
                  : `Step ${nextStep.stepNumber} of ${chapter1Steps.length}`}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl lingolo-muted text-2xl">
                {nextStep.emoji}
              </span>
              <div>
                <div
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: "var(--brand)" }}
                >
                  Up Next · {nextStep.kindLabel}
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  {profile.mode === "kid" ? nextStep.kidTitle : nextStep.title}
                </h1>
              </div>
            </div>

            <p
              className="text-sm leading-relaxed"
              style={{ color: "var(--text-subtle)" }}
            >
              {nextStep.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onLaunchStep(nextStep);
              }}
              className="btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold"
            >
              <Play className="h-4 w-4 fill-current" />
              {chapter1Complete
                ? `Start Daily Quest`
                : `Continue · Step ${nextStep.stepNumber}`}
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                void speakPhrase({
                  text: targetMeta.greeting,
                  accent: activeAccent,
                  gender: profile.voiceGender,
                  speed: profile.speechSpeed,
                });
              }}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl lingolo-muted px-4 py-3.5 text-sm font-bold"
              title={`Hear "${targetMeta.greeting}"`}
            >
              <Volume2 className="h-4 w-4" style={{ color: "var(--brand)" }} />
              {targetMeta.greeting}
            </button>
          </div>
        </div>

        {/* Chapter 1 Progress Bar */}
        <div className="mt-6 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span style={{ color: "var(--text-subtle)" }}>
              Chapter 1: First Real {targetMeta.name} Conversation
            </span>
            <span className="font-bold">
              {chapter1DoneCount}/{chapter1Steps.length} steps ({chapter1Pct}%)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full lingolo-muted">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(4, chapter1Pct)}%`,
                backgroundColor: chapter1Complete ? "#16a34a" : "var(--brand)",
              }}
            />
          </div>
        </div>

        {/* Compact Voice, Pace & Register Bar */}
        <div
          className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <p className="max-w-md" style={{ color: "var(--text-subtle)" }}>
            {cognateTip}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-full p-0.5 lingolo-muted font-bold">
              {(["female", "male"] as VoiceGender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onChangeVoiceGender(g);
                    void speakPhrase({
                      text: targetMeta.greeting,
                      accent: activeAccent,
                      gender: g,
                      speed: profile.speechSpeed,
                    });
                  }}
                  className={`rounded-full px-2.5 py-1 transition ${
                    profile.voiceGender === g
                      ? "lingolo-card shadow-xs"
                      : "opacity-65 hover:opacity-100"
                  }`}
                >
                  {g === "female" ? "Female" : "Male"}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-full p-0.5 lingolo-muted font-bold">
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
                    void speakPhrase({
                      text: targetMeta.greeting,
                      accent: activeAccent,
                      gender: profile.voiceGender,
                      speed: sp.id,
                    });
                  }}
                  className={`rounded-full px-2.5 py-1 transition ${
                    profile.speechSpeed === sp.id
                      ? "lingolo-card shadow-xs"
                      : "opacity-65 hover:opacity-100"
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-full p-0.5 lingolo-muted font-bold">
              {(["everyday", "formal"] as RegisterMode[]).map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onChangeRegister(reg);
                  }}
                  className={`rounded-full px-2.5 py-1 transition ${
                    profile.register === reg
                      ? "lingolo-card shadow-xs"
                      : "opacity-65 hover:opacity-100"
                  }`}
                >
                  {reg === "everyday" ? "Everyday" : "Formal"}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onTogglePhonetics();
              }}
              className="btn-tactile rounded-full lingolo-muted px-3 py-1.5 font-bold"
            >
              {profile.showPhoneticBridge ? "Phonetics: On" : "Pure Script"}
            </button>
          </div>
        </div>
      </div>

      {/* ===== 2. CONNECTED VERTICAL STUDY PATH (CHAPTER 1) ===== */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-lg font-bold tracking-tight sm:text-xl">
            Chapter 1 · Guided Study Path
          </h2>
          <span className="text-xs font-semibold" style={{ color: "var(--text-subtle)" }}>
            Lessons, script, stories & live voice in exact learning order
          </span>
        </div>

        <div className="relative space-y-3 pl-10 sm:pl-12">
          {/* Vertical connecting guide line */}
          <div
            className="pointer-events-none absolute bottom-8 left-4 top-8 w-0.5 sm:left-5"
            style={{ backgroundColor: "var(--border-soft)" }}
            aria-hidden="true"
          />

          {chapter1Steps.map((step) => {
            const done = isStepCompleted(step);
            const isCurrent = nextStep.id === step.id;
            const unitItems = step.unitId
              ? getUnitItems(targetMeta.code, step.unitId)
              : [];

            return (
              <div key={step.id} className="relative">
                {/* Timeline Step Node */}
                <div
                  className={`absolute -left-10 top-6 flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold sm:-left-12 sm:h-10 sm:w-10 ${
                    done
                      ? "bg-emerald-600 text-white"
                      : isCurrent
                      ? "bg-[var(--brand)] text-white ring-4 ring-orange-500/20"
                      : "lingolo-card"
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" />
                  ) : (
                    step.stepNumber
                  )}
                </div>

                {/* Milestone Card */}
                <div
                  className={`lingolo-card rounded-3xl p-5 transition ${
                    isCurrent
                      ? "ring-2 ring-[var(--brand)]"
                      : done
                      ? "opacity-90"
                      : "opacity-85 hover:opacity-100"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl lingolo-muted text-xl">
                        {step.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                          <span
                            className="uppercase tracking-wider"
                            style={{
                              color: isCurrent
                                ? "var(--brand)"
                                : "var(--text-subtle)",
                            }}
                          >
                            {step.kindLabel}
                          </span>
                          <span
                            className="inline-flex items-center gap-1 font-medium"
                            style={{ color: "var(--text-subtle)" }}
                          >
                            · <Clock className="h-3 w-3" /> {step.estimatedMinutes} min
                          </span>
                          {isCurrent && (
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                              style={{
                                backgroundColor: "var(--brand-soft)",
                                color: "var(--brand-ink)",
                              }}
                            >
                              Up Next
                            </span>
                          )}
                          {done && (
                            <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                              Done
                            </span>
                          )}
                        </div>
                        <h3 className="font-display mt-0.5 text-base font-bold tracking-tight sm:text-lg">
                          {profile.mode === "kid" ? step.kidTitle : step.title}
                        </h3>
                        <p
                          className="mt-0.5 text-xs leading-relaxed"
                          style={{ color: "var(--text-subtle)" }}
                        >
                          {step.description}
                        </p>

                        {/* Tap-to-hear preview chips for Lesson steps */}
                        {unitItems.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {unitItems.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  playTapSound();
                                  void speakPhrase({
                                    text: item[profile.register].text,
                                    accent: activeAccent,
                                    gender: profile.voiceGender,
                                    speed: profile.speechSpeed,
                                  });
                                }}
                                className="btn-tactile inline-flex items-center gap-1 rounded-full lingolo-muted px-2.5 py-1 text-xs font-semibold hover:text-[var(--brand)]"
                              >
                                <Volume2 className="h-3 w-3 opacity-55" />
                                {item[profile.register].text}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onLaunchStep(step);
                      }}
                      className={
                        isCurrent
                          ? "btn-primary inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-5 py-2.5 text-xs font-bold"
                          : "btn-tactile inline-flex shrink-0 items-center gap-1.5 rounded-2xl lingolo-muted px-4 py-2.5 text-xs font-bold"
                      }
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {done ? "Replay" : isCurrent ? "Start" : "Jump In"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ===== 3. CHAPTER 2: WHAT COMES NEXT (ENDLESS MASTERY LOOP) ===== */}
      <div className="lingolo-card rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--semantic-info)" }}>
              <Sparkles className="h-3.5 w-3.5" /> Chapter 2 · Beyond the Basics
            </div>
            <h2 className="font-display mt-1 text-xl font-bold tracking-tight">
              {chapter1Complete
                ? `Chapter 1 Complete! Welcome to Endless ${targetMeta.name} Fluency`
                : `What Unlocks Next: Daily Real-World Mastery`}
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed sm:text-sm" style={{ color: "var(--text-subtle)" }}>
              Once you finish Chapter 1, Lingolo never runs out — rotate through fresh FSRS memory stories, camera scavenger hunts, and Pure-Script Native-Speed voice missions, or add another of the 13 languages!
            </p>
          </div>

          {chapter1Complete && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onLevelUpNativeChallenge();
                }}
                className="btn-primary inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold"
              >
                <Award className="h-4 w-4" /> Enable Pure Script + Native Speed
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onOpenLanguagePicker();
                }}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl lingolo-muted px-4 py-2.5 text-xs font-bold"
              >
                <Globe2 className="h-4 w-4" /> Try Another Language
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {chapter2Steps.map((step) => {
            const done = isStepCompleted(step);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  onLaunchStep(step);
                }}
                className="btn-tactile flex flex-col justify-between rounded-2xl lingolo-muted p-4 text-left hover:ring-2 hover:ring-[var(--brand)]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">{step.emoji}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text-subtle)" }}>
                      {done ? "✓ Practiced" : step.kindLabel}
                    </span>
                  </div>
                  <div className="font-display mt-2.5 text-sm font-bold">
                    {profile.mode === "kid" ? step.kidTitle : step.title}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-subtle)" }}>
                    {step.description}
                  </p>
                </div>
                <div className="mt-3 inline-flex items-center gap-1 text-xs font-bold" style={{ color: "var(--brand)" }}>
                  Launch <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
