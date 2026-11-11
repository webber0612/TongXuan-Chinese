export type LessonSegments = Partial<Record<"review" | "text" | "chars" | "check", number>>;
export type LessonLogEntry = {
  learnerId: string;
  levelNumber: number;
  day: string;
  segments: LessonSegments;
  completed: boolean;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const SEGMENTS = new Set(["review", "text", "chars", "check"]);
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

export function repairLessonLog(value: unknown): { entries: LessonLogEntry[]; repaired: boolean } {
  if (!Array.isArray(value)) return { entries: [], repaired: true };
  let repaired = false;
  const entries = value.flatMap((raw) => {
    if (!object(raw) || typeof raw.learnerId !== "string" || !raw.learnerId || !Number.isInteger(raw.levelNumber) || !Number.isInteger(raw.levelNumber as number) || (raw.levelNumber as number) < 1 || typeof raw.day !== "string" || !DAY.test(raw.day) || typeof raw.completed !== "boolean" || !object(raw.segments)) {
      repaired = true;
      return [];
    }
    const segments = Object.fromEntries(Object.entries(raw.segments).flatMap(([key, seconds]) => {
      if (!SEGMENTS.has(key) || typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) { repaired = true; return []; }
      return [[key, Math.floor(seconds)]];
    })) as LessonSegments;
    if (Object.keys(raw.segments).length !== Object.keys(segments).length) repaired = true;
    return [{ learnerId: raw.learnerId, levelNumber: raw.levelNumber as number, day: raw.day, segments, completed: raw.completed }];
  });
  return { entries: entries.slice(-120), repaired };
}

export function recordLessonSegment(
  entries: readonly LessonLogEntry[],
  input: { learnerId: string; levelNumber: number; day: string; segment: keyof LessonSegments; elapsedSeconds: number; completed?: boolean },
): LessonLogEntry[] {
  const elapsed = Number.isFinite(input.elapsedSeconds) ? Math.max(0, Math.floor(input.elapsedSeconds)) : 0;
  const index = entries.findIndex((entry) => entry.learnerId === input.learnerId && entry.levelNumber === input.levelNumber && entry.day === input.day);
  const previous = index >= 0 ? entries[index] : null;
  const next: LessonLogEntry = {
    learnerId: input.learnerId, levelNumber: input.levelNumber, day: input.day,
    segments: { ...previous?.segments, [input.segment]: (previous?.segments[input.segment] || 0) + elapsed },
    completed: input.completed ?? previous?.completed ?? false,
  };
  const updated = entries.filter((_, entryIndex) => entryIndex !== index).concat(next);
  return updated.slice(-120);
}
