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
  Monitor,
  Play,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import {
  ConversationWorld,
  LanguageCode,
  LearnerProfile,
  LessonUnit,
  RegisterMode,
  SpeechSpeed,
  ThemePreference,
  VoiceGender,
} from "@/types/lingolo";
import { LANGUAGE_MAP, getCognateBridgeTip } from "@/data/languages";
import { LESSON_UNITS, getUnitItems } from "@/data/curriculum";
import { BUDDIES, loadProfiles, saveProfiles } from "@/lib/storage";
import { reviewFSRSCard, ReviewGrade } from "@/lib/fsrs";
import { speakPhrase } from "@/lib/speech";
import {
  playTapSound,
  setSoundEffectsEnabled,
} from "@/lib/feedback";
import { ModalDialog } from "./ModalDialog";
import { LessonPlayer } from "./LessonPlayer";
import { ScriptStudio } from "./ScriptStudio";
import { ConversationWorlds } from "./ConversationWorlds";
import { SnapAndLearn } from "./SnapAndLearn";
import { FSRSStoryReview } from "./FSRSStoryReview";
import { LanguageMatrixModal } from "./LanguageMatrixModal";
import { ParentPulseModal } from "./ParentPulseModal";

type NavTab = "learn" | "worlds" | "script" | "stories" | "snap";

