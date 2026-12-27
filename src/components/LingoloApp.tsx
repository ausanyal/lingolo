"use client";

import React, { useEffect, useState } from "react";
import {
  Compass,
  Mic,
  PenTool,
  Brain,
  Camera,
  Globe2,
  Volume2,
  VolumeX,
  Flame,
  Heart,
  Users,
  Sun,
  Moon,
  Layers,
  CheckCircle2,
  Languages,
} from "lucide-react";
import {
  ConversationWorld,
  LanguageCode,
  LearnerProfile,
  LessonUnit,
  ThemePreference,
} from "@/types/lingolo";
import { LANGUAGE_MAP, getCognateBridgeTip } from "@/data/languages";
import { LESSON_UNITS, getUnitItems } from "@/data/curriculum";
import { StudyPathStep } from "@/data/studyPath";
import { BUDDIES, loadProfiles, saveProfiles } from "@/lib/storage";
import { reviewFSRSCard, ReviewGrade } from "@/lib/fsrs";
import {
  playCorrectChime,
  playTapSound,
  setSoundEffectsEnabled,
} from "@/lib/feedback";
import { ModalDialog } from "./ModalDialog";
import { AmbientBackdrop } from "./AmbientBackdrop";
import { StudyPathView } from "./StudyPathView";
import { LessonPlayer } from "./LessonPlayer";
import { ScriptStudio } from "./ScriptStudio";
import { ConversationWorlds } from "./ConversationWorlds";
import { SnapAndLearn } from "./SnapAndLearn";
import { FSRSStoryReview } from "./FSRSStoryReview";
import { SayAnything } from "./SayAnything";
import { LanguageMatrixModal } from "./LanguageMatrixModal";
import { ParentPulseModal } from "./ParentPulseModal";

type PrimaryTab = "path" | "translate" | "lab";
type LabTool = "worlds" | "translate" | "script" | "stories" | "snap";

