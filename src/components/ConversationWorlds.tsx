"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Volume2,
  Sparkles,
  Award,
  Check,
  CheckCircle2,
  Keyboard,
  MessageCircle,
  ArrowRight,
  ChevronRight,
} from "lucide-react";
import {
  AccentOption,
  ConversationWorld,
  LanguageMeta,
  LearnerMode,
  RegisterMode,
  SpeechSpeed,
  VoiceGender,
} from "@/types/lingolo";
import { CONVERSATION_WORLDS } from "@/data/curriculum/worlds";
import {
  isSpeechRecognitionSupported,
  speakPhrase,
  startListening,
  SpeechListenHandle,
} from "@/lib/speech";
import { playCorrectChime, playStampFanfare, playTapSound } from "@/lib/feedback";
import { GeminiLiveWebRTCClient } from "@/lib/liveWebRtc";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  romanization?: string;
  translation?: string;
  coachTip?: string;
}

interface ConversationWorldsProps {
  language: LanguageMeta;
  nativeLanguage: LanguageMeta;
  accent: AccentOption;
  voiceGender: VoiceGender;
  speechSpeed: SpeechSpeed;
  onChangeSpeechSpeed?: (speed: SpeechSpeed) => void;
  learnerMode: LearnerMode;
  register: RegisterMode;
  showBridge: boolean;
  geminiEnabled: boolean;
  initialWorldIndex?: number;
  /** Hide the 2-world switcher when launched inside a focused Study Path step */
  lockedWorld?: boolean;
  onMissionComplete: (world: ConversationWorld, spokenPhrase: string) => void;
  /** Optional Study Path callbacks for clean post-mission continuation or subtle skip */
  onStepComplete?: () => void;
  onSkipStep?: () => void;
}

