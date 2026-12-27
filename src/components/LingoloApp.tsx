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
  Flame,
  Award,
  Heart,
  Users,
  Sun,
  Moon,
  Sparkles,
  Play,
  CheckCircle2,
} from "lucide-react";
import {
  ConversationWorld,
  LanguageCode,
  LearnerProfile,
  LessonUnit,
  RegisterMode,
  ThemePreference,
} from "@/types/lingolo";
import { LANGUAGE_MAP, getCognateBridgeTip } from "@/data/languages";
import { LESSON_UNITS, getUnitItems } from "@/data/curriculum";
import { BUDDIES, loadProfiles, saveProfiles } from "@/lib/storage";
import { reviewFSRSCard, ReviewGrade } from "@/lib/fsrs";
import { speakPhrase } from "@/lib/speech";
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
  const [themePref, setThemePref] = useState<ThemePreference>("light");
  const [geminiEnabled, setGeminiEnabled] = useState(false);

  useEffect(() => {
    const loaded = loadProfiles();
    setProfiles(loaded.profiles);
    setActiveId(loaded.activeId);
    setHydrated(true);

    fetch("/api/health")
      .then((r) => r.json())
      .then((d: { geminiEnabled?: boolean }) => {
        setGeminiEnabled(Boolean(d.geminiEnabled));
      })
      .catch(() => {});
  }, []);

  const activeProfile =
    profiles.find((p) => p.id === activeId) ?? profiles[0] ?? null;

  useEffect(() => {
    if (!activeProfile) return;
    document.documentElement.dataset.learnerMode = activeProfile.mode;
    document.documentElement.dataset.theme =
      activeProfile.mode === "kid" ? "light" : themePref;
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

  if (!hydrated || !activeProfile) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="text-center">
          <div className="text-5xl animate-float-slow">🦊</div>
          <div className="mt-3 text-lg font-black">Opening Lingolo...</div>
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

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode; badge?: string }> = [
    { id: "learn", label: "Adventure Path", icon: <Compass className="h-5 w-5" /> },
    { id: "worlds", label: "Voice Worlds", icon: <Mic className="h-5 w-5" />, badge: "LIVE" },
    { id: "script", label: "Script Studio", icon: <PenTool className="h-5 w-5" /> },
    { id: "stories", label: "FSRS Stories", icon: <Brain className="h-5 w-5" /> },
    { id: "snap", label: "Snap & Learn", icon: <Camera className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-dvh pb-20 lg:pb-0">
      {/* ===== TOP STICKY HEADER ===== */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor:
            "color-mix(in srgb, var(--surface-bg) 88%, transparent)",
          borderColor: "var(--border-soft)",
        }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          {/* Brand Logo */}
          <div className="flex items-center gap-2.5">
            <img
              src="/icon.svg"
              alt="Lingolo logo"
              className="h-9 w-9 rounded-xl shadow-sm"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-black tracking-tight text-orange-600">
                  lingolo
                </span>
                <span className="hidden rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-black uppercase text-teal-800 sm:inline-block">
                  13 Languages
                </span>
              </div>
              <div className="hidden text-[11px] font-semibold opacity-65 sm:block">
                {activeProfile.mode === "kid"
                  ? "Kid Explorer Mode"
                  : "Adult Mastery Mode"}
              </div>
            </div>
          </div>

          {/* Center: Any-to-Any Language & Accent Pill */}
          <button
            type="button"
            onClick={() => setLangModalOpen(true)}
            className="btn-tactile inline-flex items-center gap-2 rounded-2xl border-2 border-orange-300 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-900 dark:border-orange-500/60 dark:bg-slate-800 dark:text-white sm:text-sm"
          >
            <Globe2 className="h-4 w-4 text-orange-500" />
            <span>
              {targetMeta.flag} {targetMeta.name}
            </span>
            <span className="hidden rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-extrabold text-orange-700 md:inline-block">
              {activeAccent.city}
            </span>
          </button>

          {/* Right: Mode, Theme & Parent Pulse */}
          <div className="flex items-center gap-2">
            {/* Quick Kid / Adult Mode Toggle */}
            <button
              type="button"
              onClick={() =>
                updateActiveProfile((p) => ({
                  ...p,
                  mode: p.mode === "kid" ? "adult" : "kid",
                }))
              }
              title="Toggle Kid Explorer / Adult Mastery view"
              className="hidden rounded-2xl border px-3 py-2 text-xs font-extrabold transition hover:border-orange-400 lingolo-card md:inline-flex md:items-center md:gap-1.5"
            >
              <span>{buddy.emoji}</span>
              <span>{activeProfile.mode === "kid" ? "Kid Mode" : "Adult Mode"}</span>
            </button>

            {activeProfile.mode === "adult" && (
              <button
                type="button"
                onClick={() =>
                  setThemePref((t) => (t === "dark" ? "light" : "dark"))
                }
                aria-label="Toggle light or dark theme"
                className="rounded-xl border p-2 lingolo-card"
              >
                {themePref === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-slate-600" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setParentModalOpen(true)}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl bg-slate-900 px-3.5 py-2 text-xs font-extrabold text-white dark:bg-orange-500"
            >
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">{activeProfile.name}</span>
              <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">
                {activeProfile.passportStamps.length} 🛂
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* ===== MAIN SHELL ===== */}
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <aside className="hidden space-y-4 lg:col-span-3 lg:block">
          <nav aria-label="Main navigation" className="lingolo-card space-y-1.5 rounded-3xl p-3">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-sm font-extrabold transition ${
                    active
                      ? "bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-md"
                      : "hover:bg-orange-500/10"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                        active
                          ? "bg-white/25 text-white"
                          : "bg-teal-100 text-teal-800"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Travel Buddy + Fluency Pulse Mini Card */}
          <div className="lingolo-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-3xl animate-float-slow">
                {buddy.emoji}
              </div>
              <div>
                <div className="text-sm font-black">{buddy.name}</div>
                <div className="text-[11px] opacity-70">{buddy.tagline}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-2xl lingolo-muted p-2.5">
                <div className="flex items-center justify-center gap-1 text-base font-black text-orange-600">
                  <Flame className="h-4 w-4 fill-orange-500" />
                  {activeProfile.streakDays}
                </div>
                <div className="text-[10px] font-bold uppercase opacity-65">
                  Day Streak
                </div>
              </div>
              <div className="rounded-2xl lingolo-muted p-2.5">
                <div className="flex items-center justify-center gap-1 text-base font-black text-emerald-600">
                  <Heart className="h-4 w-4 fill-emerald-500" />∞
                </div>
                <div className="text-[10px] font-bold uppercase opacity-65">
                  No Lockouts
                </div>
              </div>
            </div>

            {/* Fluency Meter Summary */}
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-[11px] font-extrabold">
                <span>Speaking Fluency</span>
                <span>{activeProfile.fluencyMetrics.speaking}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full lingolo-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-orange-500 to-teal-400"
                  style={{ width: `${activeProfile.fluencyMetrics.speaking}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-extrabold">
                <span>Script Literacy</span>
                <span>{activeProfile.fluencyMetrics.scriptLiteracy}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full lingolo-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-violet-500"
                  style={{
                    width: `${activeProfile.fluencyMetrics.scriptLiteracy}%`,
                  }}
                />
              </div>
            </div>

            {/* AI Engine Status */}
            <div className="rounded-2xl bg-slate-900/5 px-3 py-2 text-[11px] font-bold dark:bg-white/5">
              {geminiEnabled ? (
                <span className="text-emerald-600 dark:text-emerald-400">
                  ● Gemini AI Live (TTS + Voice + Vision)
                </span>
              ) : (
                <span className="opacity-75">
                  ● Instant Voice Mode (Add GEMINI_API_KEY in .env.local for Live WebRTC)
                </span>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content Workspace */}
        <main className="lg:col-span-9 space-y-6">
          {/* ===== TAB 1: ADVENTURE PATH ===== */}
          {activeTab === "learn" && (
            <div className="space-y-6">
              {/* Language Hero Banner */}
              <div
                className={`relative overflow-hidden rounded-3xl bg-gradient-to-r ${targetMeta.heroGradient} p-6 text-white shadow-lg`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold backdrop-blur-sm">
                      <span>
                        {nativeMeta.flag} {nativeMeta.name} → {targetMeta.flag}{" "}
                        {targetMeta.name}
                      </span>
                      <span>•</span>
                      <span>{activeAccent.label}</span>
                    </div>
                    <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                      {targetMeta.greeting}{" "}
                      <span className="text-lg font-bold text-white/85">
                        ({targetMeta.greetingRomanized})
                      </span>
                    </h1>
                    <p className="max-w-xl text-sm font-medium text-white/95">
                      {cognateTip}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        speakPhrase({
                          text: targetMeta.greeting,
                          accent: activeAccent,
                        })
                      }
                      className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-black text-slate-900"
                    >
                      <Volume2 className="h-4 w-4 text-orange-600" />
                      Hear Greeting
                    </button>
                    <button
                      type="button"
                      onClick={() => setLangModalOpen(true)}
                      className="btn-tactile rounded-2xl bg-black/20 px-4 py-3 text-sm font-extrabold text-white backdrop-blur-sm hover:bg-black/30"
                    >
                      Switch Language / Accent
                    </button>
                  </div>
                </div>

                {/* Everyday vs Formal Quick Bar */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-black/15 px-4 py-2.5 text-xs backdrop-blur-sm">
                  <span className="font-semibold text-white/95">
                    💡 {targetMeta.registerNote}
                  </span>
                  <div className="inline-flex rounded-full bg-black/20 p-0.5 font-extrabold">
                    {(["everyday", "formal"] as RegisterMode[]).map((reg) => (
                      <button
                        key={reg}
                        type="button"
                        onClick={() =>
                          updateActiveProfile((p) => ({ ...p, register: reg }))
                        }
                        className={`rounded-full px-3 py-1 transition ${
                          activeProfile.register === reg
                            ? "bg-white text-slate-900"
                            : "text-white/85 hover:text-white"
                        }`}
                      >
                        {reg === "everyday" ? "Everyday Spoken" : "Polite Formal"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Winding Immersion Adventure Path */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-black sm:text-xl">
                    {activeProfile.mode === "kid"
                      ? `🗺️ ${activeProfile.name}'s ${targetMeta.name} Adventure Map`
                      : `🎯 ${targetMeta.name} Immersion Units`}
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      updateActiveProfile((p) => ({
                        ...p,
                        showPhoneticBridge: !p.showPhoneticBridge,
                      }))
                    }
                    className="rounded-full border px-3 py-1 text-xs font-extrabold lingolo-card"
                  >
                    {activeProfile.showPhoneticBridge
                      ? "🔤 Phonetic Bridge: ON"
                      : "✨ Pure Script Mode"}
                  </button>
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
                        className={`lingolo-card group relative flex flex-col justify-between overflow-hidden rounded-3xl p-5 transition hover:border-orange-400 ${
                          done ? "ring-2 ring-emerald-400/60" : ""
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-100 to-amber-100 text-3xl shadow-sm">
                                {unit.passportStampEmoji}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-black uppercase tracking-wider text-orange-600">
                                    Unit {unit.number}
                                  </span>
                                  {done && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                                      <CheckCircle2 className="h-3 w-3" /> Stamped!
                                    </span>
                                  )}
                                </div>
                                <h3 className="text-lg font-black">
                                  {activeProfile.mode === "kid"
                                    ? unit.kidTitle
                                    : unit.title}
                                </h3>
                              </div>
                            </div>
                          </div>

                          <p className="mt-2.5 text-xs font-medium opacity-75">
                            {unit.subtitle}
                          </p>

                          {/* Tap-to-preview chips (speaks in regional accent!) */}
                          <div className="mt-3.5 flex flex-wrap gap-1.5">
                            {unitItems.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() =>
                                  speakPhrase({
                                    text: item[activeProfile.register].text,
                                    accent: activeAccent,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-full lingolo-muted px-2.5 py-1 text-xs font-bold transition hover:bg-orange-100 hover:text-orange-800"
                                title={`Hear "${item.englishMeaning}" in ${activeAccent.label}`}
                              >
                                <Volume2 className="h-3 w-3 text-orange-500" />
                                {item[activeProfile.register].text}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-3">
                          <span className="text-[11px] font-bold opacity-60">
                            Scene • Ear • Speak • Build
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveUnit(unit)}
                            className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 px-5 py-2.5 text-xs font-black text-white"
                          >
                            <Play className="h-3.5 w-3.5 fill-white" />
                            {done ? "Replay Quest" : "Start Immersion"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Launch Cards to What Duolingo Doesn't Have */}
              <div className="grid gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setActiveTab("worlds")}
                  className="btn-tactile rounded-3xl bg-gradient-to-br from-teal-500 to-emerald-600 p-4 text-left text-white"
                >
                  <div className="text-2xl">🎙️</div>
                  <div className="mt-1.5 font-black">Live Voice Worlds</div>
                  <p className="mt-0.5 text-xs text-white/90">
                    Talk naturally with local characters in {activeAccent.city} — never freeze!
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("script")}
                  className="btn-tactile rounded-3xl bg-gradient-to-br from-violet-600 to-indigo-600 p-4 text-left text-white"
                >
                  <div className="text-2xl">🧩</div>
                  <div className="mt-1.5 font-black">{targetMeta.scriptName} Lab</div>
                  <p className="mt-0.5 text-xs text-white/90">
                    {targetMeta.scriptFamily === "hanzi"
                      ? "4-tone curves, visual radical stories & stroke tracing!"
                      : targetMeta.scriptFamily === "latin"
                      ? "Mouth-position phoneme coaching & accent lab!"
                      : "Snap consonants + matras like Lego & trace glyphs!"}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("snap")}
                  className="btn-tactile rounded-3xl bg-gradient-to-br from-amber-500 to-orange-600 p-4 text-left text-white"
                >
                  <div className="text-2xl">📸</div>
                  <div className="mt-1.5 font-black">Snap & Learn Camera</div>
                  <p className="mt-0.5 text-xs text-white/90">
                    Point at anything in your home to learn it in {targetMeta.name}!
                  </p>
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

      {/* ===== MOBILE / IPAD BOTTOM NAVIGATION ===== */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t px-2 py-2 backdrop-blur-md lg:hidden"
        style={{
          backgroundColor:
            "color-mix(in srgb, var(--surface-card) 94%, transparent)",
          borderColor: "var(--border-soft)",
        }}
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center rounded-2xl px-2.5 py-1.5 text-[10px] font-extrabold transition ${
                active ? "bg-orange-500 text-white" : "opacity-70"
              }`}
            >
              {item.icon}
              <span className="mt-0.5">{item.label.split(" ")[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* ===== ACTIVE LESSON MODAL ===== */}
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

      {/* ===== ANY-TO-ANY LANGUAGE & ACCENT MODAL ===== */}
      <LanguageMatrixModal
        open={langModalOpen}
        onClose={() => setLangModalOpen(false)}
        nativeLanguage={activeProfile.nativeLanguage}
        targetLanguage={activeProfile.targetLanguage}
        selectedAccentId={activeAccent.id}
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

      {/* ===== FAMILY PROFILES & PARENT PULSE MODAL ===== */}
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
