export type SkillAbility = "recognize" | "listen" | "write";
export type SkillItemKind = "character" | "word";
export type SkillAttempt = { correct: boolean; at: string };
export type SkillRecord = {
  learnerId: string;
  item: string;
  ability: SkillAbility;
  attempts: SkillAttempt[];
  totalAttempts: number;
  totalCorrect: number;
  intervalIndex: number;
  dueDay: string;
  firstLearnedDay: string;
  updatedAt: string;
};
export type SkillRecords = Record<string, SkillRecord>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ABILITIES = new Set<SkillAbility>(["recognize", "listen", "write"]);
const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const isDay = (value: unknown): value is string => typeof value === "string" && DAY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
const isIso = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));

export function skillRecordKey(learnerId: string, item: string, ability: SkillAbility): string {
  return `${learnerId}::${item}::${ability}`;
}

export function canTrackAbility(kind: SkillItemKind, ability: SkillAbility, writeEnabled = false): boolean {
  return ability !== "write" || kind === "character" && writeEnabled;
}

function normalizedAttempts(value: unknown): SkillAttempt[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((attempt) => isObject(attempt) && typeof attempt.correct === "boolean" && isIso(attempt.at)
    ? [{ correct: attempt.correct, at: attempt.at }] : []).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-10);
}

/** Repairs independently so a corrupt record never hides other learners or items. */
export function repairSkillRecords(value: unknown): { records: SkillRecords; repaired: string[]; discarded: string[] } {
  const records: SkillRecords = {};
  const repaired: string[] = [];
  const discarded: string[] = [];
  if (!isObject(value)) return { records, repaired, discarded: ["*"] };
  for (const [key, raw] of Object.entries(value)) {
    if (!isObject(raw) || typeof raw.learnerId !== "string" || !raw.learnerId || typeof raw.item !== "string" || !raw.item || !ABILITIES.has(raw.ability as SkillAbility)) {
      discarded.push(key);
      continue;
    }
    const attempts = normalizedAttempts(raw.attempts);
    const date = attempts.at(-1)?.at || (isIso(raw.updatedAt) ? raw.updatedAt : "1970-01-01T00:00:00.000Z");
    const day = (candidate: unknown, fallback: string) => isDay(candidate) ? candidate : fallback;
    const next: SkillRecord = {
      learnerId: raw.learnerId,
      item: raw.item,
      ability: raw.ability as SkillAbility,
      attempts,
      totalAttempts: Math.max(attempts.length, Math.floor(Number(raw.totalAttempts) || 0)),
      totalCorrect: Math.max(0, Math.min(Math.floor(Number(raw.totalCorrect) || 0), Math.floor(Number(raw.totalAttempts) || attempts.length))),
      intervalIndex: Math.max(0, Math.min(4, Math.floor(Number(raw.intervalIndex) || 0))),
      dueDay: day(raw.dueDay, date.slice(0, 10)),
      firstLearnedDay: day(raw.firstLearnedDay, date.slice(0, 10)),
      updatedAt: isIso(raw.updatedAt) ? raw.updatedAt : date,
    };
    const expectedKey = skillRecordKey(next.learnerId, next.item, next.ability);
    if (key !== expectedKey || JSON.stringify(raw) !== JSON.stringify(next)) repaired.push(key);
    records[expectedKey] = next;
  }
  return { records, repaired, discarded };
}

/** Records one first-attempt result. Date and local day are supplied by the caller. */
export function recordSkillAttempt(
  records: SkillRecords,
  input: { learnerId: string; item: string; ability: SkillAbility; correct: boolean; at: string; day: string; kind: SkillItemKind; writeEnabled?: boolean },
): SkillRecords {
  if (!input.learnerId || !input.item || !isIso(input.at) || !isDay(input.day) || !canTrackAbility(input.kind, input.ability, input.writeEnabled)) return records;
  const key = skillRecordKey(input.learnerId, input.item, input.ability);
  const previous = records[key];
  const attempts = [...(previous?.attempts || []), { correct: input.correct, at: input.at }].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-10);
  return {
    ...records,
    [key]: {
      learnerId: input.learnerId, item: input.item, ability: input.ability, attempts,
      totalAttempts: (previous?.totalAttempts || 0) + 1,
      totalCorrect: (previous?.totalCorrect || 0) + Number(input.correct),
      intervalIndex: previous?.intervalIndex || 0,
      dueDay: previous?.dueDay || input.day,
      firstLearnedDay: previous?.firstLearnedDay || input.day,
      updatedAt: input.at,
    },
  };
}

/** Seeds a single truthful sample plus known aggregate counts from legacy handwriting totals. */
export function seedWritingSkillRecords(
  writing: Record<string, { guidedSuccesses?: number; reducedHintSuccesses?: number; independentSuccesses?: number; independentFailures?: number; mastered?: boolean; updatedAt?: string }>,
  day: string,
  tomorrow: string,
  at: string,
): SkillRecords {
  const records: SkillRecords = {};
  for (const [legacyKey, progress] of Object.entries(writing)) {
    const [learnerId, item] = legacyKey.split("::");
    if (!learnerId || !item) continue;
    const correct = Number(progress.guidedSuccesses || 0) + Number(progress.reducedHintSuccesses || 0) + Number(progress.independentSuccesses || 0);
    const incorrect = Number(progress.independentFailures || 0);
    if (correct + incorrect === 0 && progress.mastered !== true) continue;
    const seedAt = isIso(progress.updatedAt) ? progress.updatedAt : at;
    const key = skillRecordKey(learnerId, item, "write");
    records[key] = {
      learnerId, item, ability: "write", attempts: [{ correct: progress.mastered === true, at: seedAt }],
      totalAttempts: Math.max(1, correct + incorrect), totalCorrect: Math.min(Math.max(1, correct + incorrect), Math.max(Number(progress.mastered === true), correct)),
      intervalIndex: 0, dueDay: tomorrow, firstLearnedDay: day, updatedAt: seedAt,
    };
  }
  return records;
}
