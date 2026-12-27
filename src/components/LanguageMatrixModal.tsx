"use client";

import React from "react";
import { Volume2, Sparkles } from "lucide-react";
import { LanguageCode, SpeechSpeed, VoiceGender } from "@/types/lingolo";
import { LANGUAGES, LANGUAGE_MAP, getCognateBridgeTip } from "@/data/languages";
import { speakPhrase } from "@/lib/speech";
import { playTapSound } from "@/lib/feedback";
import { ModalDialog } from "./ModalDialog";

interface LanguageMatrixModalProps {
  open: boolean;
  onClose: () => void;
  nativeLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  selectedAccentId: string;
  voiceGender: VoiceGender;
  speechSpeed: SpeechSpeed;
  onSelectVoiceGender: (g: VoiceGender) => void;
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
  voiceGender,
  speechSpeed,
  onSelectVoiceGender,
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
      title="Languages & Regional Accents"
      subtitle="Learn any of 13 global & Indian languages from any native language."
    >
      <div className="space-y-6">
        {/* Native Language Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl lingolo-muted p-4">
          <div>
            <div
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-subtle)" }}
            >
              I Already Speak
            </div>
            <p className="text-xs" style={{ color: "var(--text-subtle)" }}>
              Unlocks tailored cognate shortcuts.
            </p>
          </div>
          <select
            aria-label="Native language"
            value={nativeLanguage}
            onChange={(e) => {
              playTapSound();
              onSelectNative(e.target.value as LanguageCode);
            }}
            className="rounded-xl border px-3.5 py-2 text-sm font-bold lingolo-card"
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
        <div className="flex items-start gap-2.5 rounded-2xl bg-teal-500/10 p-3.5 text-xs font-semibold text-teal-800 dark:text-teal-200">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{bridgeTip}</span>
        </div>

        {/* Global Languages */}
        <div>
          <div
            className="mb-2.5 text-[11px] font-bold uppercase tracking-wider"
            style={{ color: "var(--text-subtle)" }}
          >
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
                    playTapSound();
                    onSelectTarget(lang.code);
                    void speakPhrase({ text: lang.greeting, accent: lang.accents[0], gender: voiceGender, speed: speechSpeed });
                  }}
                  className={`btn-tactile flex items-center gap-2.5 rounded-2xl p-3 text-left transition ${
                    selected
                      ? "lingolo-card ring-2 ring-[var(--brand)]"
                      : "lingolo-muted hover:opacity-100"
                  }`}
                >
                  <span className="text-2xl">{lang.flag}</span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{lang.name}</div>
                    <div className="truncate text-xs" style={{ color: "var(--text-subtle)" }}>
                      {lang.nativeName}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Indian Languages */}
        <div>
          <div
            className="mb-2.5 text-[11px] font-bold uppercase tracking-wider"
            style={{ color: "var(--text-subtle)" }}
          >
            Indian Languages · Full Abugida Script Studio (8)
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {indianLangs.map((lang) => {
              const selected = lang.code === targetLanguage;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onSelectTarget(lang.code);
                    void speakPhrase({ text: lang.greeting, accent: lang.accents[0], gender: voiceGender, speed: speechSpeed });
                  }}
                  className={`btn-tactile flex items-center gap-2 rounded-2xl p-3 text-left transition ${
                    selected
                      ? "lingolo-card ring-2 ring-[var(--brand)]"
                      : "lingolo-muted"
                  }`}
                >
                  <span className="text-xl">{lang.flag}</span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{lang.name}</div>
                    <div className="truncate text-xs" style={{ color: "var(--text-subtle)" }}>
                      {lang.nativeName}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Regional Accent Selector */}
        <div
          className="rounded-3xl border p-4"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <div
            className="mb-2.5 text-[11px] font-bold uppercase tracking-wider"
            style={{ color: "var(--text-subtle)" }}
          >
            Regional Accent for {activeTarget.name}
          </div>
          <div className="flex flex-wrap gap-2">
            {activeTarget.accents.map((acc) => {
              const isSelected = acc.id === selectedAccentId;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onSelectAccent(acc.id);
                    void speakPhrase({ text: activeTarget.greeting, accent: acc, gender: voiceGender, speed: speechSpeed });
                  }}
                  className={`btn-tactile inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold ${
                    isSelected
                      ? "lingolo-card ring-2 ring-teal-500"
                      : "lingolo-muted"
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5 text-teal-600" />
                  {acc.label}
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3.5" style={{ borderColor: "var(--border-soft)" }}>
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-subtle)" }}>
              Speaker Voice
            </span>
            <div className="inline-flex rounded-full p-0.5 lingolo-muted text-xs font-bold">
              {(["female", "male"] as VoiceGender[]).map((g) => {
                const currentAccent =
                  activeTarget.accents.find((a) => a.id === selectedAccentId) ??
                  activeTarget.accents[0];
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onSelectVoiceGender(g);
                      void speakPhrase({
                        text: activeTarget.greeting,
                        accent: currentAccent,
                        gender: g,
                        speed: speechSpeed,
                      });
                    }}
                    className={`rounded-full px-4 py-1.5 transition ${
                      voiceGender === g
                        ? "lingolo-card shadow-xs"
                        : "opacity-65 hover:opacity-100"
                    }`}
                  >
                    {g === "female" ? "Female Voice" : "Male Voice"}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-2.5 text-xs" style={{ color: "var(--text-subtle)" }}>
            {activeTarget.registerNote}
          </p>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="btn-primary rounded-2xl px-6 py-2.5 text-sm font-bold"
          >
            {`Start Learning ${activeTarget.name}`}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
