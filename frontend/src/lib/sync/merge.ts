import type { ChildLearner } from "../../features/childPortal/types";
import type { LearnerLevelProgress } from "../../data/learningPathData";
import type { WritingProgress } from "../adaptiveWriting";
import { repairSkillRecords, type SkillRecords } from "../learning/skillRecords";
import { repairLessonLog, type LessonLogEntry } from "../learning/lessonLog";

const EPOCH = "1970-01-01T00:00:00.000Z";
type TimedLevel = LearnerLevelProgress & { updatedAt: string };
export type SyncedLearner = Omit<ChildLearner, "book1Progress" | "levelsProgress"> & {
  updatedAt: string;
  book1Progress?: TimedLevel[];
  levelsProgress: TimedLevel[];
};
export type SyncedWriting = WritingProgress & { updatedAt: string };

export type SyncPayload = {
  version: 3;
  schemaVersion: number;
  updatedAt: string;
  learners: SyncedLearner[];
  deletedLearnerIds: Record<string, string>;
  activeLearnerId: string;
  writingProgress: Record<string, SyncedWriting>;
  skillRecords: SkillRecords;
  lessonLog: LessonLogEntry[];
  rewardsCatalog: unknown;
  customRewardsCatalog: unknown;
  rewardsUpdatedAt: string;
  customRewardsUpdatedAt: string;
  displayLang: string;
  voiceGuide: boolean;
  preferencesUpdatedAt: string;
};

export type LegacySyncPayload = Partial<Omit<SyncPayload, "version" | "learners" | "writingProgress" | "skillRecords" | "lessonLog">> & {
  version: 1 | 2;
  updatedAt?: string;
  learners?: unknown[];
  writingProgress?: Record<string, unknown>;
  skillRecords?: unknown;
  lessonLog?: unknown;
};

type Input = SyncPayload | LegacySyncPayload;
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const time = (value: unknown, fallback = EPOCH): string => typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : fallback;
const later = (a: string, b: string): string => Date.parse(a) >= Date.parse(b) ? a : b;
const earlier = (a: string | null, b: string | null): string | null => a && b ? (Date.parse(a) <= Date.parse(b) ? a : b) : a || b;
const stable = (value: unknown): string => JSON.stringify(value) ?? "";
const pick = <T>(a: T, b: T, aTime: string, bTime: string): T => {
  const difference = Date.parse(aTime) - Date.parse(bTime);
  return difference > 0 ? a : difference < 0 ? b : stable(a) >= stable(b) ? a : b;
};
const pickPresent = (a: unknown, b: unknown, aTime: string, bTime: string): unknown => a === null ? b : b === null ? a : pick(a, b, aTime, bTime);
const rank = (status: string) => status === "completed" ? 2 : status === "current" ? 1 : 0;

function normalizeLevels(value: unknown, fallback: string): TimedLevel[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => object(item) && typeof item.levelNumber === "number").map((item) => ({
    ...item as unknown as LearnerLevelProgress,
    updatedAt: time(item.updatedAt, fallback),
  }));
}

function normalizeLearners(value: unknown, fallback: string): SyncedLearner[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => object(item) && typeof item.id === "string").map((item) => {
    const { book1Progress, levelsProgress, ...rest } = item as unknown as ChildLearner;
    return {
      ...rest,
      updatedAt: time((item as Record<string, unknown>).updatedAt, fallback),
      levelsProgress: normalizeLevels(levelsProgress, fallback),
      ...(book1Progress === undefined ? {} : { book1Progress: normalizeLevels(book1Progress, fallback) }),
    };
  });
}

