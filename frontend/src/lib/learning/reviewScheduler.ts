import { recordSkillAttempt, type SkillAbility, type SkillRecord, type SkillRecords } from "./skillRecords";

export const REVIEW_INTERVALS = [1, 3, 7, 14, 30] as const;
export type MasteryLevel = "needs_help" | "mastered" | "new" | "practicing";
export type ReviewCandidate = { learnerId: string; item: string; ability: SkillAbility; kind: "character" | "word"; levelNumber: number; writeEnabled?: boolean };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Calendar-day math uses UTC fields so local calendar days remain stable across DST boundaries. */
export function addCalendarDays(day: string, amount: number): string {
  if (!DAY.test(day) || !Number.isInteger(amount)) return day;
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function scheduleReviewResult(record: SkillRecord, correct: boolean, today: string, isFirstLearning = false): SkillRecord {
  if (!DAY.test(today)) return record;
  if (isFirstLearning) return { ...record, intervalIndex: 0, dueDay: addCalendarDays(today, 1) };
  const intervalIndex = correct ? Math.min(REVIEW_INTERVALS.length - 1, record.intervalIndex + 1) : 0;
  return { ...record, intervalIndex, dueDay: addCalendarDays(today, correct ? REVIEW_INTERVALS[intervalIndex] : 1) };
}

/** Records an attempt and applies the next due date using the same rules in every learning flow. */
export function recordScheduledAttempt(
  records: SkillRecords,
  input: Parameters<typeof recordSkillAttempt>[1],
): SkillRecords {
  const key = `${input.learnerId}::${input.item}::${input.ability}`;
  const previous = records[key];
  const next = recordSkillAttempt(records, input);
  if (next[key]) next[key] = scheduleReviewResult(next[key], input.correct, input.day, !previous || previous.firstLearnedDay === input.day);
  return next;
}

export function masteryLevel(record: SkillRecord, today: string): MasteryLevel {
  if (record.attempts.slice(-5).filter((attempt) => !attempt.correct).length >= 2) return "needs_help";
  if (record.intervalIndex >= 4 && record.attempts.at(-1)?.correct) return "mastered";
  if (record.totalAttempts === 1 && record.firstLearnedDay === today) return "new";
  return "practicing";
}

/** Earlier-lesson due work is ordered by latest miss, help status, then oldest due date. */
export function selectDueReviewItems(
  records: Readonly<Record<string, SkillRecord>>,
  catalog: readonly ReviewCandidate[],
  learnerId: string,
  today: string,
  currentLevelNumber: number,
  maxItems = 10,
): ReviewCandidate[] {
  const due = catalog.flatMap((candidate) => {
    if (candidate.learnerId !== learnerId || candidate.levelNumber >= currentLevelNumber || candidate.ability === "write" && !candidate.writeEnabled) return [];
    const record = records[`${learnerId}::${candidate.item}::${candidate.ability}`];
    if (!record || record.dueDay > today) return [];
    return [{ candidate, record, wrong: record.attempts.at(-1)?.correct === false, needsHelp: masteryLevel(record, today) === "needs_help" }];
  }).sort((a, b) => Number(b.wrong) - Number(a.wrong) || Number(b.needsHelp) - Number(a.needsHelp) || a.record.dueDay.localeCompare(b.record.dueDay) || a.candidate.levelNumber - b.candidate.levelNumber || a.candidate.item.localeCompare(b.candidate.item) || a.candidate.ability.localeCompare(b.candidate.ability));
  let writes = 0;
  const selected = [] as ReviewCandidate[];
  for (const entry of due) {
    if (entry.candidate.ability === "write" && writes >= 2) continue;
    selected.push(entry.candidate);
    if (entry.candidate.ability === "write") writes += 1;
    if (selected.length >= Math.max(0, maxItems)) break;
  }
  return selected;
}
