"use client";

import React, { useEffect, useRef, useState } from "react";
import { Volume2, Eraser, CheckCircle2, Sparkles, PenTool } from "lucide-react";
import { AccentOption, LanguageMeta } from "@/types/lingolo";
import { SCRIPT_STUDIO_BY_LANGUAGE } from "@/data/curriculum/scriptStudio";
import { speakPhrase } from "@/lib/speech";

interface ScriptStudioProps {
  language: LanguageMeta;
  accent: AccentOption;
  tracedGlyphs: Record<string, number>;
  onGlyphTraced: (glyphKey: string, char: string) => void;
}

const MANDARIN_TONES = [
  {
    tone: 1,
    mark: "mā",
    hanzi: "妈",
    meaning: "mom",
    contour: "M 10 18 L 90 18",
    color: "#EF4444",
    tip: "High & steady — sing a clear high note!",
  },
  {
    tone: 2,
    mark: "má",
    hanzi: "麻",
    meaning: "hemp / tingly",
    contour: "M 10 48 Q 50 38 90 14",
    color: "#F59E0B",
    tip: "Rising pitch — just like asking 'What?'",
  },
  {
    tone: 3,
    mark: "mǎ",
    hanzi: "马",
    meaning: "horse",
    contour: "M 10 34 Q 45 58 90 26",
    color: "#10B981",
    tip: "Dip low then bounce up gently!",
  },
  {
    tone: 4,
    mark: "mà",
    hanzi: "骂",
    meaning: "scold",
    contour: "M 10 14 Q 55 28 90 52",
    color: "#3B82F6",
    tip: "Crisp confident drop — like saying 'Yes!'",
  },
];