function capitalize(text: string): string {
  const t = text.trim();
  if (!t) return t;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function buildMissionSteps(world: ConversationWorld): string[] {
  // Prefer parsing crisp action steps from missionGoal (e.g. "Greet Mateo, order ..., and ask ...")
  const cleanGoal = world.missionGoal.replace(/[.!?]+$/, "").trim();
  const rawParts = cleanGoal
    .split(/,\s+and\s+|,\s+/i)
    .map((p) => p.replace(/^and\s+/i, "").trim())
    .filter((p) => p.length >= 4 && p.split(/\s+/).length >= 2);

  if (rawParts.length >= 3) {
    return rawParts.slice(0, 3).map((p) => capitalize(p));
  }

  return [
    `Greet ${world.characterName}`,
    "Keep the chat going",
    "Wrap up & earn stamp",
  ];
}

export function ConversationWorlds({
  language,
  nativeLanguage,
  accent,
  voiceGender,
  speechSpeed,
  onChangeSpeechSpeed,
  learnerMode,
  register,
  showBridge,
  geminiEnabled,
  initialWorldIndex = 0,
  lockedWorld = false,
  onMissionComplete,
  onStepComplete,
  onSkipStep,
}: ConversationWorldsProps) {
  const worlds = CONVERSATION_WORLDS[language.code];
  const [activeWorldIdx, setActiveWorldIdx] = useState(initialWorldIndex);
  const world = worlds[activeWorldIdx] ?? worlds[0];
  const missionSteps = useMemo(() => buildMissionSteps(world), [world]);

  const [interactionMode, setInteractionMode] = useState<"guided" | "live">(
    "guided"
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hints, setHints] = useState(world.starterHints);
  const [showTypingBox, setShowTypingBox] = useState(false);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [userTurnCount, setUserTurnCount] = useState(0);
  const [stampClaimed, setStampClaimed] = useState(false);

  const [isListeningMic, setIsListeningMic] = useState(false);
  const [micHint, setMicHint] = useState("");
  const micRef = useRef<SpeechListenHandle | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const liveClientRef = useRef<GeminiLiveWebRTCClient | null>(null);
  const [liveStatus, setLiveStatus] = useState<
    "idle" | "connecting" | "connected" | "error"
  >("idle");
  const [liveBanner, setLiveBanner] = useState<string>("");
  const [liveSeconds, setLiveSeconds] = useState(0);
  const [liveCaptions, setLiveCaptions] = useState<
    Array<{ id: string; source: "user" | "model"; text: string }>
  >([]);
  const [livePromptIdx, setLivePromptIdx] = useState(0);
  const [voicePace, setVoicePace] = useState<SpeechSpeed>(speechSpeed);
  const MAX_LIVE_SECONDS = 180; // 3-minute credit-protection auto-hangup

  useEffect(() => {
    setVoicePace(speechSpeed);
  }, [speechSpeed]);

  function claimMissionStamp(spokenPhrase: string) {
    if (stampClaimed) return;
    setStampClaimed(true);
    playStampFanfare();
    onMissionComplete(world, spokenPhrase);
  }

  function handlePaceChange(nextSpeed: SpeechSpeed) {
    playTapSound();
    setVoicePace(nextSpeed);
    onChangeSpeechSpeed?.(nextSpeed);

    if (liveStatus === "connected" && liveClientRef.current) {
      const cue =
        nextSpeed === "slow"
          ? "[Coaching cue: Please speak MUCH MORE SLOWLY from now on — very slowly, word by word, with brief pauses between phrases so a beginner can understand every word.]"
          : nextSpeed === "learner"
          ? "[Coaching cue: Please speak slowly and clearly at a relaxed learner pace with short pauses between phrases.]"
          : "[Coaching cue: You can speak at a warm, natural conversational native speed now.]";
      liveClientRef.current.sendImmediateText(cue);
      setLiveBanner(
        nextSpeed === "slow"
          ? "Switched to Slow pace — tutor will speak very slowly word by word."
          : nextSpeed === "learner"
          ? "Switched to Clear learner pace."
          : "Switched to Natural native pace."
      );
    }
  }

  useEffect(() => {
    if (liveStatus !== "connected") {
      setLiveSeconds(0);
      return;
    }
    const interval = setInterval(() => {
      setLiveSeconds((prev) => {
        if (prev + 1 >= MAX_LIVE_SECONDS) {
          liveClientRef.current?.disconnect();
          liveClientRef.current = null;
          setLiveStatus("idle");
          setLiveBanner(
            "Live call paused automatically at 3:00 to protect your credits. Tap Start Live Call anytime to continue!"
          );
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [liveStatus]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTo({
        top: chatScrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, isSending, stampClaimed]);

  useEffect(() => {
    setActiveWorldIdx(initialWorldIndex);
  }, [language.code, initialWorldIndex]);

  useEffect(() => {
    liveClientRef.current?.disconnect();
    liveClientRef.current = null;
    setLiveStatus("idle");
    setLiveBanner("");
    setLiveCaptions([]);
    setLivePromptIdx(0);
    setStampClaimed(false);
    setUserTurnCount(0);
    setShowTypingBox(false);
    setMicHint("");
    setHints(world.starterHints);
    setMessages([
      {
        id: `open-${world.id}`,
        role: "assistant",
        text: world.openingLine,
        romanization: world.openingRomanized,
        translation: world.openingMeaning,
      },
    ]);
  }, [world]);

  useEffect(() => {
    return () => {
      liveClientRef.current?.disconnect();
      micRef.current?.stop();
    };
  }, []);

  async function sendTurn(textToSend: string) {
    const trimmed = textToSend.trim();
    if (!trimmed || isSending) return;

    playTapSound();
    setMicHint("");
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    const nextTurns = userTurnCount + 1;
    setMessages(nextHistory);
    setUserTurnCount(nextTurns);
    setDraft("");
    setIsSending(true);

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "conversation_turn",
          targetLanguage: language.code,
          nativeLanguage: nativeLanguage.code,
          learnerMode,
          register,
          accentLabel: accent.label,
          worldTitle: world.title,
          characterName: world.characterName,
          characterRole: world.characterRole,
          missionGoal: world.missionGoal,
          history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          userMessage: trimmed,
        }),
      });
      const data = (await res.json()) as {
        reply: string;
        romanization: string;
        translation: string;
        coachTip: string;
        missionProgress: number;
        nextHints?: Array<{ text: string; romanization: string; meaning: string }>;
      };

      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: data.reply,
        romanization: data.romanization,
        translation: data.translation,
        coachTip: data.coachTip,
      };
      setMessages((prev) => [...prev, aiMsg]);
      if (data.nextHints && data.nextHints.length > 0) {
        setHints(data.nextHints);
      }

      void speakPhrase({
        text: data.reply,
        accent,
        gender: voiceGender,
        speed: voicePace,
      });

      if (nextTurns >= 3 || (data.missionProgress && data.missionProgress >= 95)) {
        claimMissionStamp(trimmed);
      } else {
        playCorrectChime();
      }
    } finally {
      setIsSending(false);
    }
  }

  function handleMicToggle() {
    playTapSound();
    if (isListeningMic) {
      micRef.current?.stop();
      setIsListeningMic(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      setMicHint(
        "Voice mic isn't supported in this browser — tap any reply card below or use Type!"
      );
      return;
    }
    setMicHint("");
    setIsListeningMic(true);
    let latest = "";
    micRef.current = startListening({
      bcp47: accent.bcp47,
      onTranscript: (text) => {
        latest = text;
        setDraft(text);
      },
      onEnd: () => {
        setIsListeningMic(false);
        if (latest.trim()) {
          void sendTurn(latest.trim());
        } else {
          setMicHint("Didn't catch that — try speaking a little closer, or tap a reply card below.");
        }
      },
      onError: () => {
        setIsListeningMic(false);
        setMicHint("Couldn't hear your mic — tap any reply card below to keep going!");
      },
    });
  }

  async function toggleGeminiLiveCall() {
    playTapSound();
    if (liveStatus === "connected" || liveStatus === "connecting") {
      const practicedEnough =
        liveSeconds >= 8 || liveCaptions.some((c) => c.source === "user");
      liveClientRef.current?.disconnect();
      liveClientRef.current = null;
      setLiveStatus("idle");
      setLiveBanner("");
      if (practicedEnough) {
        setUserTurnCount((c) => Math.max(c, 3));
        claimMissionStamp(`Live voice call with ${world.characterName}`);
      }
      return;
    }

    setLiveStatus("connecting");
    setLiveBanner(`Calling ${world.characterName}...`);
    try {
      const res = await fetch("/api/live/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetLanguage: language.code,
          nativeLanguage: nativeLanguage.code,
          accentId: accent.id,
          voiceGender,
          speechSpeed: voicePace,
          learnerMode,
          register,
          characterName: world.characterName,
          characterRole: world.characterRole,
          setting: world.setting,
          missionGoal: world.missionGoal,
        }),
      });
      const data = (await res.json()) as {
        fallback?: boolean;
        reason?: string;
        interactionId?: string;
        authToken?: string;
        webrtcEndpoint?: string;
      };
      if (
        data.fallback ||
        !data.interactionId ||
        !data.authToken ||
        !data.webrtcEndpoint
      ) {
        setLiveStatus("error");
        setLiveBanner(
          data.reason ||
            "Live Phone Call needs Gemini API credits. Switch to Guided Practice anytime — it's free and works right now!"
        );
        return;
      }

      const client = new GeminiLiveWebRTCClient();
      liveClientRef.current = client;
      await client.connect(
        {
          interactionId: data.interactionId,
          authToken: data.authToken,
          webrtcEndpoint: data.webrtcEndpoint,
        },
        {
          onStatus: (status, detail) => {
            if (status === "ended") setLiveStatus("idle");
            else setLiveStatus(status);
            if (detail) setLiveBanner(detail);
          },
          onTranscript: (source, text) => {
            setLiveCaptions((prev) => [
              ...prev.slice(-8),
              { id: `cap-${Date.now()}-${Math.random()}`, source, text },
            ]);
            if (source === "user") {
              setUserTurnCount((c) => Math.min(3, c + 1));
            }
          },
        }
      );
    } catch (err) {
      setLiveStatus("error");
      setLiveBanner(
        err instanceof Error ? err.message : "Could not start live call"
      );
    }
  }

  function switchInteractionMode(nextMode: "guided" | "live") {
    playTapSound();
    if (nextMode === "guided" && liveStatus !== "idle") {
      liveClientRef.current?.disconnect();
      liveClientRef.current = null;
      setLiveStatus("idle");
      setLiveBanner("");
    }
    setInteractionMode(nextMode);
  }

  const completedChecklistCount = stampClaimed
    ? 3
    : Math.min(3, userTurnCount);
  const currentStepNumber = Math.min(3, completedChecklistCount + 1);
  const activeTeleprompter =
    world.starterHints[livePromptIdx % world.starterHints.length] ??
    world.starterHints[0];

  return (
    <div className="space-y-4 animate-panel-in">
      {/* World Selector: ONLY shown in Free Practice Lab (hidden in focused Study Path step) */}
      {!lockedWorld && (
        <div className="grid gap-3 sm:grid-cols-2">
          {worlds.map((w, idx) => {
            const active = idx === activeWorldIdx;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setActiveWorldIdx(idx);
                }}
                className={`btn-tactile flex items-start gap-3.5 rounded-3xl p-4 text-left transition ${
                  active
                    ? "lingolo-card ring-2 ring-[var(--brand)]"
                    : "lingolo-card opacity-75 hover:opacity-100"
                }`}
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl lingolo-muted text-2xl">
                  {w.characterEmoji}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span
                      className="uppercase tracking-wider"
                      style={{ color: "var(--semantic-info)" }}
                    >
                      {w.difficulty} · {w.characterName}
                    </span>
                    {active && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: "var(--brand-soft)",
                          color: "var(--brand-ink)",
                        }}
                      >
                        Selected
                      </span>
                    )}
                  </div>
                  <div className="font-display mt-0.5 font-bold tracking-tight">
                    {learnerMode === "kid" ? w.kidTitle : w.title}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Single-Focus Roleplay Card */}
      <div className="lingolo-card overflow-hidden rounded-3xl">
        {/* Top Bar: Character + Clean Mode Switch + Pace Control */}
        <div
          className="border-b p-4 sm:p-5"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl lingolo-muted text-2xl">
                {world.characterEmoji}
              </div>
              <div>
                <h3 className="font-display text-base font-bold tracking-tight sm:text-lg">
                  {world.characterName} · {world.characterRole}
                </h3>
                <p className="text-xs" style={{ color: "var(--text-subtle)" }}>
                  {accent.label}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Clear 2-Mode Switch: Guided Practice vs. Live Call */}
              <div
                className="inline-flex rounded-2xl p-1 lingolo-muted text-xs font-bold"
                role="tablist"
                aria-label="Conversation mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={interactionMode === "guided"}
                  onClick={() => switchInteractionMode("guided")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 transition ${
                    interactionMode === "guided"
                      ? "lingolo-card shadow-xs text-[var(--brand)]"
                      : "opacity-70 hover:opacity-100"
                  }`}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Guided
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={interactionMode === "live"}
                  onClick={() => switchInteractionMode("live")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 transition ${
                    interactionMode === "live"
                      ? "lingolo-card shadow-xs text-emerald-600 dark:text-emerald-400"
                      : "opacity-70 hover:opacity-100"
                  }`}
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Live Call
                </button>
              </div>

              {/* Speed Control Pill */}
              <div
                className="inline-flex rounded-2xl p-1 lingolo-muted text-[11px] font-bold"
                role="group"
                aria-label="Tutor speaking pace"
              >
                {(
                  [
                    { id: "slow", label: "Slow" },
                    { id: "learner", label: "Clear" },
                    { id: "native", label: "Native" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handlePaceChange(opt.id)}
                    className={`rounded-xl px-2.5 py-1.5 transition ${
                      voicePace === opt.id
                        ? "lingolo-card shadow-xs text-[var(--brand)]"
                        : "opacity-65 hover:opacity-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Crystal-Clear 3-Step Mission Checklist (replaces vague 15% bar!) */}
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {missionSteps.map((stepLabel, idx) => {
              const done = idx < completedChecklistCount;
              const current = !stampClaimed && idx === completedChecklistCount;
              return (
                <div
                  key={stepLabel}
                  className={`flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold transition ${
                    done
                      ? ""
                      : current
                      ? "lingolo-card ring-1 ring-[var(--brand)]"
                      : "lingolo-muted opacity-65"
                  }`}
                  style={
                    done
                      ? {
                          backgroundColor: "var(--semantic-success-bg)",
                          color: "var(--semantic-success-ink)",
                        }
                      : undefined
                  }
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                      done
                        ? "bg-emerald-600 text-white"
                        : current
                        ? "bg-[var(--brand)] text-white"
                        : "lingolo-card"
                    }`}
                  >
                    {done ? <Check className="h-3 w-3" /> : idx + 1}
                  </span>
                  <span className="truncate">{stepLabel}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* ==================== MODE A: GUIDED PRACTICE (DEFAULT, SUPER INTUITIVE) ==================== */}
        {interactionMode === "guided" && (
          <>
            {/* Conversation Feed */}
            <div
              ref={chatScrollRef}
              className="max-h-72 space-y-3 overflow-y-auto p-4 sm:p-5"
            >
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex animate-panel-in ${
                      isUser ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-3xl p-4 ${
                        isUser
                          ? "bg-[var(--brand)] text-white"
                          : "lingolo-muted"
                      }`}
                    >
                      {!isUser && (
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <span
                            className="text-[11px] font-bold uppercase tracking-wider"
                            style={{ color: "var(--text-subtle)" }}
                          >
                            {world.characterName} says
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              speakPhrase({
                                text: msg.text,
                                accent,
                                gender: voiceGender,
                                speed: voicePace,
                              })
                            }
                            className="btn-tactile inline-flex items-center gap-1.5 rounded-full lingolo-card px-3 py-1 text-xs font-bold"
                            style={{ color: "var(--brand)" }}
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            Listen
                          </button>
                        </div>
                      )}

                      <div className="text-base font-bold leading-snug">
                        {msg.text}
                      </div>

                      {showBridge && msg.romanization && (
                        <div
                          className="mt-1 text-xs font-semibold"
                          style={{ color: "var(--semantic-info)" }}
                        >
                          {msg.romanization}
                        </div>
                      )}
                      {msg.translation && (
                        <div
                          className="mt-1 text-xs"
                          style={{ color: "var(--text-subtle)" }}
                        >
                          “{msg.translation}”
                        </div>
                      )}
                      {msg.coachTip && (
                        <div className="mt-2.5 rounded-xl lingolo-card px-3 py-1.5 text-[11px] font-semibold">
                          <Sparkles
                            className="mr-1 inline h-3 w-3"
                            style={{ color: "var(--brand)" }}
                          />
                          {msg.coachTip}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {isSending && (
                <div className="flex justify-start animate-panel-in">
                  <div className="w-60 space-y-2 rounded-3xl lingolo-muted p-4">
                    <div className="lingolo-skeleton h-4 w-5/6 rounded-lg" />
                    <div className="lingolo-skeleton h-3 w-2/3 rounded-lg" />
                  </div>
                </div>
              )}
            </div>

            {/* Clear "Your Turn" Single-Focus Action Deck */}
            {!stampClaimed ? (
              <div
                className="space-y-3.5 border-t p-4 sm:p-5"
                style={{
                  borderColor: "var(--border-soft)",
                  backgroundColor: "var(--surface-bg)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider"
                      style={{
                        backgroundColor: "var(--brand-soft)",
                        color: "var(--brand-ink)",
                      }}
                    >
                      Your Turn · Step {currentStepNumber} of 3
                    </span>
                    <span className="text-xs font-semibold">
                      Speak out loud or tap a reply below
                    </span>
                  </div>
                </div>

                {/* Primary Big Voice CTA + Quiet Optional Type Toggle */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleMicToggle}
                    disabled={isSending}
                    className={`btn-tactile flex-1 inline-flex items-center justify-center gap-2.5 rounded-2xl px-5 py-3.5 text-sm font-extrabold transition disabled:opacity-50 ${
                      isListeningMic
                        ? "bg-rose-600 text-white ring-4 ring-rose-500/25"
                        : "btn-primary"
                    }`}
                  >
                    {isListeningMic ? (
                      <>
                        <MicOff className="h-5 w-5" />
                        Listening… Tap when done
                      </>
                    ) : (
                      <>
                        <Mic className="h-5 w-5" />
                        Tap to Speak in {language.name}
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setShowTypingBox((v) => !v);
                    }}
                    className={`btn-tactile inline-flex items-center gap-1.5 rounded-2xl px-4 py-3.5 text-xs font-bold ${
                      showTypingBox
                        ? "lingolo-card ring-1 ring-[var(--brand)] text-[var(--brand)]"
                        : "lingolo-card"
                    }`}
                  >
                    <Keyboard className="h-4 w-4" />
                    Type
                  </button>
                </div>

                {micHint && (
                  <p
                    className="rounded-xl px-3 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: "var(--semantic-warn-bg)",
                      color: "var(--semantic-warn-ink)",
                    }}
                  >
                    {micHint}
                  </p>
                )}

                {showTypingBox && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendTurn(draft);
                    }}
                    className="flex items-center gap-2 animate-panel-in"
                  >
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={`Type your reply in ${language.name}...`}
                      autoFocus
                      className="h-11 flex-1 rounded-2xl border px-4 text-sm font-medium outline-none focus:border-[var(--brand)] lingolo-card"
                      style={{ borderColor: "var(--border-soft)" }}
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim() || isSending}
                      className="btn-primary inline-flex h-11 items-center gap-1.5 rounded-2xl px-4 text-xs font-bold disabled:opacity-40"
                    >
                      <Send className="h-4 w-4" />
                      Send
                    </button>
                  </form>
                )}

                {/* Clearly Labeled Click-to-Reply Cards with Separate Listen Preview */}
                <div className="space-y-2">
                  <div
                    className="text-xs font-semibold"
                    style={{ color: "var(--text-subtle)" }}
                  >
                    Need an idea? Tap a card to reply (or tap{" "}
                    <Volume2 className="inline h-3.5 w-3.5 align-text-bottom" />{" "}
                    to hear it first):
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {hints.map((h) => (
                      <div
                        key={h.text}
                        className="group flex items-stretch overflow-hidden rounded-2xl lingolo-card transition hover:border-[var(--brand)]"
                      >
                        <button
                          type="button"
                          disabled={isSending}
                          onClick={() => {
                            void speakPhrase({
                              text: h.text,
                              accent,
                              gender: voiceGender,
                              speed: voicePace,
                            });
                            void sendTurn(h.text);
                          }}
                          className="flex-1 p-3 text-left transition hover:bg-black/[0.02] disabled:opacity-50 dark:hover:bg-white/[0.03]"
                        >
                          <div className="text-sm font-bold leading-snug">
                            {h.text}
                          </div>
                          {showBridge && (
                            <div
                              className="mt-0.5 text-[11px] font-semibold"
                              style={{ color: "var(--semantic-info)" }}
                            >
                              {h.romanization}
                            </div>
                          )}
                          <div
                            className="mt-1 flex items-center justify-between gap-2 text-[11px]"
                            style={{ color: "var(--text-subtle)" }}
                          >
                            <span>{h.meaning}</span>
                            <span
                              className="inline-flex shrink-0 items-center font-bold opacity-75 group-hover:opacity-100"
                              style={{ color: "var(--brand)" }}
                            >
                              Reply
                              <ChevronRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          aria-label={`Hear "${h.text}" first`}
                          title="Hear pronunciation first"
                          onClick={(e) => {
                            e.stopPropagation();
                            void speakPhrase({
                              text: h.text,
                              accent,
                              gender: voiceGender,
                              speed: voicePace,
                            });
                          }}
                          className="flex w-11 shrink-0 items-center justify-center border-l transition hover:bg-[var(--brand-soft)]"
                          style={{
                            borderColor: "var(--border-soft)",
                            color: "var(--brand)",
                          }}
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* Celebratory Mission Complete Banner */
              <div
                className="flex flex-wrap items-center justify-between gap-4 border-t p-5 animate-panel-in"
                style={{
                  borderColor: "var(--border-soft)",
                  backgroundColor: "var(--semantic-success-bg)",
                  color: "var(--semantic-success-ink)",
                }}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                    <Award className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="font-display text-base font-extrabold">
                      Mission Complete · {world.passportStamp}
                    </div>
                    <div className="text-xs font-medium opacity-90">
                      Awesome job speaking with {world.characterName}!
                    </div>
                  </div>
                </div>

                {onStepComplete && (
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onStepComplete();
                    }}
                    className="btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-extrabold"
                  >
                    Continue Study Path
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {/* ==================== MODE B: FOCUSED LIVE PHONE CALL ==================== */}
        {interactionMode === "live" && (
          <div className="space-y-5 p-6 text-center">
            <div className="mx-auto flex flex-col items-center">
              <div
                className={`flex h-20 w-20 items-center justify-center rounded-3xl lingolo-muted text-4xl transition ${
                  liveStatus === "connected"
                    ? "ring-4 ring-emerald-500/35 scale-105"
                    : ""
                }`}
              >
                {world.characterEmoji}
              </div>

              <div className="mt-3 font-display text-lg font-bold">
                {liveStatus === "connected"
                  ? `On a Live Call with ${world.characterName}`
                  : liveStatus === "connecting"
                  ? `Connecting to ${world.characterName}…`
                  : `Real-time Voice Call with ${world.characterName}`}
              </div>

              <p
                className="mt-1 max-w-md text-xs"
                style={{ color: "var(--text-subtle)" }}
              >
                {liveStatus === "connected"
                  ? `Just speak out loud in ${language.name}! Tap Slow above anytime if ${world.characterName} talks too fast.`
                  : `Talk back and forth naturally using your microphone. Set pace to Slow above for relaxed beginner speed.`}
              </p>

              <button
                type="button"
                onClick={toggleGeminiLiveCall}
                className={`btn-tactile mt-4 inline-flex items-center gap-2.5 rounded-2xl px-6 py-3.5 text-sm font-extrabold ${
                  liveStatus === "connected"
                    ? "bg-rose-600 text-white"
                    : "btn-primary"
                }`}
              >
                {liveStatus === "connected" ? (
                  <>
                    <PhoneOff className="h-4 w-4" />
                    End Call ({Math.floor(liveSeconds / 60)}:
                    {String(liveSeconds % 60).padStart(2, "0")} / 3:00)
                  </>
                ) : (
                  <>
                    <PhoneCall className="h-4 w-4" />
                    {geminiEnabled
                      ? `Start Live Call with ${world.characterName}`
                      : "Start Live Call (Needs API Key)"}
                  </>
                )}
              </button>
            </div>

            {liveBanner && (
              <div
                className="mx-auto max-w-lg rounded-2xl px-4 py-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--brand-soft)",
                  color: "var(--brand-ink)",
                }}
              >
                {liveBanner}
              </div>
            )}

            {/* Live Teleprompter Card so learners never freeze on a phone call */}
            {activeTeleprompter && (
              <div className="mx-auto max-w-lg rounded-2xl lingolo-muted p-4 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--text-subtle)" }}
                  >
                    Try saying out loud
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        speakPhrase({
                          text: activeTeleprompter.text,
                          accent,
                          gender: voiceGender,
                          speed: voicePace,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full lingolo-card px-2.5 py-1 text-[11px] font-bold"
                      style={{ color: "var(--brand)" }}
                    >
                      <Volume2 className="h-3 w-3" />
                      Hear
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setLivePromptIdx((i) => (i + 1) % world.starterHints.length)
                      }
                      className="rounded-full lingolo-card px-2.5 py-1 text-[11px] font-bold"
                    >
                      Next phrase →
                    </button>
                  </div>
                </div>
                <div className="mt-2 text-base font-bold">
                  {activeTeleprompter.text}
                </div>
                {showBridge && (
                  <div
                    className="mt-0.5 text-xs font-semibold"
                    style={{ color: "var(--semantic-info)" }}
                  >
                    {activeTeleprompter.romanization}
                  </div>
                )}
                <div
                  className="mt-0.5 text-xs"
                  style={{ color: "var(--text-subtle)" }}
                >
                  “{activeTeleprompter.meaning}”
                </div>
              </div>
            )}

            {/* Rolling Live Captions */}
            {liveCaptions.length > 0 && (
              <div className="mx-auto max-w-lg space-y-1.5 rounded-2xl lingolo-card p-3.5 text-left">
                <div
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: "var(--text-subtle)" }}
                >
                  Live Captions
                </div>
                {liveCaptions.slice(-3).map((cap) => (
                  <div key={cap.id} className="text-xs">
                    <span className="font-bold">
                      {cap.source === "user" ? "You: " : `${world.characterName}: `}
                    </span>
                    <span>{cap.text}</span>
                  </div>
                ))}
              </div>
            )}

            {stampClaimed && onStepComplete && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onStepComplete();
                  }}
                  className="btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-extrabold"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Continue Study Path
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Subtle Skip link ONLY when inside Study Path and mission not yet complete */}
      {!stampClaimed && onSkipStep && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onSkipStep();
            }}
            className="text-xs font-semibold opacity-60 transition hover:opacity-100"
          >
            Skip for now →
          </button>
        </div>
      )}
    </div>
  );
}