export function LingoloApp() {
  const [profiles, setProfiles] = useState<LearnerProfile[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>("path");
  const [labTool, setLabTool] = useState<LabTool>("worlds");
  const [activeStep, setActiveStep] = useState<StudyPathStep | null>(null);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [parentModalOpen, setParentModalOpen] = useState(false);
  const [themePref, setThemePref] = useState<ThemePreference>("system");
  const [resolvedDark, setResolvedDark] = useState(false);
  const [sfxOn, setSfxOn] = useState(true);
  const [geminiEnabled, setGeminiEnabled] = useState(false);
  const [ttsEngine, setTtsEngine] = useState<string>("browser-ranked");

  useEffect(() => {
    const loaded = loadProfiles();
    setProfiles(loaded.profiles);
    setActiveId(loaded.activeId);

    try {
      const saved = localStorage.getItem("lingolo_color_scheme");
      if (saved === "light" || saved === "dark") {
        setThemePref(saved);
      }
    } catch {
      // ignore storage errors
    }

    setHydrated(true);

    fetch("/api/health")
      .then((r) => r.json())
      .then((d: { geminiEnabled?: boolean; ttsEngine?: string }) => {
        setGeminiEnabled(Boolean(d.geminiEnabled));
        if (d.ttsEngine) setTtsEngine(d.ttsEngine);
      })
      .catch(() => {});
  }, []);

  const activeProfile =
    profiles.find((p) => p.id === activeId) ?? profiles[0] ?? null;

  useEffect(() => {
    if (!activeProfile) return;
    document.documentElement.dataset.learnerMode = activeProfile.mode;
  }, [activeProfile]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const isDark =
        themePref === "dark" || (themePref === "system" && mq.matches);
      setResolvedDark(isDark);
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (themePref === "system") {
        delete document.documentElement.dataset.theme;
        meta?.setAttribute("content", "light dark");
      } else {
        document.documentElement.dataset.theme = themePref;
        meta?.setAttribute("content", themePref);
      }
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [themePref]);

  function commitProfiles(nextProfiles: LearnerProfile[], nextActiveId: string) {
    setProfiles(nextProfiles);
    setActiveId(nextActiveId);
    saveProfiles(nextProfiles, nextActiveId);
  }

  function updateActiveProfile(updater: (p: LearnerProfile) => LearnerProfile) {
    if (!activeProfile) return;
    const next = profiles.map((p) =>
      p.id === activeProfile.id ? updater(p) : p
    );
    commitProfiles(next, activeProfile.id);
  }

  function toggleTheme() {
    playTapSound();
    const next: ThemePreference = resolvedDark ? "light" : "dark";
    setThemePref(next);
    try {
      localStorage.setItem("lingolo_color_scheme", next);
    } catch {
      // ignore
    }
  }

  if (!hydrated || !activeProfile) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-8 flex items-center justify-between">
          <div className="lingolo-skeleton h-9 w-36 rounded-xl" />
          <div className="lingolo-skeleton h-10 w-44 rounded-2xl" />
          <div className="lingolo-skeleton h-10 w-32 rounded-2xl" />
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="hidden space-y-4 lg:col-span-3 lg:block">
            <div className="lingolo-skeleton h-40 rounded-3xl" />
            <div className="lingolo-skeleton h-48 rounded-3xl" />
          </div>
          <div className="space-y-4 lg:col-span-9">
            <div className="lingolo-skeleton h-52 rounded-3xl" />
            <div className="lingolo-skeleton h-28 rounded-3xl" />
            <div className="lingolo-skeleton h-28 rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  const targetMeta = LANGUAGE_MAP[activeProfile.targetLanguage];
  const nativeMeta = LANGUAGE_MAP[activeProfile.nativeLanguage];
  const activeAccentId =
    activeProfile.accentByLanguage[targetMeta.code] ?? targetMeta.accents[0].id;
  const activeAccent =
    targetMeta.accents.find((a) => a.id === activeAccentId) ??
    targetMeta.accents[0];
  const buddy = BUDDIES[activeProfile.buddy];
  const cognateTip = getCognateBridgeTip(nativeMeta.code, targetMeta.code);

  function markPathStepComplete(stepId: string) {
    updateActiveProfile((p) => ({
      ...p,
      completedPathSteps: {
        ...(p.completedPathSteps || {}),
        [`${p.targetLanguage}:${stepId}`]: true,
      },
    }));
  }

  function isStepCompleted(step: StudyPathStep): boolean {
    const lang = targetMeta.code;
    if (activeProfile.completedPathSteps?.[`${lang}:${step.id}`]) return true;
    if (step.unitId && activeProfile.completedUnits[`${lang}:${step.unitId}`]) {
      return true;
    }
    return false;
  }

  function handleItemReviewed(
    itemId: string,
    grade: ReviewGrade,
    spokenPhrase?: string
  ) {
    updateActiveProfile((p) => {
      const key = `${p.targetLanguage}:${itemId}`;
      const nextCard = reviewFSRSCard(
        p.fsrsCards[key],
        p.targetLanguage,
        itemId,
        grade
      );
      const nextMetrics = { ...p.fluencyMetrics };
      if (spokenPhrase) {
        nextMetrics.speaking = Math.min(100, nextMetrics.speaking + 2);
      } else {
        nextMetrics.listening = Math.min(100, nextMetrics.listening + 1);
      }
      nextMetrics.activeRecall = Math.min(100, nextMetrics.activeRecall + 1);

      const nextLogs = spokenPhrase
        ? [
            {
              id: `log-${Date.now()}`,
              timestamp: Date.now(),
              language: p.targetLanguage,
              type: "lesson" as const,
              summary: `Spoke in ${LANGUAGE_MAP[p.targetLanguage].name}`,
              spokenPhrase,
              score: grade === 4 ? 96 : 86,
            },
            ...p.practiceLogs,
          ].slice(0, 25)
        : p.practiceLogs;

      return {
        ...p,
        fsrsCards: { ...p.fsrsCards, [key]: nextCard },
        fluencyMetrics: nextMetrics,
        practiceLogs: nextLogs,
      };
    });
  }

  function handleUnitComplete(unit: LessonUnit) {
    updateActiveProfile((p) => {
      const unitKey = `${p.targetLanguage}:${unit.id}`;
      const stampId = `stamp-${p.targetLanguage}-${unit.id}`;
      const alreadyHas = p.passportStamps.some((s) => s.id === stampId);
      const nextStamps = alreadyHas
        ? p.passportStamps
        : [
            ...p.passportStamps,
            {
              id: stampId,
              language: p.targetLanguage,
              title: `${LANGUAGE_MAP[p.targetLanguage].name}: ${unit.passportStampTitle}`,
              emoji: unit.passportStampEmoji,
              earnedAt: Date.now(),
            },
          ];

      const nextSteps = { ...(p.completedPathSteps || {}) };
      if (activeStep) {
        nextSteps[`${p.targetLanguage}:${activeStep.id}`] = true;
      }

      return {
        ...p,
        completedUnits: { ...p.completedUnits, [unitKey]: true },
        completedPathSteps: nextSteps,
        passportStamps: nextStamps,
        fluencyMetrics: {
          speaking: Math.min(100, p.fluencyMetrics.speaking + 4),
          listening: Math.min(100, p.fluencyMetrics.listening + 4),
          activeRecall: Math.min(100, p.fluencyMetrics.activeRecall + 5),
          scriptLiteracy: Math.min(100, p.fluencyMetrics.scriptLiteracy + 3),
        },
        practiceLogs: [
          {
            id: `unit-${Date.now()}`,
            timestamp: Date.now(),
            language: p.targetLanguage,
            type: "lesson" as const,
            summary: `Completed "${unit.title}" & earned ${unit.passportStampEmoji} stamp!`,
          },
          ...p.practiceLogs,
        ].slice(0, 25),
      };
    });
  }

  function handleWorldComplete(world: ConversationWorld, spokenPhrase: string) {
    updateActiveProfile((p) => {
      const stampId = `world-${world.id}`;
      const alreadyHas = p.passportStamps.some((s) => s.id === stampId);
      const nextSteps = { ...(p.completedPathSteps || {}) };
      if (activeStep) {
        nextSteps[`${p.targetLanguage}:${activeStep.id}`] = true;
      }

      return {
        ...p,
        completedPathSteps: nextSteps,
        passportStamps: alreadyHas
          ? p.passportStamps
          : [
              ...p.passportStamps,
              {
                id: stampId,
                language: world.language,
                title: world.passportStamp,
                emoji: world.characterEmoji,
                earnedAt: Date.now(),
              },
            ],
        fluencyMetrics: {
          ...p.fluencyMetrics,
          speaking: Math.min(100, p.fluencyMetrics.speaking + 6),
          listening: Math.min(100, p.fluencyMetrics.listening + 4),
        },
        practiceLogs: [
          {
            id: `world-log-${Date.now()}`,
            timestamp: Date.now(),
            language: world.language,
            type: "voice-world" as const,
            summary: `Completed Voice World: ${world.title}`,
            spokenPhrase,
          },
          ...p.practiceLogs,
        ].slice(0, 25),
      };
    });
  }

  function handleGlyphTraced(glyphKey: string, char: string) {
    updateActiveProfile((p) => {
      const nextSteps = { ...(p.completedPathSteps || {}) };
      if (activeStep?.kind === "script") {
        nextSteps[`${p.targetLanguage}:${activeStep.id}`] = true;
      }
      return {
        ...p,
        completedPathSteps: nextSteps,
        tracedGlyphs: {
          ...p.tracedGlyphs,
          [glyphKey]: (p.tracedGlyphs[glyphKey] || 0) + 1,
        },
        fluencyMetrics: {
          ...p.fluencyMetrics,
          scriptLiteracy: Math.min(100, p.fluencyMetrics.scriptLiteracy + 4),
        },
        practiceLogs: [
          {
            id: `trace-${Date.now()}`,
            timestamp: Date.now(),
            language: p.targetLanguage,
            type: "script" as const,
            summary: `Traced "${char}" in ${LANGUAGE_MAP[p.targetLanguage].scriptName} Studio`,
          },
          ...p.practiceLogs,
        ].slice(0, 25),
      };
    });
  }

  const activeLessonUnit =
    activeStep?.kind === "lesson" && activeStep.unitId
      ? LESSON_UNITS.find((u) => u.id === activeStep.unitId) ?? null
      : null;

  const labTools: Array<{ id: LabTool; label: string; icon: React.ReactNode }> = [
    { id: "worlds", label: "Voice Worlds", icon: <Mic className="h-4 w-4" /> },
    { id: "translate", label: "Say Anything", icon: <Languages className="h-4 w-4" /> },
    { id: "script", label: "Script Studio", icon: <PenTool className="h-4 w-4" /> },
    { id: "stories", label: "FSRS Stories", icon: <Brain className="h-4 w-4" /> },
    { id: "snap", label: "Snap & Learn", icon: <Camera className="h-4 w-4" /> },
  ];

  return (
    <div className="relative isolate min-h-dvh pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] lg:pb-8">
      <AmbientBackdrop accentColor={targetMeta.accentColor} isDark={resolvedDark} />
      {/* ===== LIQUID GLASS TOP HEADER ===== */}
      <header
        className="lingolo-glass sticky top-0 z-30 border-b"
        style={{ borderColor: "var(--border-soft)" }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setPrimaryTab("path");
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <img src="/icon.svg" alt="Lingolo" className="h-9 w-9 rounded-xl" />
            <div className="flex items-center gap-2">
              <span className="font-display text-xl font-bold tracking-tight">
                lingolo
              </span>
              <span
                className="hidden rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:inline-block"
                style={{
                  backgroundColor: "var(--brand-soft)",
                  color: "var(--brand-ink)",
                }}
              >
                13 Languages
              </span>
            </div>
          </button>

          {/* Language & Regional Accent Pill */}
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setLangModalOpen(true);
            }}
            className="btn-tactile lingolo-card inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-bold sm:text-sm"
          >
            <Globe2 className="h-4 w-4" style={{ color: "var(--brand)" }} />
            <span>
              {targetMeta.flag} {targetMeta.name}
            </span>
            <span
              className="hidden rounded-full lingolo-muted px-2 py-0.5 text-[11px] font-semibold md:inline-block"
              style={{ color: "var(--text-subtle)" }}
            >
              {activeAccent.city}
            </span>
          </button>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                updateActiveProfile((p) => ({
                  ...p,
                  mode: p.mode === "kid" ? "adult" : "kid",
                }));
              }}
              className="btn-tactile lingolo-card hidden rounded-full px-3 py-2 text-xs font-bold md:inline-flex md:items-center md:gap-1.5"
            >
              <span>{buddy.emoji}</span>
              <span>{activeProfile.mode === "kid" ? "Kid" : "Adult"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !sfxOn;
                setSfxOn(next);
                setSoundEffectsEnabled(next);
              }}
              aria-label={sfxOn ? "Mute UI chimes" : "Enable UI chimes"}
              className="btn-tactile lingolo-card hidden rounded-full p-2 sm:inline-flex"
            >
              {sfxOn ? (
                <Volume2 className="h-4 w-4 opacity-70" />
              ) : (
                <VolumeX className="h-4 w-4 opacity-40" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                resolvedDark ? "Switch to Light Mode" : "Switch to Dark Mode"
              }
              title={
                resolvedDark
                  ? "Dark Aurora · Switch to Light Dawn"
                  : "Light Dawn · Switch to Dark Aurora"
              }
              className="btn-tactile lingolo-card inline-flex items-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-bold"
            >
              {resolvedDark ? (
                <Sun className="h-4 w-4 text-amber-300" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-500" />
              )}
              <span className="hidden xl:inline">
                {resolvedDark ? "Light" : "Dark"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                setParentModalOpen(true);
              }}
              className="btn-tactile lingolo-card inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold"
            >
              <Users className="h-3.5 w-3.5" style={{ color: "var(--brand)" }} />
              <span className="hidden sm:inline">{activeProfile.name}</span>
              <span className="rounded-full lingolo-muted px-1.5 py-0.5 text-[10px]">
                {activeProfile.passportStamps.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* ===== MAIN SHELL ===== */}
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:py-8">
        {/* Desktop Sidebar: Simplified to 2 Clear Destinations */}
        <aside className="hidden space-y-4 lg:col-span-3 lg:block">
          <nav
            aria-label="Main navigation"
            className="lingolo-card space-y-1 rounded-3xl p-2.5"
          >
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setPrimaryTab("path");
              }}
              className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-sm font-bold transition ${
                primaryTab === "path"
                  ? "bg-[var(--brand)] text-white"
                  : "opacity-80 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/5"
              }`}
            >
              <span className="flex items-center gap-3">
                <Compass className="h-5 w-5" />
                Study Path
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  primaryTab === "path"
                    ? "bg-white/25 text-white"
                    : "lingolo-muted"
                }`}
              >
                Guided
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                setPrimaryTab("translate");
              }}
              className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-sm font-bold transition ${
                primaryTab === "translate"
                  ? "bg-[var(--brand)] text-white"
                  : "opacity-80 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/5"
              }`}
            >
              <span className="flex items-center gap-3">
                <Languages className="h-5 w-5" />
                Say Anything
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  primaryTab === "translate"
                    ? "bg-white/25 text-white"
                    : "lingolo-muted"
                }`}
              >
                Ask
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                setPrimaryTab("lab");
              }}
              className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-sm font-bold transition ${
                primaryTab === "lab"
                  ? "bg-[var(--brand)] text-white"
                  : "opacity-80 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/5"
              }`}
            >
              <span className="flex items-center gap-3">
                <Layers className="h-5 w-5" />
                Practice Lab
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  primaryTab === "lab"
                    ? "bg-white/25 text-white"
                    : "lingolo-muted"
                }`}
              >
                Free
              </span>
            </button>
          </nav>

          {/* Compact Progress Card */}
          <div className="lingolo-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl lingolo-muted text-2xl">
                {buddy.emoji}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">{buddy.name}</div>
                <div
                  className="truncate text-[11px]"
                  style={{ color: "var(--text-subtle)" }}
                >
                  {activeProfile.mode === "kid" ? "Kid Explorer" : "Adult Mastery"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl lingolo-muted p-3">
                <div className="flex items-center gap-1 text-lg font-extrabold">
                  <Flame className="h-4 w-4" style={{ color: "var(--brand)" }} />
                  {activeProfile.streakDays}
                </div>
                <div
                  className="text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: "var(--text-subtle)" }}
                >
                  Day Streak
                </div>
              </div>
              <div className="rounded-2xl lingolo-muted p-3">
                <div className="flex items-center gap-1 text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                  <Heart className="h-4 w-4 fill-current" />∞
                </div>
                <div
                  className="text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: "var(--text-subtle)" }}
                >
                  Zero Lockout
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <div className="flex justify-between text-xs font-semibold">
                  <span style={{ color: "var(--text-subtle)" }}>Speaking</span>
                  <span className="font-bold">
                    {activeProfile.fluencyMetrics.speaking}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full lingolo-muted">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${activeProfile.fluencyMetrics.speaking}%`,
                      backgroundColor: "var(--brand)",
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold">
                  <span style={{ color: "var(--text-subtle)" }}>
                    Script Literacy
                  </span>
                  <span className="font-bold">
                    {activeProfile.fluencyMetrics.scriptLiteracy}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full lingolo-muted">
                  <div
                    className="h-full rounded-full bg-teal-500 transition-all duration-300"
                    style={{
                      width: `${activeProfile.fluencyMetrics.scriptLiteracy}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div
              className="flex items-center gap-2 border-t pt-3 text-[11px] font-semibold"
              style={{
                borderColor: "var(--border-soft)",
                color: "var(--text-subtle)",
              }}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  ttsEngine !== "browser-ranked"
                    ? "bg-emerald-500"
                    : "bg-amber-400"
                }`}
              />
              {ttsEngine === "gemini-3.8-flash-tts"
                ? "Gemini 3.8 Studio Voice"
                : ttsEngine === "google-cloud-chirp3-hd"
                ? "Chirp 3 HD Studio Voice"
                : "Enhanced Browser Voice"}
            </div>
          </div>
        </aside>

        {/* Main Content Workspace */}
        <main className="lg:col-span-9 space-y-6">
          {/* ===== PRIMARY VIEW 1: GUIDED STUDY PATH ===== */}
          {primaryTab === "path" && (
            <StudyPathView
              profile={activeProfile}
              targetMeta={targetMeta}
              nativeMeta={nativeMeta}
              activeAccent={activeAccent}
              cognateTip={cognateTip}
              isStepCompleted={isStepCompleted}
              onLaunchStep={(step) => setActiveStep(step)}
              onOpenLanguagePicker={() => setLangModalOpen(true)}
              onChangeVoiceGender={(g) =>
                updateActiveProfile((p) => ({ ...p, voiceGender: g }))
              }
              onChangeSpeechSpeed={(s) =>
                updateActiveProfile((p) => ({ ...p, speechSpeed: s }))
              }
              onChangeRegister={(r) =>
                updateActiveProfile((p) => ({ ...p, register: r }))
              }
              onTogglePhonetics={() =>
                updateActiveProfile((p) => ({
                  ...p,
                  showPhoneticBridge: !p.showPhoneticBridge,
                }))
              }
              onLevelUpNativeChallenge={() => {
                playCorrectChime();
                updateActiveProfile((p) => ({
                  ...p,
                  showPhoneticBridge: false,
                  speechSpeed: "native",
                }));
              }}
            />
          )}

          {/* ===== PRIMARY VIEW 2: SAY ANYTHING (INTERACTIVE PHRASE CONVERTER) ===== */}
          {primaryTab === "translate" && (
            <SayAnything
              language={targetMeta}
              nativeLanguage={nativeMeta}
              accent={activeAccent}
              voiceGender={activeProfile.voiceGender}
              speechSpeed={activeProfile.speechSpeed}
              onChangeVoiceGender={(g) =>
                updateActiveProfile((p) => ({ ...p, voiceGender: g }))
              }
              onChangeSpeechSpeed={(s) =>
                updateActiveProfile((p) => ({ ...p, speechSpeed: s }))
              }
              learnerMode={activeProfile.mode}
              register={activeProfile.register}
              onChangeRegister={(r) =>
                updateActiveProfile((p) => ({ ...p, register: r }))
              }
              showBridge={activeProfile.showPhoneticBridge}
              onPhrasePracticed={(sourceText, translatedText, score) =>
                updateActiveProfile((p) => ({
                  ...p,
                  fluencyMetrics: {
                    ...p.fluencyMetrics,
                    speaking: Math.min(
                      100,
                      p.fluencyMetrics.speaking + (score ? 3 : 1)
                    ),
                    activeRecall: Math.min(
                      100,
                      p.fluencyMetrics.activeRecall + 1
                    ),
                  },
                  practiceLogs: [
                    {
                      id: `say-${Date.now()}`,
                      timestamp: Date.now(),
                      language: p.targetLanguage,
                      type: "lesson" as const,
                      summary: `Converted "${sourceText}" → ${translatedText}`,
                      spokenPhrase: translatedText,
                      score,
                    },
                    ...p.practiceLogs,
                  ].slice(0, 25),
                }))
              }
            />
          )}

          {/* ===== PRIMARY VIEW 3: FREE PRACTICE LAB ===== */}
          {primaryTab === "lab" && (
            <div className="space-y-5 animate-panel-in">
              <div className="lingolo-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
                <div>
                  <h1 className="font-display text-lg font-bold tracking-tight">
                    Free Practice Lab
                  </h1>
                  <p
                    className="text-xs"
                    style={{ color: "var(--text-subtle)" }}
                  >
                    Jump straight into any studio tool anytime outside your Study Path.
                  </p>
                </div>
                <div className="inline-flex flex-wrap gap-1 rounded-2xl p-1 lingolo-muted">
                  {labTools.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setLabTool(tool.id);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                        labTool === tool.id
                          ? "lingolo-card shadow-xs text-[var(--brand)]"
                          : "opacity-70 hover:opacity-100"
                      }`}
                    >
                      {tool.icon}
                      {tool.label}
                    </button>
                  ))}
                </div>
              </div>

              {labTool === "worlds" && (
                <ConversationWorlds
                  language={targetMeta}
                  nativeLanguage={nativeMeta}
                  accent={activeAccent}
                  voiceGender={activeProfile.voiceGender}
                  speechSpeed={activeProfile.speechSpeed}
                  onChangeSpeechSpeed={(s) =>
                    updateActiveProfile((p) => ({ ...p, speechSpeed: s }))
                  }
                  learnerMode={activeProfile.mode}
                  register={activeProfile.register}
                  showBridge={activeProfile.showPhoneticBridge}
                  geminiEnabled={geminiEnabled}
                  onMissionComplete={handleWorldComplete}
                />
              )}

              {labTool === "translate" && (
                <SayAnything
                  language={targetMeta}
                  nativeLanguage={nativeMeta}
                  accent={activeAccent}
                  voiceGender={activeProfile.voiceGender}
                  speechSpeed={activeProfile.speechSpeed}
                  onChangeVoiceGender={(g) =>
                    updateActiveProfile((p) => ({ ...p, voiceGender: g }))
                  }
                  onChangeSpeechSpeed={(s) =>
                    updateActiveProfile((p) => ({ ...p, speechSpeed: s }))
                  }
                  learnerMode={activeProfile.mode}
                  register={activeProfile.register}
                  onChangeRegister={(r) =>
                    updateActiveProfile((p) => ({ ...p, register: r }))
                  }
                  showBridge={activeProfile.showPhoneticBridge}
                />
              )}

              {labTool === "script" && (
                <ScriptStudio
                  language={targetMeta}
                  accent={activeAccent}
                  voiceGender={activeProfile.voiceGender}
                  speechSpeed={activeProfile.speechSpeed}
                  tracedGlyphs={activeProfile.tracedGlyphs}
                  onGlyphTraced={handleGlyphTraced}
                />
              )}

              {labTool === "stories" && (
                <FSRSStoryReview
                  language={targetMeta}
                  nativeLanguage={nativeMeta}
                  accent={activeAccent}
                  voiceGender={activeProfile.voiceGender}
                  speechSpeed={activeProfile.speechSpeed}
                  learnerMode={activeProfile.mode}
                  register={activeProfile.register}
                  showBridge={activeProfile.showPhoneticBridge}
                  fsrsCards={activeProfile.fsrsCards}
                  onStoryCompleted={(title) =>
                    updateActiveProfile((p) => ({
                      ...p,
                      fluencyMetrics: {
                        ...p.fluencyMetrics,
                        activeRecall: Math.min(
                          100,
                          p.fluencyMetrics.activeRecall + 5
                        ),
                        listening: Math.min(100, p.fluencyMetrics.listening + 3),
                      },
                      practiceLogs: [
                        {
                          id: `story-${Date.now()}`,
                          timestamp: Date.now(),
                          language: p.targetLanguage,
                          type: "story" as const,
                          summary: `Finished FSRS Review Story: "${title}"`,
                        },
                        ...p.practiceLogs,
                      ].slice(0, 25),
                    }))
                  }
                />
              )}

              {labTool === "snap" && (
                <SnapAndLearn
                  language={targetMeta}
                  nativeLanguage={nativeMeta}
                  accent={activeAccent}
                  voiceGender={activeProfile.voiceGender}
                  speechSpeed={activeProfile.speechSpeed}
                  learnerMode={activeProfile.mode}
                  register={activeProfile.register}
                  showBridge={activeProfile.showPhoneticBridge}
                  onWordCaptured={(word, meaning) =>
                    updateActiveProfile((p) => ({
                      ...p,
                      fluencyMetrics: {
                        ...p.fluencyMetrics,
                        activeRecall: Math.min(
                          100,
                          p.fluencyMetrics.activeRecall + 3
                        ),
                      },
                      practiceLogs: [
                        {
                          id: `snap-${Date.now()}`,
                          timestamp: Date.now(),
                          language: p.targetLanguage,
                          type: "snap" as const,
                          summary: `Snapped "${meaning}" → ${word}`,
                        },
                        ...p.practiceLogs,
                      ].slice(0, 25),
                    }))
                  }
                />
              )}
            </div>
          )}
        </main>
      </div>

      {/* ===== THUMB-FIRST MOBILE BOTTOM BAR (SIMPLIFIED: STUDY PATH + PRACTICE LAB + LANGUAGES) ===== */}
      <nav
        aria-label="Mobile navigation"
        className="lingolo-glass fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] lg:hidden"
        style={{ borderColor: "var(--border-soft)" }}
      >
        <button
          type="button"
          onClick={() => {
            playTapSound();
            setPrimaryTab("path");
          }}
          className={`flex flex-col items-center rounded-2xl px-4 py-1.5 text-[11px] font-bold transition ${
            primaryTab === "path" ? "text-[var(--brand)]" : "opacity-60"
          }`}
        >
          <span
            className={`rounded-full px-4 py-1 ${
              primaryTab === "path" ? "bg-[var(--brand-soft)]" : ""
            }`}
          >
            <Compass className="h-5 w-5" />
          </span>
          <span className="mt-0.5">Study Path</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setPrimaryTab("translate");
          }}
          className={`flex flex-col items-center rounded-2xl px-3 py-1.5 text-[11px] font-bold transition ${
            primaryTab === "translate" ? "text-[var(--brand)]" : "opacity-60"
          }`}
        >
          <span
            className={`rounded-full px-3.5 py-1 ${
              primaryTab === "translate" ? "bg-[var(--brand-soft)]" : ""
            }`}
          >
            <Languages className="h-5 w-5" />
          </span>
          <span className="mt-0.5">Say Any</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setPrimaryTab("lab");
          }}
          className={`flex flex-col items-center rounded-2xl px-4 py-1.5 text-[11px] font-bold transition ${
            primaryTab === "lab" ? "text-[var(--brand)]" : "opacity-60"
          }`}
        >
          <span
            className={`rounded-full px-4 py-1 ${
              primaryTab === "lab" ? "bg-[var(--brand-soft)]" : ""
            }`}
          >
            <Layers className="h-5 w-5" />
          </span>
          <span className="mt-0.5">Practice Lab</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapSound();
            setLangModalOpen(true);
          }}
          className="flex flex-col items-center rounded-2xl px-4 py-1.5 text-[11px] font-bold opacity-70"
        >
          <span className="rounded-full px-4 py-1">
            <Globe2 className="h-5 w-5" />
          </span>
          <span className="mt-0.5">{targetMeta.name}</span>
        </button>
      </nav>

      {/* ===== FOCUSED STUDY STEP MODAL / BOTTOM SHEET ===== */}
      <ModalDialog
        open={Boolean(activeStep)}
        onClose={() => setActiveStep(null)}
        title={
          activeStep
            ? `Step ${activeStep.stepNumber}: ${
                activeProfile.mode === "kid"
                  ? activeStep.kidTitle
                  : activeStep.title
              }`
            : ""
        }
        subtitle={activeStep?.description}
        maxWidthClass="max-w-4xl"
      >
        {activeStep?.kind === "lesson" && activeLessonUnit && (
          <LessonPlayer
            unit={activeLessonUnit}
            items={getUnitItems(targetMeta.code, activeLessonUnit.id)}
            language={targetMeta}
            nativeLanguage={nativeMeta}
            accent={activeAccent}
            voiceGender={activeProfile.voiceGender}
            speechSpeed={activeProfile.speechSpeed}
            onChangeVoiceGender={(g) =>
              updateActiveProfile((p) => ({ ...p, voiceGender: g }))
            }
            onChangeSpeechSpeed={(sp) =>
              updateActiveProfile((p) => ({ ...p, speechSpeed: sp }))
            }
            register={activeProfile.register}
            onToggleRegister={(r) =>
              updateActiveProfile((p) => ({ ...p, register: r }))
            }
            learnerMode={activeProfile.mode}
            showBridge={activeProfile.showPhoneticBridge}
            onItemReviewed={handleItemReviewed}
            onUnitComplete={handleUnitComplete}
            onClose={() => setActiveStep(null)}
          />
        )}

        {activeStep?.kind === "script" && (
          <div className="space-y-5">
            <ScriptStudio
              language={targetMeta}
              accent={activeAccent}
              voiceGender={activeProfile.voiceGender}
              speechSpeed={activeProfile.speechSpeed}
              tracedGlyphs={activeProfile.tracedGlyphs}
              onGlyphTraced={handleGlyphTraced}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  playCorrectChime();
                  markPathStepComplete(activeStep.id);
                  setActiveStep(null);
                }}
                className="btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold"
              >
                <CheckCircle2 className="h-4 w-4" />
                Complete Step & Return to Path
              </button>
            </div>
          </div>
        )}

        {activeStep?.kind === "voice-world" && (
          <ConversationWorlds
            language={targetMeta}
            nativeLanguage={nativeMeta}
            accent={activeAccent}
            voiceGender={activeProfile.voiceGender}
            speechSpeed={activeProfile.speechSpeed}
            onChangeSpeechSpeed={(s) =>
              updateActiveProfile((p) => ({ ...p, speechSpeed: s }))
            }
            learnerMode={activeProfile.mode}
            register={activeProfile.register}
            showBridge={activeProfile.showPhoneticBridge}
            geminiEnabled={geminiEnabled}
            initialWorldIndex={activeStep.worldIndex ?? 0}
            lockedWorld
            onMissionComplete={handleWorldComplete}
            onStepComplete={() => {
              markPathStepComplete(activeStep.id);
              setActiveStep(null);
            }}
            onSkipStep={() => {
              markPathStepComplete(activeStep.id);
              setActiveStep(null);
            }}
          />
        )}

        {activeStep?.kind === "story" && (
          <div className="space-y-5">
            <FSRSStoryReview
              language={targetMeta}
              nativeLanguage={nativeMeta}
              accent={activeAccent}
              voiceGender={activeProfile.voiceGender}
              speechSpeed={activeProfile.speechSpeed}
              learnerMode={activeProfile.mode}
              register={activeProfile.register}
              showBridge={activeProfile.showPhoneticBridge}
              fsrsCards={activeProfile.fsrsCards}
              onStoryCompleted={(title) => {
                markPathStepComplete(activeStep.id);
                updateActiveProfile((p) => ({
                  ...p,
                  fluencyMetrics: {
                    ...p.fluencyMetrics,
                    activeRecall: Math.min(
                      100,
                      p.fluencyMetrics.activeRecall + 5
                    ),
                    listening: Math.min(100, p.fluencyMetrics.listening + 3),
                  },
                  practiceLogs: [
                    {
                      id: `story-${Date.now()}`,
                      timestamp: Date.now(),
                      language: p.targetLanguage,
                      type: "story" as const,
                      summary: `Finished FSRS Review Story: "${title}"`,
                    },
                    ...p.practiceLogs,
                  ].slice(0, 25),
                }));
              }}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setActiveStep(null);
                }}
                className="btn-tactile rounded-2xl lingolo-muted px-5 py-2.5 text-xs font-bold"
              >
                Back to Study Path
              </button>
            </div>
          </div>
        )}

        {activeStep?.kind === "snap" && (
          <div className="space-y-5">
            <SnapAndLearn
              language={targetMeta}
              nativeLanguage={nativeMeta}
              accent={activeAccent}
              voiceGender={activeProfile.voiceGender}
              speechSpeed={activeProfile.speechSpeed}
              learnerMode={activeProfile.mode}
              register={activeProfile.register}
              showBridge={activeProfile.showPhoneticBridge}
              onWordCaptured={(word, meaning) => {
                markPathStepComplete(activeStep.id);
                updateActiveProfile((p) => ({
                  ...p,
                  fluencyMetrics: {
                    ...p.fluencyMetrics,
                    activeRecall: Math.min(
                      100,
                      p.fluencyMetrics.activeRecall + 3
                    ),
                  },
                  practiceLogs: [
                    {
                      id: `snap-${Date.now()}`,
                      timestamp: Date.now(),
                      language: p.targetLanguage,
                      type: "snap" as const,
                      summary: `Snapped "${meaning}" → ${word}`,
                    },
                    ...p.practiceLogs,
                  ].slice(0, 25),
                }));
              }}
            />
          </div>
        )}
      </ModalDialog>

      {/* ===== ANY-TO-ANY LANGUAGE & ACCENT BOTTOM SHEET ===== */}
      <LanguageMatrixModal
        open={langModalOpen}
        onClose={() => setLangModalOpen(false)}
        nativeLanguage={activeProfile.nativeLanguage}
        targetLanguage={activeProfile.targetLanguage}
        selectedAccentId={activeAccent.id}
        voiceGender={activeProfile.voiceGender}
        speechSpeed={activeProfile.speechSpeed}
        onSelectVoiceGender={(g) =>
          updateActiveProfile((p) => ({ ...p, voiceGender: g }))
        }
        onSelectNative={(code: LanguageCode) =>
          updateActiveProfile((p) => ({ ...p, nativeLanguage: code }))
        }
        onSelectTarget={(code: LanguageCode) =>
          updateActiveProfile((p) => ({ ...p, targetLanguage: code }))
        }
        onSelectAccent={(accentId: string) =>
          updateActiveProfile((p) => ({
            ...p,
            accentByLanguage: {
              ...p.accentByLanguage,
              [p.targetLanguage]: accentId,
            },
          }))
        }
      />

      {/* ===== FAMILY PROFILES & PARENT PULSE BOTTOM SHEET ===== */}
      <ParentPulseModal
        open={parentModalOpen}
        onClose={() => setParentModalOpen(false)}
        profiles={profiles}
        activeProfile={activeProfile}
        onSwitchProfile={(id) => commitProfiles(profiles, id)}
        onCreateProfile={(newProfile) =>
          commitProfiles([...profiles, newProfile], newProfile.id)
        }
        onUpdateProfile={updateActiveProfile}
      />
    </div>
  );
}
