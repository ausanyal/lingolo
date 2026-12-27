"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Volume2,
  Sparkles,
  Award,
  HelpCircle,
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
import { playStampFanfare, playTapSound } from "@/lib/feedback";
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
  onMissionComplete: (world: ConversationWorld, spokenPhrase: string) => void;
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
  onMissionComplete,
}: ConversationWorldsProps) {
  const worlds = CONVERSATION_WORLDS[language.code];
  const [activeWorldIdx, setActiveWorldIdx] = useState(initialWorldIndex);
  const world = worlds[activeWorldIdx] ?? worlds[0];

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hints, setHints] = useState(world.starterHints);
  const [showHints, setShowHints] = useState(true);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [missionProgress, setMissionProgress] = useState(15);
  const [stampClaimed, setStampClaimed] = useState(false);

  const [isListeningMic, setIsListeningMic] = useState(false);
  const micRef = useRef<SpeechListenHandle | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const liveClientRef = useRef<GeminiLiveWebRTCClient | null>(null);
  const [liveStatus, setLiveStatus] = useState<
    "idle" | "connecting" | "connected" | "error"
  >("idle");
  const [liveBanner, setLiveBanner] = useState<string>("");
  const [liveSeconds, setLiveSeconds] = useState(0);
  const [voicePace, setVoicePace] = useState<SpeechSpeed>(speechSpeed);
  const MAX_LIVE_SECONDS = 180; // 3-minute credit-protection auto-hangup

  useEffect(() => {
    setVoicePace(speechSpeed);
  }, [speechSpeed]);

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
            "Live voice paused automatically at 3:00 to protect your credits. Tap Start Live Voice anytime to continue!"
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
    setStampClaimed(false);
    setMissionProgress(15);
    setHints(world.starterHints);
    setShowHints(true);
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
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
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
      const nextProgress = Math.max(missionProgress, data.missionProgress || 45);
      setMissionProgress(nextProgress);

      void speakPhrase({ text: data.reply, accent, gender: voiceGender, speed: voicePace });

      if (nextProgress >= 95 && !stampClaimed) {
        setStampClaimed(true);
        playStampFanfare();
        onMissionComplete(world, trimmed);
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
      if (hints[0]) setDraft(hints[0].text);
      return;
    }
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
        }
      },
      onError: () => setIsListeningMic(false),
    });
  }

  async function toggleGeminiLiveCall() {
    playTapSound();
    if (liveStatus === "connected" || liveStatus === "connecting") {
      liveClientRef.current?.disconnect();
      liveClientRef.current = null;
      setLiveStatus("idle");
      setLiveBanner("");
      return;
    }

    setLiveStatus("connecting");
    setLiveBanner("Connecting secure Gemini Live voice portal...");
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
            "Add GEMINI_API_KEY in Cloud Run / .env.local for real-time WebRTC calls — interactive voiced roleplay works right below."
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
            setMessages((prev) => [
              ...prev,
              {
                id: `live-${Date.now()}-${Math.random()}`,
                role: source === "user" ? "user" : "assistant",
                text,
              },
            ]);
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

  return (
    <div className="space-y-5 animate-panel-in">
      {/* Clean Bento World Selector */}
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
                  : "lingolo-card opacity-85 hover:opacity-100"
              }`}
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl lingolo-muted text-2xl">
                {w.characterEmoji}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <span
                    className="uppercase tracking-wider"
                    style={{ color: "var(--semantic-info)" }}
                  >
                    {w.difficulty}
                  </span>
                  <span style={{ color: "var(--text-subtle)" }}>· {w.characterName}</span>
                </div>
                <div className="font-display mt-0.5 font-bold tracking-tight">
                  {learnerMode === "kid" ? w.kidTitle : w.title}
                </div>
                <p
                  className="mt-0.5 line-clamp-2 text-xs"
                  style={{ color: "var(--text-subtle)" }}
                >
                  {w.missionGoal}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Calm Elevated Roleplay Stage */}
      <div className="lingolo-card overflow-hidden rounded-3xl">
        {/* Refined Header (Clean Typography + Subtle Accent Progress) */}
        <div
          className="border-b p-5 sm:p-6"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl lingolo-muted text-2xl">
                {world.characterEmoji}
              </div>
              <div>
                <h3 className="font-display text-lg font-bold tracking-tight sm:text-xl">
                  {world.characterName} · {world.characterRole}
                </h3>
                <p className="text-xs" style={{ color: "var(--text-subtle)" }}>
                  {world.setting} · {accent.label}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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

              <button
                type="button"
                onClick={toggleGeminiLiveCall}
                className={`btn-tactile inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold ${
                  liveStatus === "connected"
                    ? "bg-rose-600 text-white"
                    : "lingolo-muted"
                }`}
              >
                {liveStatus === "connected" ? (
                  <>
                    <PhoneOff className="h-4 w-4" /> End Call (
                    {Math.floor(liveSeconds / 60)}:
                    {String(liveSeconds % 60).padStart(2, "0")} / 3:00)
                  </>
                ) : (
                  <>
                    <PhoneCall className="h-4 w-4 text-emerald-600" />
                    {geminiEnabled ? "Start Live Voice" : "Live Voice (API Key)"}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Slim Mission Progress */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span style={{ color: "var(--text-subtle)" }}>
                Mission: {world.missionGoal}
              </span>
              <span className="font-bold">{missionProgress}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full lingolo-muted">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${missionProgress}%`,
                  backgroundColor: "var(--brand)",
                }}
              />
            </div>
          </div>
        </div>

        {liveBanner && (
          <div
            className="border-b px-5 py-2.5 text-xs font-semibold"
            style={{
              borderColor: "var(--border-soft)",
              backgroundColor: "var(--brand-soft)",
              color: "var(--brand-ink)",
            }}
          >
            {liveBanner}
          </div>
        )}

        {/* Chat Stream with Shimmer Typing Skeleton */}
        <div
          ref={chatScrollRef}
          className="max-h-96 space-y-3.5 overflow-y-auto p-5 pb-6"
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
                  className={`max-w-[85%] rounded-3xl p-4 ${
                    isUser
                      ? "bg-[var(--brand)] text-white"
                      : "lingolo-muted"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-base font-bold leading-snug">
                      {msg.text}
                    </div>
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => speakPhrase({ text: msg.text, accent, gender: voiceGender, speed: voicePace })}
                        aria-label="Play character voice"
                        className="shrink-0 rounded-full lingolo-card p-1.5 transition hover:scale-105"
                      >
                        <Volume2
                          className="h-4 w-4"
                          style={{ color: "var(--brand)" }}
                        />
                      </button>
                    )}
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

          {/* Optimistic Shimmer Reply Skeleton (zero spinner!) */}
          {isSending && (
            <div className="flex justify-start animate-panel-in">
              <div className="w-64 space-y-2 rounded-3xl lingolo-muted p-4">
                <div className="lingolo-skeleton h-4 w-5/6 rounded-lg" />
                <div className="lingolo-skeleton h-3 w-2/3 rounded-lg" />
                <div className="lingolo-skeleton h-3 w-1/2 rounded-lg" />
              </div>
            </div>
          )}

          {stampClaimed && (
            <div className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500/12 p-3.5 text-sm font-bold text-emerald-700 dark:text-emerald-300 animate-panel-in">
              <Award className="h-5 w-5" />
              Passport Stamp Earned: {world.passportStamp}
            </div>
          )}
        </div>

        {/* Zero-Freeze Phrase Starters */}
        <div
          className="border-t px-5 py-3.5"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <div className="mb-2.5 flex items-center justify-between">
            <span
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-subtle)" }}
            >
              Zero-Freeze Phrase Starters
            </span>
            <button
              type="button"
              onClick={() => setShowHints((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold opacity-70 hover:opacity-100"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {showHints ? "Hide" : "Show hints"}
            </button>
          </div>
          {showHints && (
            <div className="flex flex-wrap gap-2">
              {hints.map((h) => (
                <button
                  key={h.text}
                  type="button"
                  onClick={() => {
                    void speakPhrase({ text: h.text, accent, gender: voiceGender, speed: voicePace });
                    void sendTurn(h.text);
                  }}
                  className="btn-tactile rounded-2xl lingolo-card px-3.5 py-2 text-left text-xs hover:border-[var(--brand)]"
                >
                  <div className="font-bold">{h.text}</div>
                  {showBridge && (
                    <div
                      className="text-[11px] font-medium"
                      style={{ color: "var(--semantic-info)" }}
                    >
                      {h.romanization}
                    </div>
                  )}
                  <div className="text-[10px]" style={{ color: "var(--text-subtle)" }}>
                    {h.meaning}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Thumb-Friendly Input + Mic Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendTurn(draft);
          }}
          className="flex items-center gap-2 border-t p-4"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <button
            type="button"
            onClick={handleMicToggle}
            aria-label={isListeningMic ? "Stop speaking" : "Speak reply"}
            className={`btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition ${
              isListeningMic
                ? "bg-rose-600 text-white ring-4 ring-rose-500/25"
                : "lingolo-muted"
            }`}
          >
            {isListeningMic ? (
              <MicOff className="h-5 w-5" />
            ) : (
              <Mic className="h-5 w-5" style={{ color: "var(--brand)" }} />
            )}
          </button>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Speak or type in ${language.name}...`}
            className="h-11 flex-1 rounded-2xl border px-4 text-sm font-medium outline-none focus:border-[var(--brand)] lingolo-muted"
            style={{ borderColor: "var(--border-soft)" }}
          />
          <button
            type="submit"
            disabled={!draft.trim() || isSending}
            className="btn-primary inline-flex h-11 items-center gap-1.5 rounded-2xl px-5 text-sm font-bold disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
