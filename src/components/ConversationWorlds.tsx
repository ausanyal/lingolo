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
} from "@/types/lingolo";
import { CONVERSATION_WORLDS } from "@/data/curriculum/worlds";
import {
  isSpeechRecognitionSupported,
  speakPhrase,
  startListening,
  SpeechListenHandle,
} from "@/lib/speech";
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
  learnerMode: LearnerMode;
  register: RegisterMode;
  showBridge: boolean;
  geminiEnabled: boolean;
  onMissionComplete: (world: ConversationWorld, spokenPhrase: string) => void;
}

export function ConversationWorlds({
  language,
  nativeLanguage,
  accent,
  learnerMode,
  register,
  showBridge,
  geminiEnabled,
  onMissionComplete,
}: ConversationWorldsProps) {
  const worlds = CONVERSATION_WORLDS[language.code];
  const [activeWorldIdx, setActiveWorldIdx] = useState(0);
  const world = worlds[activeWorldIdx] ?? worlds[0];

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hints, setHints] = useState(world.starterHints);
  const [showHints, setShowHints] = useState(true);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [missionProgress, setMissionProgress] = useState(15);
  const [stampClaimed, setStampClaimed] = useState(false);

  // Voice mic for turn-based chat
  const [isListeningMic, setIsListeningMic] = useState(false);
  const micRef = useRef<SpeechListenHandle | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTo({
        top: chatScrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, stampClaimed]);

  // Real-time Gemini Live WebRTC state
  const liveClientRef = useRef<GeminiLiveWebRTCClient | null>(null);
  const [liveStatus, setLiveStatus] = useState<
    "idle" | "connecting" | "connected" | "error"
  >("idle");
  const [liveBanner, setLiveBanner] = useState<string>("");

  // Reset conversation when language or world changes
  useEffect(() => {
    setActiveWorldIdx(0);
  }, [language.code]);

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
      const nextProgress = Math.max(missionProgress, data.missionProgress || 50);
      setMissionProgress(nextProgress);

      void speakPhrase({ text: data.reply, accent });

      if (nextProgress >= 95 && !stampClaimed) {
        setStampClaimed(true);
        onMissionComplete(world, trimmed);
      }
    } finally {
      setIsSending(false);
    }
  }

  function handleMicToggle() {
    if (isListeningMic) {
      micRef.current?.stop();
      setIsListeningMic(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      // Fall back smoothly to first hint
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
    if (liveStatus === "connected" || liveStatus === "connecting") {
      liveClientRef.current?.disconnect();
      liveClientRef.current = null;
      setLiveStatus("idle");
      setLiveBanner("");
      return;
    }

    setLiveStatus("connecting");
    setLiveBanner("Requesting secure Gemini Live voice portal...");
    try {
      const res = await fetch("/api/live/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetLanguage: language.code,
          nativeLanguage: nativeLanguage.code,
          accentId: accent.id,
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
      if (data.fallback || !data.interactionId || !data.authToken || !data.webrtcEndpoint) {
        setLiveStatus("error");
        setLiveBanner(
          data.reason ||
            "Add GEMINI_API_KEY in .env.local for real-time WebRTC calls — turn-by-turn voice chat works right below!"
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
    <div className="space-y-5">
      {/* World Picker */}
      <div className="grid gap-3 sm:grid-cols-2">
        {worlds.map((w, idx) => (
          <button
            key={w.id}
            type="button"
            onClick={() => setActiveWorldIdx(idx)}
            className={`btn-tactile flex items-start gap-3.5 rounded-3xl border-2 p-4 text-left transition ${
              idx === activeWorldIdx
                ? "border-orange-500 bg-orange-50/90 dark:bg-orange-950/40"
                : "lingolo-card hover:border-orange-300"
            }`}
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-3xl shadow-sm dark:bg-slate-800">
              {w.characterEmoji}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-black uppercase text-teal-800">
                  {w.difficulty}
                </span>
                <span className="text-xs font-bold opacity-65">
                  {w.characterName}
                </span>
              </div>
              <div className="mt-1 font-black">
                {learnerMode === "kid" ? w.kidTitle : w.title}
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs opacity-75">
                {w.missionGoal}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Active Roleplay Stage */}
      <div className="lingolo-card overflow-hidden rounded-3xl shadow-sm">
        {/* Stage Header */}
        <div
          className={`bg-gradient-to-r ${language.heroGradient} p-5 text-white`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/25 text-2xl backdrop-blur-sm">
                {world.characterEmoji}
              </div>
              <div>
                <h3 className="text-lg font-black sm:text-xl">
                  {world.characterName} — {world.characterRole}
                </h3>
                <p className="text-xs font-medium text-white/90">
                  {world.setting} • {accent.label}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleGeminiLiveCall}
              className={`btn-tactile inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-black ${
                liveStatus === "connected"
                  ? "bg-rose-600 text-white"
                  : "bg-white text-slate-900"
              }`}
            >
              {liveStatus === "connected" ? (
                <>
                  <PhoneOff className="h-4 w-4" /> End Live Voice Call
                </>
              ) : (
                <>
                  <PhoneCall className="h-4 w-4 text-emerald-600" />
                  {geminiEnabled
                    ? "Start Gemini Live Voice"
                    : "Live Voice Call (Needs API Key)"}
                </>
              )}
            </button>
          </div>

          {/* Mission Progress Bar */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-white/90">
              <span>🎯 Mission: {world.missionGoal}</span>
              <span>{missionProgress}%</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-black/20">
              <div
                className="h-full rounded-full bg-white transition-all duration-500"
                style={{ width: `${missionProgress}%` }}
              />
            </div>
          </div>
        </div>

        {liveBanner && (
          <div className="border-b bg-sky-50 px-5 py-2.5 text-xs font-bold text-sky-900 dark:border-slate-700 dark:bg-sky-950/50 dark:text-sky-100">
            🎙️ {liveBanner}
          </div>
        )}

        {/* Chat Stream */}
        <div ref={chatScrollRef} className="max-h-96 space-y-3 overflow-y-auto p-5 pb-6">
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-3xl p-4 ${
                    isUser
                      ? "bg-orange-500 text-white"
                      : "lingolo-muted"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-base font-extrabold leading-snug">
                      {msg.text}
                    </div>
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => speakPhrase({ text: msg.text, accent })}
                        aria-label="Play character voice"
                        className="shrink-0 rounded-xl bg-white/80 p-1.5 text-orange-600 shadow-sm hover:bg-white dark:bg-slate-800"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {showBridge && msg.romanization && (
                    <div className="mt-1 text-xs font-bold text-teal-700 dark:text-teal-300">
                      {msg.romanization}
                    </div>
                  )}
                  {msg.translation && (
                    <div className="mt-1 text-xs opacity-75">
                      “{msg.translation}”
                    </div>
                  )}
                  {msg.coachTip && (
                    <div className="mt-2 rounded-xl bg-white/75 px-3 py-1.5 text-[11px] font-bold text-violet-900 dark:bg-slate-800/80 dark:text-violet-200">
                      ✨ {msg.coachTip}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {stampClaimed && (
            <div className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-100 p-3.5 text-sm font-black text-emerald-900">
              <Award className="h-5 w-5 text-emerald-600" />
              Passport Stamp Earned: {world.passportStamp}!
            </div>
          )}
        </div>

        {/* Zero-Freeze Scaffolding Hints */}
        <div
          className="border-t px-5 py-3"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-300">
              <Sparkles className="h-3.5 w-3.5" /> Zero-Freeze Phrase Starters (Tap to Speak!)
            </span>
            <button
              type="button"
              onClick={() => setShowHints((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-bold opacity-70 hover:opacity-100"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {showHints ? "Hide hints" : "Need a hint?"}
            </button>
          </div>
          {showHints && (
            <div className="flex flex-wrap gap-2">
              {hints.map((h) => (
                <button
                  key={h.text}
                  type="button"
                  onClick={() => {
                    void speakPhrase({ text: h.text, accent });
                    void sendTurn(h.text);
                  }}
                  className="btn-tactile rounded-2xl border border-teal-200 bg-teal-50/80 px-3 py-2 text-left text-xs transition hover:border-teal-400 dark:border-teal-800 dark:bg-teal-950/40"
                >
                  <div className="font-extrabold">{h.text}</div>
                  {showBridge && (
                    <div className="text-[11px] text-teal-700 dark:text-teal-300">
                      {h.romanization}
                    </div>
                  )}
                  <div className="text-[10px] opacity-70">{h.meaning}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Input + Mic Bar */}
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
            className={`btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white ${
              isListeningMic
                ? "bg-rose-600 ring-4 ring-rose-300"
                : "bg-violet-600"
            }`}
          >
            {isListeningMic ? (
              <MicOff className="h-5 w-5" />
            ) : (
              <Mic className="h-5 w-5" />
            )}
          </button>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Speak or type in ${language.name}...`}
            className="h-11 flex-1 rounded-2xl border px-4 text-sm font-semibold outline-none focus:border-orange-500 lingolo-muted"
            style={{ borderColor: "var(--border-soft)" }}
          />
          <button
            type="submit"
            disabled={!draft.trim() || isSending}
            className="btn-tactile inline-flex h-11 items-center gap-1.5 rounded-2xl bg-orange-500 px-5 text-sm font-extrabold text-white disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
