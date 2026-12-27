"use client";

import React from "react";
import { Volume2, Sparkles } from "lucide-react";
import { LanguageCode } from "@/types/lingolo";
import { LANGUAGES, LANGUAGE_MAP, getCognateBridgeTip } from "@/data/languages";
import { speakPhrase } from "@/lib/speech";
import { ModalDialog } from "./ModalDialog";

interface LanguageMatrixModalProps {
  open: boolean;
  onClose: () => void;
  nativeLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  selectedAccentId: string;
  onSelectNative: (code: LanguageCode) => void;
  onSelectTarget: (code: LanguageCode) => void;
  onSelectAccent: (accentId: string) => void;
}

export function LanguageMatrixModal({
  open,
  onClose,
  nativeLanguage,
  targetLanguage,
  selectedAccentId,
  onSelectNative,
  onSelectTarget,
  onSelectAccent,
}: LanguageMatrixModalProps) {
  const globalLangs = LANGUAGES.filter((l) => l.regionTag === "Global");
  const indianLangs = LANGUAGES.filter((l) => l.regionTag === "India");
  const activeTarget = LANGUAGE_MAP[targetLanguage];
  const bridgeTip = getCognateBridgeTip(nativeLanguage, targetLanguage);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Any-to-Any Language & Accent Studio"
      subtitle="Learn any of 13 global & Indian languages from any native language — with regional accents!"
    >
      <div className="space-y-6">
        {/* Native Language Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl lingolo-muted p-4">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider opacity-65">
              I Already Speak (My Bridge Language)
            </div>
            <p className="text-xs opacity-75">
              Unlock cognate shortcuts & tailored explanations!
            </p>
          </div>
          <select
            aria-label="Native language"
            value={nativeLanguage}
            onChange={(e) => onSelectNative(e.target.value as LanguageCode)}
            className="rounded-xl border px-3.5 py-2 text-sm font-extrabold lingolo-card"
            style={{ borderColor: "var(--border-soft)" }}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.flag} {l.name} ({l.nativeName})
              </option>
            ))}
          </select>
        </div>

        {/* Cognate Bridge Callout */}
        <div className="flex items-start gap-2.5 rounded-2xl bg-teal-50 p-3.5 text-xs font-bold text-teal-950 dark:bg-teal-950/50 dark:text-teal-100">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
          <span>{bridgeTip}</span>
        </div>

        {/* Global Languages */}
        <div>
          <div className="mb-2 text-xs font-extrabold uppercase tracking-wider opacity-65">
            Global Languages (5)
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {globalLangs.map((lang) => {
              const selected = lang.code === targetLanguage;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    onSelectTarget(lang.code);
                    void speakPhrase({ text: lang.greeting, accent: lang.accents[0] });
                  }}
                  className={`btn-tactile flex items-center gap-2.5 rounded-2xl border-2 p-3 text-left transition ${
                    selected
                      ? "border-orange-500 bg-orange-50/90 dark:bg-orange-950/40"
                      : "lingolo-card hover:border-orange-300"
                  }`}
                >
                  <span className="text-2xl">{lang.flag}</span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-black">{lang.name}</div>
                    <div className="truncate text-xs opacity-70">{lang.nativeName}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Indian Languages */}
        <div>
          <div className="mb-2 text-xs font-extrabold uppercase tracking-wider opacity-65">
            Indian Languages with Full Abugida Script Studio (8)
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {indianLangs.map((lang) => {
              const selected = lang.code === targetLanguage;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    onSelectTarget(lang.code);
                    void speakPhrase({ text: lang.greeting, accent: lang.accents[0] });
                  }}
                  className={`btn-tactile flex items-center gap-2 rounded-2xl border-2 p-3 text-left transition ${
                    selected
                      ? "border-orange-500 bg-orange-50/90 dark:bg-orange-950/40"
                      : "lingolo-card hover:border-orange-300"
                  }`}
                >
                  <span className="text-xl">{lang.flag}</span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-black">{lang.name}</div>
                    <div className="truncate text-xs opacity-70">{lang.nativeName}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Regional Accent Selector for Chosen Language */}
        <div className="rounded-3xl border p-4" style={{ borderColor: "var(--border-soft)" }}>
          <div className="mb-2 text-xs font-extrabold uppercase tracking-wider text-orange-600">
            Choose Regional Accent for {activeTarget.name}
          </div>
          <div className="flex flex-wrap gap-2">
            {activeTarget.accents.map((acc) => {
              const isSelected = acc.id === selectedAccentId;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    onSelectAccent(acc.id);
                    void speakPhrase({ text: activeTarget.greeting, accent: acc });
                  }}
                  className={`btn-tactile inline-flex items-center gap-2 rounded-2xl border-2 px-4 py-2 text-xs font-extrabold ${
                    isSelected
                      ? "border-teal-500 bg-teal-50 text-teal-950 dark:bg-teal-950/50 dark:text-teal-100"
                      : "lingolo-card hover:border-teal-300"
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5 text-teal-600" />
                  {acc.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2.5 text-xs opacity-75">
            💡 {activeTarget.registerNote}
          </p>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile rounded-2xl bg-orange-500 px-6 py-2.5 text-sm font-extrabold text-white"
          >
            Start Learning {activeTarget.name}!
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
