"use client";

import React, { useEffect, useRef, useState } from "react";
import { Volume2, Eraser, CheckCircle2, PenTool } from "lucide-react";
import { AccentOption, LanguageMeta, SpeechSpeed, VoiceGender } from "@/types/lingolo";
import { SCRIPT_STUDIO_BY_LANGUAGE } from "@/data/curriculum/scriptStudio";
import { speakPhrase } from "@/lib/speech";
import { playCorrectChime, playTapSound } from "@/lib/feedback";

interface ScriptStudioProps {
  language: LanguageMeta;
  accent: AccentOption;
  voiceGender: VoiceGender;
  speechSpeed: SpeechSpeed;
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
    tip: "High & steady — sing a clear high note.",
  },
  {
    tone: 2,
    mark: "má",
    hanzi: "麻",
    meaning: "hemp",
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
    tip: "Dip low then bounce gently upward.",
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
  voiceGender,
  speechSpeed,
  tracedGlyphs,
  onGlyphTraced,
}: ScriptStudioProps) {
  const pack = SCRIPT_STUDIO_BY_LANGUAGE[language.code];
  const [consonantIdx, setConsonantIdx] = useState(0);
  const [matraIdx, setMatraIdx] = useState(1);
  const [traceIdx, setTraceIdx] = useState(0);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [strokeColor, setStrokeColor] = useState("#FF5A1F");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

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
    ctx.lineWidth = 11;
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
    <div className="space-y-6 animate-panel-in">
      {/* Calm Typographic Header */}
      <div className="lingolo-card relative overflow-hidden rounded-3xl p-6">
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{ backgroundColor: language.accentColor }}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-subtle)" }}
            >
              {language.flag} {language.scriptName} Studio
            </div>
            <h2 className="font-display mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              {pack.headline}
            </h2>
            <p
              className="mt-1 max-w-2xl text-sm"
              style={{ color: "var(--text-subtle)" }}
            >
              {pack.subtitle}
            </p>
          </div>
          <span className="rounded-full lingolo-muted px-3.5 py-1.5 text-xs font-bold">
            {pack.mode === "abugida"
              ? "Abugida Combiner"
              : pack.mode === "hanzi"
              ? "4-Tone Curves + Radicals"
              : "Phoneme Mouth Coach"}
          </span>
        </div>
      </div>

      {/* ===== MODE A: INDIAN ABUGIDA MATRA LEGO LAB ===== */}
      {pack.mode === "abugida" && pack.consonants && pack.matras && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lingolo-card flex flex-col justify-between rounded-3xl p-6 lg:col-span-5">
            <div>
              <div
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-subtle)" }}
              >
                Live Matra Combiner
              </div>
              <div className="mt-5 flex items-center justify-center gap-3">
                <div className="rounded-2xl lingolo-muted px-4 py-3 text-3xl font-extrabold">
                  {selectedConsonant?.char}
                </div>
                <span className="text-xl font-bold opacity-35">+</span>
                <div className="rounded-2xl lingolo-muted px-4 py-3 text-3xl font-extrabold">
                  {selectedMatra?.sign || selectedMatra?.vowelChar}
                </div>
                <span className="text-xl font-bold opacity-35">=</span>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    void speakPhrase({ text: combinedSyllable, accent, gender: voiceGender, speed: speechSpeed });
                  }}
                  className="btn-primary rounded-3xl px-6 py-4 text-5xl font-extrabold"
                  title="Tap to hear combined syllable"
                >
                  {combinedSyllable}
                </button>
              </div>

              <div className="mt-5 text-center">
                <div
                  className="text-2xl font-extrabold"
                  style={{ color: "var(--semantic-info)" }}
                >
                  “{combinedRoman}”
                </div>
                <p className="mt-1 text-xs" style={{ color: "var(--text-subtle)" }}>
                  {selectedMatra?.exampleSound}
                </p>
              </div>

              <div className="mt-5 rounded-2xl lingolo-muted p-4 text-xs">
                <div className="font-bold">
                  Consonant Group · {selectedConsonant?.group}
                </div>
                <p className="mt-1 leading-relaxed" style={{ color: "var(--text-subtle)" }}>
                  {selectedConsonant?.soundTip}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                void speakPhrase({ text: combinedSyllable, accent, gender: voiceGender, speed: speechSpeed });
              }}
              className="btn-primary mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold"
            >
              <Volume2 className="h-4 w-4" />
              Speak “{combinedSyllable}” ({accent.city})
            </button>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="lingolo-card rounded-3xl p-5">
              <div
                className="mb-3 text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-subtle)" }}
              >
                1. Base Consonant
              </div>
              <div className="grid grid-cols-5 gap-2">
                {pack.consonants.map((c, idx) => (
                  <button
                    key={c.char}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setConsonantIdx(idx);
                      void speakPhrase({
                        text: `${c.char}${selectedMatra?.sign || ""}`,
                        accent,
                        gender: voiceGender, speed: speechSpeed,
                      });
                    }}
                    className={`btn-tactile flex flex-col items-center rounded-2xl py-2.5 transition ${
                      consonantIdx === idx
                        ? "lingolo-card ring-2 ring-[var(--brand)]"
                        : "lingolo-muted hover:opacity-100"
                    }`}
                  >
                    <span className="text-2xl font-extrabold">{c.char}</span>
                    <span className="text-[11px] font-semibold" style={{ color: "var(--text-subtle)" }}>
                      {c.roman}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="lingolo-card rounded-3xl p-5">
              <div
                className="mb-3 text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-subtle)" }}
              >
                2. Vowel Matra Sign
              </div>
              <div className="grid grid-cols-5 gap-2">
                {pack.matras.map((m, idx) => (
                  <button
                    key={m.vowelChar}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setMatraIdx(idx);
                      void speakPhrase({
                        text: `${selectedConsonant?.char || ""}${m.sign}`,
                        accent,
                        gender: voiceGender, speed: speechSpeed,
                      });
                    }}
                    className={`btn-tactile flex flex-col items-center rounded-2xl py-2.5 transition ${
                      matraIdx === idx
                        ? "lingolo-card ring-2 ring-teal-500"
                        : "lingolo-muted"
                    }`}
                  >
                    <span className="text-xl font-extrabold">
                      {selectedConsonant?.char}
                      {m.sign}
                    </span>
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: "var(--semantic-info)" }}
                    >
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
          <div className="lingolo-card rounded-3xl p-6">
            <div
              className="mb-4 text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-subtle)" }}
            >
              Tap Each Pitch Contour to Hear How Tone Changes Meaning
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {MANDARIN_TONES.map((t) => (
                <button
                  key={t.tone}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    void speakPhrase({ text: t.hanzi, accent, gender: voiceGender, speed: speechSpeed });
                  }}
                  className="btn-tactile rounded-2xl lingolo-muted p-4 text-left hover:ring-2 hover:ring-[var(--brand)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase" style={{ color: t.color }}>
                      Tone {t.tone}
                    </span>
                    <span className="text-2xl font-extrabold">{t.hanzi}</span>
                  </div>
                  <svg viewBox="0 0 100 64" className="my-2 h-12 w-full">
                    <line x1="8" y1="32" x2="92" y2="32" stroke="#CBD5E1" strokeDasharray="4 4" />
                    <path
                      d={t.contour}
                      fill="none"
                      stroke={t.color}
                      strokeWidth="5.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="text-base font-extrabold">
                    {t.mark}{" "}
                    <span className="text-xs font-medium" style={{ color: "var(--text-subtle)" }}>
                      · {t.meaning}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px]" style={{ color: "var(--text-subtle)" }}>
                    {t.tip}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pack.radicals.map((card) => (
              <button
                key={card.char}
                type="button"
                onClick={() => {
                  playTapSound();
                  void speakPhrase({ text: card.char, accent, gender: voiceGender, speed: speechSpeed });
                }}
                className="btn-tactile lingolo-card rounded-3xl p-5 text-left hover:border-[var(--brand)]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-4xl font-extrabold" style={{ color: "var(--brand)" }}>
                    {card.char}
                  </span>
                  <span className="rounded-full lingolo-muted px-3 py-1 text-xs font-bold">
                    {card.pinyin} · {card.meaning}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {card.radicals.map((r, i) => (
                    <React.Fragment key={r.part}>
                      <span className="rounded-xl lingolo-muted px-2.5 py-1 text-xs font-bold">
                        {r.part} ({r.meaning})
                      </span>
                      {i < card.radicals.length - 1 && (
                        <span className="text-xs font-bold opacity-40">+</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
                <p className="mt-3 text-xs leading-relaxed" style={{ color: "var(--text-subtle)" }}>
                  {card.story}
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
                  <span
                    className="rounded-2xl px-4 py-1.5 text-2xl font-extrabold"
                    style={{
                      backgroundColor: "var(--brand-soft)",
                      color: "var(--brand-ink)",
                    }}
                  >
                    {p.symbol}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      void speakPhrase({ text: p.exampleWord, accent, gender: voiceGender, speed: speechSpeed });
                    }}
                    className="btn-tactile inline-flex items-center gap-1.5 rounded-xl lingolo-muted px-3.5 py-2 text-xs font-bold"
                  >
                    <Volume2 className="h-4 w-4" style={{ color: "var(--brand)" }} />
                    {accent.city}
                  </button>
                </div>
                <div className="mt-3 text-lg font-extrabold">
                  {p.exampleWord}{" "}
                  <span className="text-xs font-medium" style={{ color: "var(--text-subtle)" }}>
                    ({p.exampleMeaning})
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--text-subtle)" }}>
                  <strong className="text-[var(--text-main)]">Mouth Guide:</strong>{" "}
                  {p.mouthGuide}
                </p>
              </div>
              <div className="mt-4 rounded-xl lingolo-muted px-3 py-2 text-xs font-semibold">
                Contrast: {p.contrastPair}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ===== INTERACTIVE STROKE TRACING CANVAS ===== */}
      <div className="lingolo-card rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-subtle)" }}
            >
              <PenTool className="h-3.5 w-3.5" style={{ color: "var(--brand)" }} />
              Finger, Mouse & Apple Pencil Canvas
            </div>
            <h3 className="font-display mt-0.5 text-lg font-bold">
              Trace “{activeTrace.char}” · {activeTrace.label}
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
                    playTapSound();
                    setTraceIdx(idx);
                    clearCanvas();
                    void speakPhrase({ text: tc.char, accent, gender: voiceGender, speed: speechSpeed });
                  }}
                  className={`btn-tactile relative rounded-2xl px-3.5 py-2 text-lg font-extrabold ${
                    traceIdx === idx
                      ? "lingolo-card ring-2 ring-[var(--brand)]"
                      : "lingolo-muted"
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

        <div className="mt-5 grid gap-5 md:grid-cols-12">
          <div
            className="relative flex items-center justify-center overflow-hidden rounded-3xl border border-dashed lingolo-muted md:col-span-7"
            style={{ borderColor: "var(--border-soft)" }}
          >
            <div
              className="pointer-events-none absolute inset-0 flex select-none items-center justify-center text-[152px] font-black leading-none opacity-15"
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

          <div className="flex flex-col justify-between gap-4 md:col-span-5">
            <div className="space-y-4">
              <div>
                <div
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--text-subtle)" }}
                >
                  Ink Color
                </div>
                <div className="mt-2 flex gap-2.5">
                  {["#FF5A1F", "#0EA5E9", "#10B981", "#8B5CF6", "#18181B"].map(
                    (col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setStrokeColor(col);
                        }}
                        aria-label={`Choose ink color ${col}`}
                        className={`h-7 w-7 rounded-full transition ${
                          strokeColor === col
                            ? "scale-110 ring-2 ring-offset-2 ring-slate-400"
                            : ""
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    )
                  )}
                </div>
              </div>

              <div className="rounded-2xl lingolo-muted p-4 text-xs">
                <div className="font-bold">Sound: “{activeTrace.roman}”</div>
                <p className="mt-1 leading-relaxed" style={{ color: "var(--text-subtle)" }}>
                  Trace smoothly over the guide, then save to boost your Script Literacy meter.
                </p>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  clearCanvas();
                }}
                className="btn-tactile inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl lingolo-muted px-4 py-2.5 text-xs font-bold"
              >
                <Eraser className="h-4 w-4" /> Clear
              </button>
              <button
                type="button"
                disabled={!hasDrawn}
                onClick={() => {
                  playCorrectChime();
                  onGlyphTraced(`${language.code}:${activeTrace.char}`, activeTrace.char);
                  void speakPhrase({ text: activeTrace.char, accent, gender: voiceGender, speed: speechSpeed });
                  clearCanvas();
                }}
                className="btn-tactile inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40"
              >
                <CheckCircle2 className="h-4 w-4" /> Save Trace
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
