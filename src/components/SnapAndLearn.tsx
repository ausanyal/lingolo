"use client";

import React, { useRef, useState } from "react";
import { Camera, Upload, Volume2, Sparkles, CheckCircle2 } from "lucide-react";
import { AccentOption, LanguageMeta, LearnerMode, RegisterMode } from "@/types/lingolo";
import { speakPhrase } from "@/lib/speech";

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
  learnerMode: LearnerMode;
  register: RegisterMode;
  showBridge: boolean;
  onWordCaptured: (word: string, meaning: string) => void;
}

const QUICK_OBJECTS = [
  { id: "wallet", label: "Wallet", emoji: "👛" },
  { id: "water", label: "Water Glass", emoji: "💧" },
  { id: "tea_coffee", label: "Tea / Coffee Cup", emoji: "☕" },
  { id: "keys", label: "House Keys", emoji: "🔑" },
  { id: "suitcase", label: "Travel Bag", emoji: "🧳" },
  { id: "dress", label: "Red Dress", emoji: "👗" },
];

export function SnapAndLearn({
  language,
  nativeLanguage,
  accent,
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
      void speakPhrase({ text: data.targetWord, accent });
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
    <div className="space-y-5">
      <div
        className={`rounded-3xl bg-gradient-to-r ${language.heroGradient} p-6 text-white shadow-lg`}
      >
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold">
          <Camera className="h-3.5 w-3.5" /> Multimodal Real-World Immersion
        </div>
        <h2 className="mt-2 text-2xl font-black sm:text-3xl">
          Snap & Learn Around You!
        </h2>
        <p className="mt-1 max-w-2xl text-sm font-medium text-white/90">
          Take a photo of anything in your room, a snack, or a street sign — Lingolo teaches it in{" "}
          <strong>{language.name}</strong> ({accent.city} accent) and saves it to your FSRS memory deck!
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Upload / Camera Zone */}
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
              className="btn-tactile flex w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed border-orange-300 bg-orange-50/50 p-6 text-center transition hover:border-orange-500 dark:border-slate-600 dark:bg-slate-800/60"
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Captured object"
                  className="max-h-44 rounded-2xl object-cover shadow"
                />
              ) : (
                <>
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-md">
                    <Camera className="h-7 w-7" />
                  </div>
                  <div className="mt-3 text-base font-black">
                    Open Camera or Upload Photo
                  </div>
                  <p className="mt-1 text-xs opacity-70">
                    Works on iPad, iPhone, Android & Mac webcam/photos
                  </p>
                </>
              )}
              <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-orange-600 shadow-sm">
                <Upload className="h-3.5 w-3.5" /> Choose / Snap Photo
              </span>
            </button>

            <div className="mt-4">
              <div className="text-xs font-extrabold uppercase tracking-wider opacity-65">
                Or Try an Instant Object Around the House:
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {QUICK_OBJECTS.map((obj) => (
                  <button
                    key={obj.id}
                    type="button"
                    onClick={() => {
                      setPreviewUrl(null);
                      void analyzeSnap({ fallbackLabel: obj.id });
                    }}
                    className="btn-tactile rounded-2xl border p-2.5 text-center text-xs font-extrabold lingolo-card hover:border-orange-400"
                  >
                    <div className="text-2xl">{obj.emoji}</div>
                    <div className="mt-1">{obj.label}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Result Card */}
        <div className="lingolo-card rounded-3xl p-6 lg:col-span-7">
          {loading ? (
            <div className="flex h-64 flex-col items-center justify-center text-center">
              <Sparkles className="h-10 w-10 animate-spin text-orange-500" />
              <div className="mt-3 font-extrabold">
                Discovering how locals say this in {language.name}...
              </div>
            </div>
          ) : result ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-teal-100 px-3 py-1 text-xs font-extrabold text-teal-800">
                    {result.objectEnglish}
                  </span>
                  <h3 className="mt-2 text-3xl font-black">
                    {result.targetWord}
                  </h3>
                  {showBridge && (
                    <div className="text-base font-bold text-teal-700 dark:text-teal-300">
                      {result.romanization}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => speakPhrase({ text: result.targetWord, accent })}
                  className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-orange-500 px-4 py-2.5 text-sm font-extrabold text-white"
                >
                  <Volume2 className="h-4 w-4" /> Hear {accent.city}
                </button>
              </div>

              <div className="rounded-2xl lingolo-muted p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-extrabold uppercase opacity-60">
                      Use it right now
                    </div>
                    <div className="mt-0.5 text-lg font-extrabold">
                      {result.exampleSentence}
                    </div>
                    {showBridge && (
                      <div className="text-xs font-bold text-teal-700 dark:text-teal-300">
                        {result.sentenceRomanization}
                      </div>
                    )}
                    <div className="mt-0.5 text-xs opacity-75">
                      “{result.sentenceMeaning}”
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakPhrase({ text: result.exampleSentence, accent })}
                    className="rounded-xl bg-teal-600 p-2.5 text-white"
                    aria-label="Play example sentence"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-sky-50 p-3.5 text-xs text-sky-950 dark:bg-sky-950/40 dark:text-sky-100">
                  <div className="font-extrabold">🗣️ Pronunciation Tip</div>
                  <p className="mt-1">{result.pronunciationTip}</p>
                </div>
                <div className="rounded-2xl bg-violet-50 p-3.5 text-xs text-violet-950 dark:bg-violet-950/40 dark:text-violet-100">
                  <div className="font-extrabold">✨ Fun Fact</div>
                  <p className="mt-1">{result.funFact}</p>
                </div>
              </div>

              <button
                type="button"
                disabled={saved}
                onClick={() => {
                  setSaved(true);
                  onWordCaptured(result.targetWord, result.objectEnglish);
                }}
                className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white disabled:opacity-70"
              >
                <CheckCircle2 className="h-4 w-4" />
                {saved ? "Saved to Your FSRS Memory Deck!" : "Save to My FSRS Memory Deck"}
              </button>
            </div>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center text-center opacity-75">
              <div className="text-5xl">📸</div>
              <div className="mt-3 text-base font-extrabold">
                Snap any photo or tap a room object on the left!
              </div>
              <p className="mt-1 max-w-sm text-xs">
                Turn your own kitchen, bedroom, or vacation into a personal {language.name} classroom.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
