"use client";

import React, { useRef, useState } from "react";
import { Camera, Upload, Volume2, CheckCircle2 } from "lucide-react";
import { AccentOption, LanguageMeta, LearnerMode, RegisterMode, SpeechSpeed, VoiceGender } from "@/types/lingolo";
import { speakPhrase } from "@/lib/speech";
import { playCorrectChime, playTapSound } from "@/lib/feedback";

interface SnapResult {
  aiPowered?: boolean;
  objectEnglish: string;
  targetWord: string;
  romanization: string;
  exampleSentence: string;
  sentenceRomanization: string;
  sentenceMeaning: string;
  pronunciationTip: string;
  funFact: string;
}

interface SnapAndLearnProps {
  language: LanguageMeta;
  nativeLanguage: LanguageMeta;
  accent: AccentOption;
  voiceGender: VoiceGender;
  speechSpeed: SpeechSpeed;
  learnerMode: LearnerMode;
  register: RegisterMode;
  showBridge: boolean;
  onWordCaptured: (word: string, meaning: string) => void;
}

const QUICK_OBJECTS = [
  { id: "wallet", label: "Wallet", emoji: "👛" },
  { id: "water", label: "Water", emoji: "💧" },
  { id: "tea_coffee", label: "Tea / Coffee", emoji: "☕" },
  { id: "keys", label: "Keys", emoji: "🔑" },
  { id: "suitcase", label: "Suitcase", emoji: "🧳" },
  { id: "dress", label: "Dress", emoji: "👗" },
];

