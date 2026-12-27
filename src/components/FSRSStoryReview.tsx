"use client";

import React, { useState } from "react";
import { Brain, BookOpen, Volume2, CheckCircle2 } from "lucide-react";
import {
  AccentOption,
  FSRSCardState,
  LanguageMeta,
  LearnerMode,
  RegisterMode,
  SpeechSpeed,
  VoiceGender,
} from "@/types/lingolo";
import { CURRICULUM_BY_LANGUAGE } from "@/data/curriculum";
import { computeRetrievability, getDueCards } from "@/lib/fsrs";
import { speakPhrase } from "@/lib/speech";
import { playCorrectChime, playGentleNudge, playTapSound } from "@/lib/feedback";

interface MicroStoryData {
  title: string;
  lines: Array<{ target: string; romanization: string; gloss: string }>;
  question: string;
  options: string[];
  correctIndex: number;
}

interface FSRSStoryReviewProps {
  language: LanguageMeta;
  nativeLanguage: LanguageMeta;
  accent: AccentOption;
  voiceGender: VoiceGender;
  speechSpeed: SpeechSpeed;
  learnerMode: LearnerMode;
  register: RegisterMode;
  showBridge: boolean;
  fsrsCards: Record<string, FSRSCardState>;
  onStoryCompleted: (title: string) => void;
}

