"use client";

import React, { useState } from "react";
import { Brain, BookOpen, Volume2, Sparkles, CheckCircle2 } from "lucide-react";
import {
  AccentOption,
  FSRSCardState,
  LanguageMeta,
  LearnerMode,
  RegisterMode,
} from "@/types/lingolo";
import { CURRICULUM_BY_LANGUAGE } from "@/data/curriculum";
import { computeRetrievability, getDueCards } from "@/lib/fsrs";
import { speakPhrase } from "@/lib/speech";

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
      ? trackedCards.slice(0, 4).map((c) => items.find((i) => i.id === c.itemId)).filter(Boolean)
      : items.slice(0, 4)
  ).map((item) => ({
    text: item![register].text,
    romanization: item![register].romanization,
    meaning: item!.englishMeaning,
  }));

  async function generateStory() {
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
    <div className="space-y-5">
      <div className="lingolo-card rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-extrabold text-violet-800">
              <Brain className="h-3.5 w-3.5" /> FSRS Memory Science Engine
            </div>
            <h2 className="mt-2 text-2xl font-black">
              Story-Powered Spaced Repetition
            </h2>
            <p className="mt-1 max-w-2xl text-sm opacity-75">
              Instead of boring flashcard drills, Lingolo tracks your exact forgetting curve for each{" "}
              <strong>{language.name}</strong> word and weaves your due words into a voiced 60-second mini-story!
            </p>
          </div>
          <button
            type="button"
            onClick={generateStory}
            disabled={loading}
            className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-3 text-sm font-extrabold text-white"
          >
            <BookOpen className="h-4 w-4" />
            {loading ? "Weaving Story..." : "Generate My Review Story"}
          </button>
        </div>

        {/* FSRS Memory Cards Grid */}
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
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
                onClick={() => speakPhrase({ text: item[register].text, accent })}
                className="rounded-2xl border p-3 text-left transition hover:border-violet-400 lingolo-muted"
                style={{ borderColor: "var(--border-soft)" }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold">{item[register].text}</span>
                  <Volume2 className="h-3.5 w-3.5 opacity-60" />
                </div>
                <div className="text-[11px] opacity-70">{item.englishMeaning}</div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-teal-400"
                    style={{ width: `${Math.max(8, mastery)}%` }}
                  />
                </div>
                <div className="mt-1 flex justify-between text-[10px] font-bold opacity-65">
                  <span>{card ? `Retention ${retention}%` : "New word"}</span>
                  <span>{card ? `${card.stability}d stability` : "Ready"}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Generated Interactive Voiced Mini-Story */}
      {story && (
        <div className="lingolo-card rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-extrabold uppercase text-orange-600">
                Personalized {language.name} Mini-Story
              </span>
              <h3 className="text-xl font-black">{story.title}</h3>
            </div>
            <button
              type="button"
              onClick={() =>
                speakPhrase({
                  text: story.lines.map((l) => l.target).join(" "),
                  accent,
                })
              }
              className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl bg-orange-500 px-4 py-2 text-xs font-extrabold text-white"
            >
              <Volume2 className="h-4 w-4" /> Listen to Full Story
            </button>
          </div>

          <div className="space-y-2.5">
            {story.lines.map((line, i) => (
              <div
                key={i}
                className="flex items-start justify-between gap-3 rounded-2xl lingolo-muted p-4"
              >
                <div>
                  <div className="text-lg font-extrabold">{line.target}</div>
                  {showBridge && (
                    <div className="text-xs font-bold text-teal-700 dark:text-teal-300">
                      {line.romanization}
                    </div>
                  )}
                  <div className="mt-0.5 text-xs opacity-75">“{line.gloss}”</div>
                </div>
                <button
                  type="button"
                  onClick={() => speakPhrase({ text: line.target, accent })}
                  className="shrink-0 rounded-xl bg-white p-2 text-orange-600 shadow-sm dark:bg-slate-800"
                  aria-label="Play story line"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border-2 border-violet-200 bg-violet-50/70 p-4 dark:border-violet-800 dark:bg-violet-950/30">
            <div className="text-sm font-black">
              <Sparkles className="mr-1 inline h-4 w-4 text-violet-600" />
              {story.question}
            </div>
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
                      if (isRight) onStoryCompleted(story.title);
                    }}
                    className={`btn-tactile rounded-2xl border-2 p-3 text-left text-xs font-extrabold ${
                      picked && isRight
                        ? "border-emerald-500 bg-emerald-100 text-emerald-950"
                        : picked && !isRight
                        ? "border-amber-400 bg-amber-100 text-amber-950"
                        : "lingolo-card hover:border-violet-400"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {pickedOption === story.correctIndex && (
              <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-black text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Awesome comprehension! Your FSRS memory stability just grew stronger!
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