export function SnapAndLearn({
  language,
  nativeLanguage,
  accent,
  voiceGender,
  speechSpeed,
  learnerMode,
  register,
  showBridge,
  onWordCaptured,
}: SnapAndLearnProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SnapResult | null>(null);
  const [saved, setSaved] = useState(false);

  async function analyzeSnap(payload: {
    imageBase64?: string;
    imageMimeType?: string;
    fallbackLabel?: string;
  }) {
    playTapSound();
    setLoading(true);
    setSaved(false);
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "snap_and_learn",
          targetLanguage: language.code,
          nativeLanguage: nativeLanguage.code,
          learnerMode,
          register,
          ...payload,
        }),
      });
      const data = (await res.json()) as SnapResult;
      setResult(data);
      void speakPhrase({ text: data.targetWord, accent, gender: voiceGender, speed: speechSpeed });
    } finally {
      setLoading(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setPreviewUrl(dataUrl);
      const base64 = dataUrl.split(",")[1] || "";
      void analyzeSnap({
        imageBase64: base64,
        imageMimeType: file.type || "image/jpeg",
      });
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-6 animate-panel-in">
      {/* Calm Typographic Header */}
      <div className="lingolo-card rounded-3xl p-6">
        <div
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
          style={{ backgroundColor: "var(--brand-soft)", color: "var(--brand-ink)" }}
        >
          <Camera className="h-3.5 w-3.5" /> Multimodal Real-World Immersion
        </div>
        <h2 className="font-display mt-2.5 text-2xl font-bold tracking-tight sm:text-3xl">
          Snap & Learn Around You
        </h2>
        <p
          className="mt-1 max-w-2xl text-sm"
          style={{ color: "var(--text-subtle)" }}
        >
          Photograph anything in your home, a menu, or a street sign — Lingolo teaches it in{" "}
          <strong>{language.name}</strong> ({accent.city} accent) and adds it to your memory deck.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Camera / Quick Objects */}
        <div className="lingolo-card flex flex-col justify-between rounded-3xl p-5 lg:col-span-5">
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="btn-tactile flex w-full flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center lingolo-muted hover:border-[var(--brand)]"
              style={{ borderColor: "var(--border-soft)" }}
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Captured object"
                  className="max-h-44 rounded-2xl object-cover shadow-sm"
                />
              ) : (
                <>
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-2xl text-white"
                    style={{ backgroundColor: "var(--brand)" }}
                  >
                    <Camera className="h-6 w-6" />
                  </div>
                  <div className="mt-3 text-sm font-bold">
                    Open Camera or Upload Photo
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "var(--text-subtle)" }}>
                    Works on iPhone, iPad, Android & Mac
                  </p>
                </>
              )}
              <span className="mt-3 inline-flex items-center gap-1 rounded-full lingolo-card px-3 py-1 text-xs font-bold">
                <Upload className="h-3.5 w-3.5" style={{ color: "var(--brand)" }} /> Choose Photo
              </span>
            </button>

            <div className="mt-5">
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "var(--text-subtle)" }}
              >
                Or Try an Everyday Object
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {QUICK_OBJECTS.map((obj) => (
                  <button
                    key={obj.id}
                    type="button"
                    onClick={() => {
                      setPreviewUrl(null);
                      void analyzeSnap({ fallbackLabel: obj.id });
                    }}
                    className="btn-tactile rounded-2xl lingolo-card p-2.5 text-center text-xs font-bold hover:border-[var(--brand)]"
                  >
                    <div className="text-xl">{obj.emoji}</div>
                    <div className="mt-1">{obj.label}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Result Card with Structured Shimmer Skeleton */}
        <div className="lingolo-card rounded-3xl p-6 lg:col-span-7">
          {loading ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div className="space-y-2.5 w-2/3">
                  <div className="lingolo-skeleton h-5 w-24 rounded-full" />
                  <div className="lingolo-skeleton h-9 w-48 rounded-xl" />
                  <div className="lingolo-skeleton h-4 w-36 rounded-lg" />
                </div>
                <div className="lingolo-skeleton h-10 w-28 rounded-2xl" />
              </div>
              <div className="lingolo-skeleton h-24 w-full rounded-2xl" />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="lingolo-skeleton h-20 rounded-2xl" />
                <div className="lingolo-skeleton h-20 rounded-2xl" />
              </div>
            </div>
          ) : result ? (
            <div className="space-y-4 animate-panel-in">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="rounded-full lingolo-muted px-3 py-1 text-xs font-bold">
                    {result.objectEnglish}
                  </span>
                  <h3 className="font-display mt-2 text-3xl font-bold tracking-tight">
                    {result.targetWord}
                  </h3>
                  {showBridge && (
                    <div
                      className="text-base font-semibold"
                      style={{ color: "var(--semantic-info)" }}
                    >
                      {result.romanization}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => speakPhrase({ text: result.targetWord, accent, gender: voiceGender, speed: speechSpeed })}
                  className="btn-primary inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold"
                >
                  <Volume2 className="h-4 w-4" /> Hear {accent.city}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl lingolo-muted p-4">
                <div>
                  <div
                    className="text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--text-subtle)" }}
                  >
                    Use it right now
                  </div>
                  <div className="mt-1 text-base font-bold sm:text-lg">
                    {result.exampleSentence}
                  </div>
                  {showBridge && (
                    <div
                      className="text-xs font-semibold"
                      style={{ color: "var(--semantic-info)" }}
                    >
                      {result.sentenceRomanization}
                    </div>
                  )}
                  <div className="mt-0.5 text-xs" style={{ color: "var(--text-subtle)" }}>
                    “{result.sentenceMeaning}”
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => speakPhrase({ text: result.exampleSentence, accent, gender: voiceGender, speed: speechSpeed })}
                  className="btn-tactile shrink-0 rounded-2xl lingolo-card p-2.5"
                  aria-label="Play example sentence"
                >
                  <Volume2 className="h-4 w-4" style={{ color: "var(--brand)" }} />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border p-3.5 text-xs" style={{ borderColor: "var(--border-soft)" }}>
                  <div className="font-bold">Pronunciation Tip</div>
                  <p className="mt-1" style={{ color: "var(--text-subtle)" }}>
                    {result.pronunciationTip}
                  </p>
                </div>
                <div className="rounded-2xl border p-3.5 text-xs" style={{ borderColor: "var(--border-soft)" }}>
                  <div className="font-bold">Cultural Note</div>
                  <p className="mt-1" style={{ color: "var(--text-subtle)" }}>
                    {result.funFact}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={saved}
                onClick={() => {
                  playCorrectChime();
                  setSaved(true);
                  onWordCaptured(result.targetWord, result.objectEnglish);
                }}
                className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-70"
              >
                <CheckCircle2 className="h-4 w-4" />
                {saved ? "Saved to Your FSRS Deck" : "Save to My FSRS Memory Deck"}
              </button>
            </div>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl lingolo-muted text-3xl">
                📸
              </div>
              <div className="mt-3 text-sm font-bold">
                Snap a photo or pick a quick object on the left
              </div>
              <p className="mt-1 max-w-sm text-xs" style={{ color: "var(--text-subtle)" }}>
                Turn your kitchen, bedroom, or travels into a personal {language.name} classroom.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