/** Version 1 records gain the file timestamp only as a best-effort legacy fallback. */
export function normalizeSyncPayload(input: Input): SyncPayload {
  const fallback = time(input.updatedAt);
  const writingProgress: Record<string, SyncedWriting> = {};
  if (object(input.writingProgress)) {
    for (const [key, value] of Object.entries(input.writingProgress)) {
      if (object(value)) writingProgress[key] = { ...value as WritingProgress, updatedAt: time(value.updatedAt, fallback) };
    }
  }
  const deletedLearnerIds: Record<string, string> = {};
  if (object(input.deletedLearnerIds)) for (const [id, deletedAt] of Object.entries(input.deletedLearnerIds)) deletedLearnerIds[id] = time(deletedAt, fallback);
  const skillRecords = repairSkillRecords("skillRecords" in input ? input.skillRecords : {}).records;
  const lessonLog = repairLessonLog("lessonLog" in input ? input.lessonLog : []).entries;
  return {
    version: 3,
    schemaVersion: input.schemaVersion ?? 1,
    updatedAt: fallback,
    learners: normalizeLearners(input.learners, fallback),
    deletedLearnerIds,
    activeLearnerId: input.activeLearnerId || "",
    writingProgress,
    skillRecords,
    lessonLog,
    rewardsCatalog: input.rewardsCatalog ?? null,
    customRewardsCatalog: input.customRewardsCatalog ?? null,
    rewardsUpdatedAt: time(input.rewardsUpdatedAt, fallback),
    customRewardsUpdatedAt: time(input.customRewardsUpdatedAt, fallback),
    displayLang: input.displayLang || "zh-Hant",
    voiceGuide: input.voiceGuide === true,
    preferencesUpdatedAt: time(input.preferencesUpdatedAt, fallback),
  };
}

function mergeSkillRecords(a: SkillRecords, b: SkillRecords): SkillRecords {
  const result: SkillRecords = {};
  for (const key of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    const left = a[key];
    const right = b[key];
    if (!left || !right) { result[key] = left || right; continue; }
    const byTime = new Map<string, { correct: boolean; at: string }>();
    for (const attempt of [...left.attempts, ...right.attempts]) {
      const previous = byTime.get(attempt.at);
      if (!previous || stable(attempt) > stable(previous)) byTime.set(attempt.at, attempt);
    }
    const newer = Date.parse(left.updatedAt) > Date.parse(right.updatedAt) ? left
      : Date.parse(right.updatedAt) > Date.parse(left.updatedAt) ? right
      : stable(left) >= stable(right) ? left : right;
    result[key] = {
      ...newer,
      attempts: [...byTime.values()].sort((x, y) => Date.parse(x.at) - Date.parse(y.at)).slice(-10),
      totalAttempts: Math.max(left.totalAttempts, right.totalAttempts),
      totalCorrect: Math.max(left.totalCorrect, right.totalCorrect),
      firstLearnedDay: left.firstLearnedDay <= right.firstLearnedDay ? left.firstLearnedDay : right.firstLearnedDay,
      updatedAt: later(left.updatedAt, right.updatedAt),
    };
  }
  return result;
}

function mergeLessonLog(a: LessonLogEntry[], b: LessonLogEntry[]): LessonLogEntry[] {
  const byLessonDay = new Map<string, LessonLogEntry>();
  for (const entry of [...a, ...b]) {
    const key = `${entry.learnerId}::${entry.levelNumber}::${entry.day}`;
    const previous = byLessonDay.get(key);
    if (!previous || entry.completed && !previous.completed || entry.completed === previous.completed && stable(entry) > stable(previous)) byLessonDay.set(key, entry);
  }
  return [...byLessonDay.values()].sort((x, y) => x.day.localeCompare(y.day) || x.learnerId.localeCompare(y.learnerId) || x.levelNumber - y.levelNumber).slice(-120);
}

function mergeLevels(a: TimedLevel[], b: TimedLevel[]): TimedLevel[] {
  const byNumber = new Map<number, TimedLevel>();
  for (const item of [...a, ...b]) {
    const previous = byNumber.get(item.levelNumber);
    if (!previous) { byNumber.set(item.levelNumber, item); continue; }
    const stronger = rank(item.status) > rank(previous.status) ? item : rank(item.status) < rank(previous.status) ? previous : pick(previous, item, previous.updatedAt, item.updatedAt);
    byNumber.set(item.levelNumber, {
      ...stronger,
      status: stronger.status,
      starsEarned: Math.max(previous.starsEarned || 0, item.starsEarned || 0),
      score: previous.score === null ? item.score : item.score === null ? previous.score : Math.max(previous.score, item.score),
      completedAt: earlier(previous.completedAt, item.completedAt),
      softUnlocked: previous.softUnlocked || item.softUnlocked,
      updatedAt: later(previous.updatedAt, item.updatedAt),
    });
  }
  return [...byNumber.values()].sort((x, y) => x.levelNumber - y.levelNumber);
}