export function LingoloApp() {
  const [profiles, setProfiles] = useState<LearnerProfile[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>("learn");
  const [activeUnit, setActiveUnit] = useState<LessonUnit | null>(null);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [parentModalOpen, setParentModalOpen] = useState(false);
  // Default to "system" to natively respect macOS / iOS / Android Dark Mode!
  const [themePref, setThemePref] = useState<ThemePreference>("system");
  const [sfxOn, setSfxOn] = useState(true);
  const [geminiEnabled, setGeminiEnabled] = useState(false);
  const [ttsEngine, setTtsEngine] = useState<string>("browser-ranked");

  useEffect(() => {
    const loaded = loadProfiles();
    setProfiles(loaded.profiles);
    setActiveId(loaded.activeId);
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
    if (activeProfile.mode === "kid") {
      document.documentElement.dataset.theme = "light";
    } else if (themePref === "system") {
      delete document.documentElement.dataset.theme;
    } else {
      document.documentElement.dataset.theme = themePref;
    }
  }, [activeProfile, themePref]);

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

  function cycleTheme() {
    playTapSound();
    setThemePref((prev) =>
      prev === "system" ? "dark" : prev === "dark" ? "light" : "system"
    );
  }

  // Perceived-speed Bento shimmer skeleton during client hydration (zero spinner!)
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
            <div className="lingolo-skeleton h-64 rounded-3xl" />
            <div className="lingolo-skeleton h-48 rounded-3xl" />
          </div>
          <div className="space-y-6 lg:col-span-9">
            <div className="lingolo-skeleton h-48 rounded-3xl" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="lingolo-skeleton h-48 rounded-3xl" />
              <div className="lingolo-skeleton h-48 rounded-3xl" />
            </div>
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

      return {
        ...p,
        completedUnits: { ...p.completedUnits, [unitKey]: true },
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
      return {
        ...p,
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
    updateActiveProfile((p) => ({
      ...p,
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
    }));
  }

  const navItems: Array<{
    id: NavTab;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    { id: "learn", label: "Adventure Path", shortLabel: "Learn", icon: <Compass className="h-5 w-5" /> },
    { id: "worlds", label: "Voice Worlds", shortLabel: "Voice", icon: <Mic className="h-5 w-5" />, badge: "LIVE" },
    { id: "script", label: "Script Studio", shortLabel: "Script", icon: <PenTool className="h-5 w-5" /> },
    { id: "stories", label: "FSRS Stories", shortLabel: "Stories", icon: <Brain className="h-5 w-5" /> },
    { id: "snap", label: "Snap & Learn", shortLabel: "Snap", icon: <Camera className="h-5 w-5" /> },
  ];

  const completedInCurrentLang = LESSON_UNITS.filter(
    (u) => activeProfile.completedUnits[`${targetMeta.code}:${u.id}`]
  ).length;

  return (
    <div className="min-h-dvh pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] lg:pb-8">
      {/* ===== LIQUID GLASS TOP HEADER ===== */}
      <header
        className="lingolo-glass sticky top-0 z-30 border-b"
        style={{ borderColor: "var(--border-soft)" }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          {/* Minimal Brand Mark */}
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveTab("learn");
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <img
              src="/icon.svg"
              alt="Lingolo"
              className="h-9 w-9 rounded-xl"
            />
            <div>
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
            </div>
          </button>

          {/* Center: Clean Language & Accent Switcher */}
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

          {/* Right Controls: Mode, Sound, System Theme, Family Pulse */}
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
              title={sfxOn ? "UI chimes on" : "UI chimes muted"}
              className="btn-tactile lingolo-card hidden rounded-full p-2 sm:inline-flex"
            >
              {sfxOn ? (
                <Volume2 className="h-4 w-4 opacity-70" />
              ) : (
                <VolumeX className="h-4 w-4 opacity-40" />
              )}
            </button>

            {activeProfile.mode === "adult" && (
              <button
                type="button"
                onClick={cycleTheme}
                aria-label={`Theme: ${themePref}`}
                title={`Theme: ${themePref} (click to switch)`}
                className="btn-tactile lingolo-card rounded-full p-2"
              >
                {themePref === "dark" ? (
                  <Moon className="h-4 w-4 opacity-80" />
                ) : themePref === "light" ? (
                  <Sun className="h-4 w-4 opacity-80" />
                ) : (
                  <Monitor className="h-4 w-4 opacity-80" />
                )}
              </button>
            )}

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

      {/* ===== MAIN BENTO SHELL ===== */}
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:py-8">
        {/* Desktop Sidebar */}
        <aside className="hidden space-y-4 lg:col-span-3 lg:block">
          <nav
            aria-label="Main navigation"
            className="lingolo-card space-y-1 rounded-3xl p-2.5"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setActiveTab(item.id);
                  }}
                  className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                    active
                      ? "bg-[var(--brand)] text-white"
                      : "opacity-80 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/5"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        active
                          ? "bg-white/25 text-white"
                          : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact Apple-Fitness-Style Progress Bento Card */}
          <div className="lingolo-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl lingolo-muted text-2xl">
                {buddy.emoji}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">{buddy.name}</div>
                <div className="truncate text-[11px]" style={{ color: "var(--text-subtle)" }}>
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
                <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-subtle)" }}>
                  Day Streak
                </div>
              </div>
              <div className="rounded-2xl lingolo-muted p-3">
                <div className="flex items-center gap-1 text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                  <Heart className="h-4 w-4 fill-current" />∞
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-subtle)" }}>
                  Zero Lockout
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <div className="flex justify-between text-xs font-semibold">
                  <span style={{ color: "var(--text-subtle)" }}>Speaking</span>
                  <span className="font-bold">{activeProfile.fluencyMetrics.speaking}%</span>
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
                  <span style={{ color: "var(--text-subtle)" }}>Script Literacy</span>
                  <span className="font-bold">{activeProfile.fluencyMetrics.scriptLiteracy}%</span>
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
              style={{ borderColor: "var(--border-soft)", color: "var(--text-subtle)" }}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  ttsEngine !== "browser-ranked" ? "bg-emerald-500" : "bg-amber-400"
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
          {/* ===== TAB 1: ADVENTURE PATH (REFINED BENTO GRID) ===== */}
          {activeTab === "learn" && (
            <div className="space-y-6 animate-panel-in">
              {/* Calm, High-Craft Hero Bento Card */}
              <div className="lingolo-card relative overflow-hidden rounded-3xl p-6 sm:p-8">
                {/* Subtle accent top hairline instead of screaming full gradient */}
                <div
                  className="absolute inset-x-0 top-0 h-1"
                  style={{ backgroundColor: targetMeta.accentColor }}
                />

                <div className="flex flex-wrap items-start justify-between gap-6">
                  <div className="space-y-2 max-w-xl">
                    <div className="inline-flex flex-wrap items-center gap-2 text-xs font-semibold" style={{ color: "var(--text-subtle)" }}>
                      <span>
                        {nativeMeta.flag} {nativeMeta.name} → {targetMeta.flag}{" "}
                        {targetMeta.name}
                      </span>
                      <span>·</span>
                      <span>{activeAccent.label}</span>
                      <span>·</span>
                      <span>
                        {completedInCurrentLang}/{LESSON_UNITS.length} units
                      </span>
                    </div>
                    <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                      {targetMeta.greeting}{" "}
                      <span
                        className="text-lg font-semibold sm:text-xl"
                        style={{ color: "var(--text-subtle)" }}
                      >
                        {targetMeta.greetingRomanized}
                      </span>
                    </h1>
                    <p
                      className="text-sm leading-relaxed"
                      style={{ color: "var(--text-subtle)" }}
                    >
                      {cognateTip}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        void speakPhrase({
                          text: targetMeta.greeting,
                          accent: activeAccent,
                          gender: activeProfile.voiceGender,
                          speed: activeProfile.speechSpeed,
                        });
                      }}
                      className="btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold"
                    >
                      <Volume2 className="h-4 w-4" />
                      Hear {activeAccent.city}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setLangModalOpen(true);
                      }}
                      className="btn-tactile rounded-2xl lingolo-muted px-4 py-3 text-sm font-bold"
                    >
                      Switch Accent
                    </button>
                  </div>
                </div>

                {/* Clean Register + Phonetic Bridge Controls Row */}
                <div
                  className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs"
                  style={{ borderColor: "var(--border-soft)" }}
                >
                  <p className="max-w-lg" style={{ color: "var(--text-subtle)" }}>
                    {targetMeta.registerNote}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-full p-0.5 lingolo-muted font-bold">
                      {(["female", "male"] as VoiceGender[]).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => {
                            playTapSound();
                            updateActiveProfile((p) => ({ ...p, voiceGender: g }));
                            void speakPhrase({
                              text: targetMeta.greeting,
                              accent: activeAccent,
                              gender: g,
                              speed: activeProfile.speechSpeed,
                            });
                          }}
                          className={`rounded-full px-3 py-1 transition ${
                            activeProfile.voiceGender === g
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
                            updateActiveProfile((p) => ({
                              ...p,
                              speechSpeed: sp.id,
                            }));
                            void speakPhrase({
                              text: targetMeta.greeting,
                              accent: activeAccent,
                              gender: activeProfile.voiceGender,
                              speed: sp.id,
                            });
                          }}
                          className={`rounded-full px-2.5 py-1 transition ${
                            activeProfile.speechSpeed === sp.id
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
                            updateActiveProfile((p) => ({ ...p, register: reg }));
                          }}
                          className={`rounded-full px-3 py-1 transition ${
                            activeProfile.register === reg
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
                        updateActiveProfile((p) => ({
                          ...p,
                          showPhoneticBridge: !p.showPhoneticBridge,
                        }));
                      }}
                      className="btn-tactile rounded-full lingolo-muted px-3 py-1.5 font-bold"
                    >
                      {activeProfile.showPhoneticBridge
                        ? "Phonetics: On"
                        : "Pure Script"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Adventure Units Bento Grid */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold tracking-tight sm:text-xl">
                    {activeProfile.mode === "kid"
                      ? `${activeProfile.name}'s ${targetMeta.name} Adventure`
                      : `${targetMeta.name} Immersion Units`}
                  </h2>
                  <span className="text-xs font-semibold" style={{ color: "var(--text-subtle)" }}>
                    Tap any chip to hear native pronunciation
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {LESSON_UNITS.map((unit) => {
                    const unitItems = getUnitItems(targetMeta.code, unit.id);
                    const done = Boolean(
                      activeProfile.completedUnits[`${targetMeta.code}:${unit.id}`]
                    );
                    return (
                      <div
                        key={unit.id}
                        className="lingolo-card flex flex-col justify-between rounded-3xl p-6 transition hover:border-slate-300 dark:hover:border-slate-600"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3.5">
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl lingolo-muted text-2xl">
                                {unit.passportStampEmoji}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className="text-[11px] font-bold uppercase tracking-wider"
                                    style={{ color: "var(--brand)" }}
                                  >
                                    Unit {unit.number}
                                  </span>
                                  {done && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                      <CheckCircle2 className="h-3 w-3" /> Complete
                                    </span>
                                  )}
                                </div>
                                <h3 className="font-display text-lg font-bold tracking-tight">
                                  {activeProfile.mode === "kid"
                                    ? unit.kidTitle
                                    : unit.title}
                                </h3>
                              </div>
                            </div>
                          </div>

                          <p
                            className="mt-3 text-xs leading-relaxed"
                            style={{ color: "var(--text-subtle)" }}
                          >
                            {unit.subtitle}
                          </p>

                          {/* Crisp Tap-to-Hear Vocabulary Chips */}
                          <div className="mt-4 flex flex-wrap gap-1.5">
                            {unitItems.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  playTapSound();
                                  void speakPhrase({
                                    text: item[activeProfile.register].text,
                                    accent: activeAccent,
                                    gender: activeProfile.voiceGender,
                                    speed: activeProfile.speechSpeed,
                                  });
                                }}
                                className="btn-tactile inline-flex items-center gap-1 rounded-full lingolo-muted px-3 py-1 text-xs font-semibold hover:text-[var(--brand)]"
                                title={`Hear "${item.englishMeaning}" in ${activeAccent.label}`}
                              >
                                <Volume2 className="h-3 w-3 opacity-55" />
                                {item[activeProfile.register].text}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div
                          className="mt-6 flex items-center justify-between gap-3 border-t pt-4"
                          style={{ borderColor: "var(--border-soft)" }}
                        >
                          <span
                            className="text-[11px] font-semibold"
                            style={{ color: "var(--text-subtle)" }}
                          >
                            Scene · Ear · Speak · Build
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound();
                              setActiveUnit(unit);
                            }}
                            className={
                              done
                                ? "btn-tactile inline-flex items-center gap-1.5 rounded-2xl lingolo-muted px-4 py-2 text-xs font-bold"
                                : "btn-primary inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold"
                            }
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            {done ? "Replay" : "Start"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Restrained Bento Quick-Access Cards (Monochrome surface + Crisp Accent Icon) */}
              <div className="grid gap-4 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setActiveTab("worlds");
                  }}
                  className="btn-tactile lingolo-card group flex flex-col justify-between rounded-3xl p-5 text-left"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                        <Mic className="h-5 w-5" />
                      </span>
                      <ChevronRight className="h-4 w-4 opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </div>
                    <div className="font-display mt-3.5 font-bold">Voice Worlds</div>
                    <p
                      className="mt-1 text-xs leading-relaxed"
                      style={{ color: "var(--text-subtle)" }}
                    >
                      Live roleplay with local characters in {activeAccent.city}.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setActiveTab("script");
                  }}
                  className="btn-tactile lingolo-card group flex flex-col justify-between rounded-3xl p-5 text-left"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
                        <PenTool className="h-5 w-5" />
                      </span>
                      <ChevronRight className="h-4 w-4 opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </div>
                    <div className="font-display mt-3.5 font-bold">
                      {targetMeta.scriptName} Lab
                    </div>
                    <p
                      className="mt-1 text-xs leading-relaxed"
                      style={{ color: "var(--text-subtle)" }}
                    >
                      {targetMeta.scriptFamily === "hanzi"
                        ? "4-tone curves, visual radical stories & stroke tracing."
                        : targetMeta.scriptFamily === "latin"
                        ? "Mouth-position phoneme coaching & accent lab."
                        : "Snap consonants + matras like Lego & trace glyphs."}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setActiveTab("snap");
                  }}
                  className="btn-tactile lingolo-card group flex flex-col justify-between rounded-3xl p-5 text-left"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-2xl"
                        style={{
                          backgroundColor: "var(--brand-soft)",
                          color: "var(--brand)",
                        }}
                      >
                        <Camera className="h-5 w-5" />
                      </span>
                      <ChevronRight className="h-4 w-4 opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </div>
                    <div className="font-display mt-3.5 font-bold">Snap & Learn</div>
                    <p
                      className="mt-1 text-xs leading-relaxed"
                      style={{ color: "var(--text-subtle)" }}
                    >
                      Photograph objects around home to learn them in{" "}
                      {targetMeta.name}.
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* ===== TAB 2: VOICE WORLDS ===== */}
          {activeTab === "worlds" && (
            <ConversationWorlds
              language={targetMeta}
              nativeLanguage={nativeMeta}
              accent={activeAccent}
              voiceGender={activeProfile.voiceGender}
              speechSpeed={activeProfile.speechSpeed}
              learnerMode={activeProfile.mode}
              register={activeProfile.register}
              showBridge={activeProfile.showPhoneticBridge}
              geminiEnabled={geminiEnabled}
              onMissionComplete={handleWorldComplete}
            />
          )}

          {/* ===== TAB 3: SCRIPT STUDIO ===== */}
          {activeTab === "script" && (
            <ScriptStudio
              language={targetMeta}
              accent={activeAccent}
              voiceGender={activeProfile.voiceGender}
              speechSpeed={activeProfile.speechSpeed}
              tracedGlyphs={activeProfile.tracedGlyphs}
              onGlyphTraced={handleGlyphTraced}
            />
          )}

          {/* ===== TAB 4: FSRS CONTEXTUAL STORIES ===== */}
          {activeTab === "stories" && (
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
                    activeRecall: Math.min(100, p.fluencyMetrics.activeRecall + 5),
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

          {/* ===== TAB 5: SNAP & LEARN ===== */}
          {activeTab === "snap" && (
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
                    activeRecall: Math.min(100, p.fluencyMetrics.activeRecall + 3),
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
        </main>
      </div>

      {/* ===== THUMB-FIRST LIQUID GLASS MOBILE BOTTOM BAR (SAFE-AREA AWARE) ===== */}
      <nav
        aria-label="Mobile navigation"
        className="lingolo-glass fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] lg:hidden"
        style={{ borderColor: "var(--border-soft)" }}
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playTapSound();
                setActiveTab(item.id);
              }}
              className={`flex min-w-14 flex-col items-center rounded-2xl px-2.5 py-1.5 text-[10px] font-bold transition ${
                active
                  ? "text-[var(--brand)]"
                  : "opacity-60 hover:opacity-100"
              }`}
            >
              <span
                className={`rounded-full px-3 py-1 transition ${
                  active ? "bg-[var(--brand-soft)]" : ""
                }`}
              >
                {item.icon}
              </span>
              <span className="mt-0.5">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* ===== ACTIVE LESSON MODAL / SHEET ===== */}
      <ModalDialog
        open={Boolean(activeUnit)}
        onClose={() => setActiveUnit(null)}
        title={
          activeUnit
            ? `Unit ${activeUnit.number}: ${
                activeProfile.mode === "kid"
                  ? activeUnit.kidTitle
                  : activeUnit.title
              }`
            : ""
        }
        subtitle={activeUnit?.subtitle}
        maxWidthClass="max-w-3xl"
      >
        {activeUnit && (
          <LessonPlayer
            unit={activeUnit}
            items={getUnitItems(targetMeta.code, activeUnit.id)}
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
            onClose={() => setActiveUnit(null)}
          />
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
