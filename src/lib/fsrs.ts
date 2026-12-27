import { FSRSCardState, LanguageCode } from "@/types/lingolo";

export type ReviewGrade = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Lightweight FSRS (Free Spaced Repetition Scheduler) implementation.
 * Tracks stability (days until 90% retrievability), difficulty (1-10),
 * and computed mastery percentage for each word, phrase, or script glyph.
 */
export function createInitialCard(
  language: LanguageCode,
  itemId: string
): FSRSCardState {
  const now = Date.now();
  return {
    itemId,
    language,
    stability: 0.4,
    difficulty: 5.0,
    reps: 0,
    lapses: 0,
    lastReviewedAt: now,
    dueAt: now,
    mastery: 12,
  };
}

export function computeRetrievability(
  card: FSRSCardState,
  now: number = Date.now()
): number {
  const elapsedDays = Math.max(0, (now - card.lastReviewedAt) / DAY_MS);
  if (card.stability <= 0) return 0;
  // FSRS power forgetting curve: R(t, S) = (1 + t / (9 * S))^-1
  return Math.pow(1 + elapsedDays / (9 * card.stability), -1);
}

export function reviewFSRSCard(
  existing: FSRSCardState | undefined,
  language: LanguageCode,
  itemId: string,
  grade: ReviewGrade,
  now: number = Date.now()
): FSRSCardState {
  const card = existing ?? createInitialCard(language, itemId);
  const r = computeRetrievability(card, now);

  let nextDifficulty = card.difficulty - 0.55 * (grade - 3);
  nextDifficulty = Math.min(10, Math.max(1, Number(nextDifficulty.toFixed(2))));

  let nextStability = card.stability;
  let nextLapses = card.lapses;

  if (grade === 1) {
    nextLapses += 1;
    nextStability = Math.max(0.25, card.stability * 0.45);
  } else if (card.reps === 0) {
    nextStability = grade === 2 ? 0.8 : grade === 3 ? 2.2 : 4.5;
  } else {
    const hardPenalty = grade === 2 ? 0.8 : 1;
    const easyBonus = grade === 4 ? 1.35 : 1;
    const growth =
      1 +
      Math.exp(1.1) *
        (11 - nextDifficulty) *
        Math.pow(card.stability, -0.15) *
        (Math.exp(0.9 * (1 - r)) - 1) *
        hardPenalty *
        easyBonus;
    nextStability = Math.min(365, Math.max(0.5, card.stability * growth));
  }

  const nextReps = card.reps + 1;
  const intervalDays = grade === 1 ? 0.05 : Math.max(0.25, nextStability);
  const dueAt = now + intervalDays * DAY_MS;

  const masteryDelta =
    grade === 1 ? -10 : grade === 2 ? 12 : grade === 3 ? 24 : 34;
  const mastery = Math.min(100, Math.max(10, card.mastery + masteryDelta));

  return {
    itemId,
    language,
    stability: Number(nextStability.toFixed(2)),
    difficulty: nextDifficulty,
    reps: nextReps,
    lapses: nextLapses,
    lastReviewedAt: now,
    dueAt,
    mastery,
  };
}

export function getDueCards(
  cards: Record<string, FSRSCardState>,
  language: LanguageCode,
  now: number = Date.now()
): FSRSCardState[] {
  return Object.values(cards)
    .filter((c) => c.language === language)
    .sort((a, b) => {
      const ra = computeRetrievability(a, now);
      const rb = computeRetrievability(b, now);
      return ra - rb;
    });
}