function mergeLearner(a: SyncedLearner, b: SyncedLearner): SyncedLearner {
  const base = pick(a, b, a.updatedAt, b.updatedAt);
  return {
    ...base,
    updatedAt: later(a.updatedAt, b.updatedAt),
    levelsProgress: mergeLevels(a.levelsProgress, b.levelsProgress),
    book1Progress: mergeLevels(a.book1Progress || [], b.book1Progress || []),
    // Balances are snapshots. Never add them; latest learner record wins.
    points: pick(a.points, b.points, a.updatedAt, b.updatedAt),
  };
}

/** Deterministic, side-effect-free merge of two device snapshots. */
export function mergeSyncPayloads(localInput: Input, remoteInput: Input): SyncPayload {
  const local = normalizeSyncPayload(localInput);
  const remote = normalizeSyncPayload(remoteInput);
  const deletedLearnerIds = { ...local.deletedLearnerIds };
  for (const [id, at] of Object.entries(remote.deletedLearnerIds)) deletedLearnerIds[id] = deletedLearnerIds[id] ? later(deletedLearnerIds[id], at) : at;
  const learnersById = new Map<string, SyncedLearner>();
  for (const learner of [...local.learners, ...remote.learners]) {
    const previous = learnersById.get(learner.id);
    learnersById.set(learner.id, previous ? mergeLearner(previous, learner) : learner);
  }
  const learners = [...learnersById.values()].filter((learner) => !deletedLearnerIds[learner.id] || Date.parse(deletedLearnerIds[learner.id]) <= Date.parse(learner.updatedAt)).sort((a, b) => a.id.localeCompare(b.id));
  const writingProgress = { ...local.writingProgress };
  for (const [key, value] of Object.entries(remote.writingProgress)) writingProgress[key] = writingProgress[key] ? pick(writingProgress[key], value, writingProgress[key].updatedAt, value.updatedAt) : value;
  const preference = pick(local, remote, local.preferencesUpdatedAt, remote.preferencesUpdatedAt);
  const preferredActive = pick(local, remote, local.updatedAt, remote.updatedAt).activeLearnerId;
  const activeLearnerId = learners.some((learner) => learner.id === preferredActive) ? preferredActive : learners[0]?.id || "";
  return {
    version: 3,
    schemaVersion: Math.max(local.schemaVersion, remote.schemaVersion),
    updatedAt: later(local.updatedAt, remote.updatedAt),
    learners,
    deletedLearnerIds,
    activeLearnerId,
    writingProgress: Object.fromEntries(Object.entries(writingProgress).sort(([a], [b]) => a.localeCompare(b))),
    skillRecords: mergeSkillRecords(local.skillRecords, remote.skillRecords),
    lessonLog: mergeLessonLog(local.lessonLog, remote.lessonLog),
    rewardsCatalog: pickPresent(local.rewardsCatalog, remote.rewardsCatalog, local.rewardsUpdatedAt, remote.rewardsUpdatedAt),
    customRewardsCatalog: pickPresent(local.customRewardsCatalog, remote.customRewardsCatalog, local.customRewardsUpdatedAt, remote.customRewardsUpdatedAt),
    rewardsUpdatedAt: later(local.rewardsUpdatedAt, remote.rewardsUpdatedAt),
    customRewardsUpdatedAt: later(local.customRewardsUpdatedAt, remote.customRewardsUpdatedAt),
    displayLang: preference.displayLang,
    voiceGuide: preference.voiceGuide,
    preferencesUpdatedAt: later(local.preferencesUpdatedAt, remote.preferencesUpdatedAt),
  };
}