export function ScriptStudio({
  language,
  accent,
  tracedGlyphs,
  onGlyphTraced,
}: ScriptStudioProps) {
  const pack = SCRIPT_STUDIO_BY_LANGUAGE[language.code];
  const [consonantIdx, setConsonantIdx] = useState(0);
  const [matraIdx, setMatraIdx] = useState(1);
  const [traceIdx, setTraceIdx] = useState(0);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [strokeColor, setStrokeColor] = useState("#FF6B35");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  // Reset indices when switching languages
  useEffect(() => {
    setConsonantIdx(0);
    setMatraIdx(1);
    setTraceIdx(0);
    clearCanvas();
  }, [language.code]);

  const activeTrace = pack.traceCharacters[traceIdx] ?? pack.traceCharacters[0];
  const selectedConsonant = pack.consonants?.[consonantIdx];
  const selectedMatra = pack.matras?.[matraIdx];
  const combinedSyllable =
    selectedConsonant && selectedMatra
      ? `${selectedConsonant.char}${selectedMatra.sign}`
      : "";
  const combinedRoman =
    selectedConsonant && selectedMatra
      ? `${selectedConsonant.roman}${selectedMatra.roman}`
      : "";

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  }

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 12;
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    setHasDrawn(true);
  }

  function handlePointerUp() {
    drawingRef.current = false;
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div
        className={`rounded-3xl bg-gradient-to-r ${language.heroGradient} p-6 text-white shadow-lg`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-white/90">
              {language.flag} {language.scriptName} Studio
            </div>
            <h2 className="mt-1 text-2xl font-black sm:text-3xl">
              {pack.headline}
            </h2>
            <p className="mt-1 max-w-2xl text-sm font-medium text-white/90">
              {pack.subtitle}
            </p>
          </div>
          <span className="rounded-2xl bg-white/20 px-4 py-2 text-xs font-extrabold backdrop-blur-sm">
            {pack.mode === "abugida"
              ? "🧩 Interactive Abugida Combiner"
              : pack.mode === "hanzi"
              ? "🎵 4-Tone Curves + Radicals"
              : "🗣️ Mouth & Accent Coach"}
          </span>
        </div>
      </div>

      {/* ===== MODE A: INDIAN ABUGIDA MATRA LEGO LAB ===== */}
      {pack.mode === "abugida" && pack.consonants && pack.matras && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Live Combined Syllable Stage */}
          <div className="lingolo-card flex flex-col justify-between rounded-3xl p-6 lg:col-span-5">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-orange-600">
                Live Matra Lego Output
              </div>
              <div className="mt-4 flex items-center justify-center gap-3">
                <div className="rounded-2xl bg-orange-100 px-4 py-3 text-3xl font-black text-orange-800">
                  {selectedConsonant?.char}
                </div>
                <span className="text-2xl font-black opacity-40">+</span>
                <div className="rounded-2xl bg-teal-100 px-4 py-3 text-3xl font-black text-teal-800">
                  {selectedMatra?.sign || selectedMatra?.vowelChar}
                </div>
                <span className="text-2xl font-black opacity-40">=</span>
                <button
                  type="button"
                  onClick={() => speakPhrase({ text: combinedSyllable, accent })}
                  className="btn-tactile rounded-3xl bg-gradient-to-br from-orange-500 to-rose-500 px-6 py-4 text-5xl font-black text-white shadow-lg"
                  title="Tap to hear combined syllable!"
                >
                  {combinedSyllable}
                </button>
              </div>

              <div className="mt-4 text-center">
                <div className="text-2xl font-black text-teal-700 dark:text-teal-300">
                  “{combinedRoman}”
                </div>
                <p className="mt-1 text-xs font-semibold opacity-75">
                  Vowel sound: {selectedMatra?.exampleSound}
                </p>
              </div>

              <div className="mt-4 rounded-2xl bg-sky-50 p-3.5 text-xs text-sky-950 dark:bg-sky-950/40 dark:text-sky-100">
                <div className="font-extrabold">
                  🗣️ Consonant Group: {selectedConsonant?.group}
                </div>
                <p className="mt-1">{selectedConsonant?.soundTip}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => speakPhrase({ text: combinedSyllable, accent })}
              className="btn-tactile mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 text-sm font-extrabold text-white dark:bg-orange-500"
            >
              <Volume2 className="h-4 w-4" />
              Speak “{combinedSyllable}” ({accent.city})
            </button>
          </div>

          {/* Consonant & Matra Selectors */}
          <div className="space-y-4 lg:col-span-7">
            <div className="lingolo-card rounded-3xl p-5">
              <div className="mb-3 text-xs font-extrabold uppercase tracking-wider opacity-70">
                1. Pick a Base Consonant (Compare Unaspirated vs. Aspirated & Retroflex!)
              </div>
              <div className="grid grid-cols-5 gap-2">
                {pack.consonants.map((c, idx) => (
                  <button
                    key={c.char}
                    type="button"
                    onClick={() => {
                      setConsonantIdx(idx);
                      void speakPhrase({
                        text: `${c.char}${selectedMatra?.sign || ""}`,
                        accent,
                      });
                    }}
                    className={`btn-tactile flex flex-col items-center rounded-2xl border-2 py-2.5 transition ${
                      consonantIdx === idx
                        ? "border-orange-500 bg-orange-50 dark:bg-orange-950/40"
                        : "lingolo-card hover:border-orange-300"
                    }`}
                  >
                    <span className="text-2xl font-black">{c.char}</span>
                    <span className="text-[11px] font-bold opacity-70">{c.roman}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="lingolo-card rounded-3xl p-5">
              <div className="mb-3 text-xs font-extrabold uppercase tracking-wider opacity-70">
                2. Snap on a Vowel Matra Sign
              </div>
              <div className="grid grid-cols-5 gap-2">
                {pack.matras.map((m, idx) => (
                  <button
                    key={m.vowelChar}
                    type="button"
                    onClick={() => {
                      setMatraIdx(idx);
                      void speakPhrase({
                        text: `${selectedConsonant?.char || ""}${m.sign}`,
                        accent,
                      });
                    }}
                    className={`btn-tactile flex flex-col items-center rounded-2xl border-2 py-2.5 transition ${
                      matraIdx === idx
                        ? "border-teal-500 bg-teal-50 dark:bg-teal-950/40"
                        : "lingolo-card hover:border-teal-300"
                    }`}
                  >
                    <span className="text-xl font-black">
                      {selectedConsonant?.char}
                      {m.sign}
                    </span>
                    <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300">
                      {m.vowelChar} ({m.roman})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODE B: MANDARIN 4-TONE CONTOUR & RADICAL STORIES ===== */}
      {pack.mode === "hanzi" && pack.radicals && (
        <div className="space-y-5">
          {/* Interactive 4-Tone Pitch Curve Trainer */}
          <div className="lingolo-card rounded-3xl p-5">
            <div className="mb-3 text-xs font-extrabold uppercase tracking-wider text-rose-600">
              🎵 Tap Each Pitch Curve to Hear How Tone Changes Meaning!
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {MANDARIN_TONES.map((t) => (
                <button
                  key={t.tone}
                  type="button"
                  onClick={() => speakPhrase({ text: t.hanzi, accent })}
                  className="btn-tactile rounded-2xl border-2 p-4 text-left transition hover:border-rose-400 lingolo-card"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase" style={{ color: t.color }}>
                      Tone {t.tone}
                    </span>
                    <span className="text-2xl font-black">{t.hanzi}</span>
                  </div>
                  <svg viewBox="0 0 100 64" className="my-2 h-12 w-full">
                    <line x1="8" y1="32" x2="92" y2="32" stroke="#CBD5E1" strokeDasharray="4 4" />
                    <path
                      d={t.contour}
                      fill="none"
                      stroke={t.color}
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="text-base font-black">
                    {t.mark} <span className="text-xs font-semibold opacity-70">= {t.meaning}</span>
                  </div>
                  <p className="mt-1 text-[11px] opacity-75">{t.tip}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Visual Radical Story Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pack.radicals.map((card) => (
              <button
                key={card.char}
                type="button"
                onClick={() => speakPhrase({ text: card.char, accent })}
                className="btn-tactile lingolo-card rounded-3xl p-5 text-left transition hover:border-orange-400"
              >
                <div className="flex items-center justify-between">
                  <span className="text-4xl font-black text-rose-600">{card.char}</span>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
                    {card.pinyin} • {card.meaning}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {card.radicals.map((r, i) => (
                    <React.Fragment key={r.part}>
                      <span className="rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-800">
                        {r.part} ({r.meaning})
                      </span>
                      {i < card.radicals.length - 1 && (
                        <span className="text-xs font-black opacity-50">+</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
                <p className="mt-3 text-xs font-medium leading-relaxed opacity-85">
                  ✨ {card.story}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ===== MODE C: LATIN PHONEME & ACCENT LAB ===== */}
      {pack.mode === "phoneme" && pack.phonemes && (
        <div className="grid gap-4 sm:grid-cols-2">
          {pack.phonemes.map((p) => (
            <div
              key={p.symbol}
              className="lingolo-card flex flex-col justify-between rounded-3xl p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-2xl bg-orange-100 px-4 py-1.5 text-2xl font-black text-orange-700">
                    {p.symbol}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakPhrase({ text: p.exampleWord, accent })}
                    className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-2 text-xs font-extrabold text-white"
                  >
                    <Volume2 className="h-4 w-4" /> Hear {accent.city}
                  </button>
                </div>
                <div className="mt-3 text-lg font-extrabold">
                  {p.exampleWord}{" "}
                  <span className="text-xs font-semibold opacity-65">
                    ({p.exampleMeaning})
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed opacity-85">
                  👄 <strong>Mouth Guide:</strong> {p.mouthGuide}
                </p>
              </div>
              <div className="mt-3 rounded-xl lingolo-muted px-3 py-2 text-xs font-bold">
                🎯 Ear Contrast: {p.contrastPair}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ===== INTERACTIVE STROKE TRACING CANVAS (ALL 13 LANGUAGES!) ===== */}
      <div className="lingolo-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-orange-600">
              <PenTool className="h-4 w-4" /> Finger, Mouse & Apple Pencil Tracing Canvas
            </div>
            <h3 className="mt-0.5 text-lg font-black">
              Trace “{activeTrace.char}” — {activeTrace.label}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {pack.traceCharacters.map((tc, idx) => {
              const key = `${language.code}:${tc.char}`;
              const doneCount = tracedGlyphs[key] || 0;
              return (
                <button
                  key={tc.char}
                  type="button"
                  onClick={() => {
                    setTraceIdx(idx);
                    clearCanvas();
                    void speakPhrase({ text: tc.char, accent });
                  }}
                  className={`btn-tactile relative rounded-2xl border-2 px-3.5 py-2 text-lg font-black ${
                    traceIdx === idx
                      ? "border-orange-500 bg-orange-50 dark:bg-orange-950/40"
                      : "lingolo-card"
                  }`}
                >
                  {tc.char}
                  {doneCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] text-white">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-12">
          <div className="relative flex items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-orange-300 bg-amber-50/40 dark:border-slate-600 dark:bg-slate-900 md:col-span-7">
            {/* Ghost guide letter */}
            <div
              className="pointer-events-none absolute inset-0 flex select-none items-center justify-center text-[155px] font-black leading-none text-orange-500/20"
              aria-hidden="true"
            >
              {activeTrace.char}
            </div>
            <canvas
              ref={canvasRef}
              width={420}
              height={260}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="relative z-10 h-60 w-full cursor-crosshair touch-none"
            />
          </div>

          <div className="flex flex-col justify-between gap-3 md:col-span-5">
            <div className="space-y-3">
              <div className="text-xs font-extrabold uppercase opacity-70">
                Ink Color
              </div>
              <div className="flex gap-2">
                {["#FF6B35", "#0EA5E9", "#10B981", "#8B5CF6", "#F43F5E"].map(
                  (col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setStrokeColor(col)}
                      aria-label={`Choose ink color ${col}`}
                      className={`h-8 w-8 rounded-full transition ${
                        strokeColor === col ? "scale-110 ring-4 ring-slate-400" : ""
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  )
                )}
              </div>

              <div className="rounded-2xl lingolo-muted p-3.5 text-xs">
                <div className="font-extrabold">
                  Sound: “{activeTrace.roman}”
                </div>
                <p className="mt-1 opacity-80">
                  Trace smoothly over the glowing guide, then tap “Save Trace” to boost your Script Literacy meter!
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={clearCanvas}
                className="btn-tactile inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border-2 px-4 py-2.5 text-xs font-extrabold lingolo-card"
              >
                <Eraser className="h-4 w-4" /> Clear
              </button>
              <button
                type="button"
                disabled={!hasDrawn}
                onClick={() => {
                  onGlyphTraced(`${language.code}:${activeTrace.char}`, activeTrace.char);
                  void speakPhrase({ text: activeTrace.char, accent });
                  clearCanvas();
                }}
                className="btn-tactile inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-40"
              >
                <CheckCircle2 className="h-4 w-4" /> Save Trace
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tip banner */}
      <div className="flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950 dark:bg-amber-950/30 dark:text-amber-200">
        <Sparkles className="h-4 w-4 shrink-0 text-amber-500" />
        Every traced glyph and snapped syllable updates your Script Literacy Fluency Meter automatically!
      </div>
    </div>
  );
}