export function FSRSStoryReview({
  language,
  nativeLanguage,
  accent,
  voiceGender,
  speechSpeed,
  learnerMode,
  register,
  showBridge,
  fsrsCards,
  onStoryCompleted,
}: FSRSStoryReviewProps) {
  const [story, setStory] = useState<MicroStoryData | null>(null);
  const [loading, setLoading] = useState(false);
  const [pickedOption, setPickedOption] = useState<number | null>(null);

  const items = CURRICULUM_BY_LANGUAGE[language.code];
  const trackedCards = getDueCards(fsrsCards, language.code);

  const reviewWords = (
    trackedCards.length >= 3
      ? trackedCards
          .slice(0, 4)
          .map((c) => items.find((i) => i.id === c.itemId))
          .filter(Boolean)
      : items.slice(0, 4)
  ).map((item) => ({
    text: item![register].text,
    romanization: item![register].romanization,
    meaning: item!.englishMeaning,
  }));

  async function generateStory() {
    playTapSound();
    setLoading(true);
    setPickedOption(null);
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "micro_story",
          targetLanguage: language.code,
          nativeLanguage: nativeLanguage.code,
          learnerMode,
          register,
          dueWords: reviewWords,
        }),
      });
      const data = (await res.json()) as MicroStoryData;
      setStory(data);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 animate-panel-in">
      <div className="lingolo-card rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={{ backgroundColor: "var(--brand-soft)", color: "var(--brand-ink)" }}
            >
              <Brain className="h-3.5 w-3.5" /> FSRS Memory Science
            </div>
            <h2 className="font-display mt-2 text-2xl font-bold tracking-tight">
              Story-Powered Spaced Repetition
            </h2>
            <p
              className="mt-1 max-w-2xl text-sm"
              style={{ color: "var(--text-subtle)" }}
            >
              Lingolo tracks your forgetting curve for every <strong>{language.name}</strong> word and weaves your due words into a voiced 60-second mini-story.
            </p>
          </div>
          <button
            type="button"
            onClick={generateStory}
            disabled={loading}
            className="btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold disabled:opacity-60"
          >
            <BookOpen className="h-4 w-4" />
            {loading ? "Weaving Story..." : "Generate Review Story"}
          </button>
        </div>

        {/* Clean Bento Memory Grid */}
        <div className="mt-6 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {items.slice(0, 8).map((item) => {
            const card = fsrsCards[`${language.code}:${item.id}`];
            const retention = card
              ? Math.round(computeRetrievability(card) * 100)
              : 0;
            const mastery = card?.mastery ?? 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  void speakPhrase({ text: item[register].text, accent, gender: voiceGender, speed: speechSpeed });
                }}
                className="btn-tactile rounded-2xl border p-3.5 text-left lingolo-muted hover:border-[var(--brand)]"
                style={{ borderColor: "var(--border-soft)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold">{item[register].text}</span>
                  <Volume2 className="h-3.5 w-3.5 shrink-0 opacity-50" />
                </div>
                <div className="text-[11px]" style={{ color: "var(--text-subtle)" }}>
                  {item.englishMeaning}
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(8, mastery)}%`,
                      backgroundColor: "var(--brand)",
                    }}
                  />
                </div>
                <div
                  className="mt-1.5 flex justify-between text-[10px] font-semibold"
                  style={{ color: "var(--text-subtle)" }}
                >
                  <span>{card ? `${retention}% recall` : "New"}</span>
                  <span>{card ? `${card.stability}d` : "Ready"}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Shimmer Story Skeleton while generating */}
      {loading && (
        <div className="lingolo-card rounded-3xl p-6 space-y-3.5">
          <div className="lingolo-skeleton h-6 w-56 rounded-xl" />
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="lingolo-skeleton h-16 w-full rounded-2xl" />
          ))}
        </div>
      )}

      {/* Generated Interactive Voiced Mini-Story */}
      {story && !loading && (
        <div className="lingolo-card rounded-3xl p-6 space-y-5 animate-panel-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-subtle)" }}
              >
                Personalized {language.name} Mini-Story
              </span>
              <h3 className="font-display text-xl font-bold">{story.title}</h3>
            </div>
            <button
              type="button"
              onClick={() =>
                speakPhrase({
                  text: story.lines.map((l) => l.target).join(" "),
                  accent,
                  gender: voiceGender, speed: speechSpeed,
                })
              }
              className="btn-primary inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold"
            >
              <Volume2 className="h-4 w-4" /> Listen to Story
            </button>
          </div>

          <div className="space-y-2.5">
            {story.lines.map((line, i) => (
              <div
                key={i}
                className="flex items-start justify-between gap-3 rounded-2xl lingolo-muted p-4"
              >
                <div>
                  <div className="text-base font-bold sm:text-lg">{line.target}</div>
                  {showBridge && (
                    <div
                      className="text-xs font-semibold"
                      style={{ color: "var(--semantic-info)" }}
                    >
                      {line.romanization}
                    </div>
                  )}
                  <div className="mt-0.5 text-xs" style={{ color: "var(--text-subtle)" }}>
                    “{line.gloss}”
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => speakPhrase({ text: line.target, accent, gender: voiceGender, speed: speechSpeed })}
                  className="btn-tactile shrink-0 rounded-full lingolo-card p-2"
                  aria-label="Play story line"
                >
                  <Volume2 className="h-4 w-4" style={{ color: "var(--brand)" }} />
                </button>
              </div>
            ))}
          </div>

          <div
            className="rounded-2xl border p-4"
            style={{ borderColor: "var(--border-soft)" }}
          >
            <div className="text-sm font-bold">{story.question}</div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {story.options.map((opt, idx) => {
                const picked = pickedOption === idx;
                const isRight = idx === story.correctIndex;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setPickedOption(idx);
                      if (isRight) {
                        playCorrectChime();
                        onStoryCompleted(story.title);
                      } else {
                        playGentleNudge();
                      }
                    }}
                    className={`btn-tactile rounded-2xl p-3 text-left text-xs font-bold ${
                      picked && isRight
                        ? "lingolo-card ring-2 ring-emerald-500 bg-emerald-500/8"
                        : picked && !isRight
                        ? "lingolo-card ring-2 ring-amber-500 bg-amber-500/8"
                        : "lingolo-card hover:border-[var(--brand)]"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {pickedOption === story.correctIndex && (
              <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Memory stability updated in your FSRS schedule.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
