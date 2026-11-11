import { describe, expect, it } from "vitest";
import { recordLessonSegment, repairLessonLog, type LessonLogEntry } from "./lessonLog";

describe("lesson log", () => {
  it("adds elapsed segment time and completion status for the same learner, level, and day", () => {
    let entries: LessonLogEntry[] = [];
    entries = recordLessonSegment(entries, { learnerId: "a", levelNumber: 1, day: "2026-11-11", segment: "text", elapsedSeconds: 11 });
    entries = recordLessonSegment(entries, { learnerId: "a", levelNumber: 1, day: "2026-11-11", segment: "text", elapsedSeconds: 4, completed: true });
    expect(entries).toEqual([{ learnerId: "a", levelNumber: 1, day: "2026-11-11", segments: { text: 15 }, completed: true }]);
  });

  it("salvages valid rows and retains at most the latest 120", () => {
    const source = Array.from({ length: 121 }, (_, index) => ({ learnerId: "a", levelNumber: index + 1, day: "2026-11-11", segments: {}, completed: false }));
    const repaired = repairLessonLog([...source, { broken: true }]);
    expect(repaired.repaired).toBe(true);
    expect(repaired.entries).toHaveLength(120);
    expect(repaired.entries[0].levelNumber).toBe(2);
  });
});
