import { describe, expect, it } from "vitest";
import { addCalendarDays, masteryLevel, recordScheduledAttempt, REVIEW_INTERVALS, scheduleReviewResult, selectDueReviewItems } from "./reviewScheduler";
import type { SkillRecord } from "./skillRecords";

const record = (overrides: Partial<SkillRecord> = {}): SkillRecord => ({ learnerId: "kid", item: "你", ability: "recognize", attempts: [{ correct: true, at: "2026-01-01T00:00:00.000Z" }], totalAttempts: 2, totalCorrect: 2, intervalIndex: 0, dueDay: "2026-01-01", firstLearnedDay: "2025-12-30", updatedAt: "2026-01-01T00:00:00.000Z", ...overrides });

describe("review scheduler", () => {
  it("schedules new work for tomorrow, advances successful intervals, resets misses, and caps at 30 days", () => {
    const first = scheduleReviewResult(record({ totalAttempts: 1 }), true, "2026-01-31", true);
    expect(first.dueDay).toBe("2026-02-01");
    let next = record({ intervalIndex: 0 });
    next = scheduleReviewResult(next, true, "2026-01-31");
    expect(next).toMatchObject({ intervalIndex: 1, dueDay: "2026-02-03" });
    next = scheduleReviewResult(next, false, "2026-02-03");
    expect(next).toMatchObject({ intervalIndex: 0, dueDay: "2026-02-04" });
    for (let index = 0; index < 8; index += 1) next = scheduleReviewResult(next, true, "2026-02-04");
    expect(next.intervalIndex).toBe(REVIEW_INTERVALS.length - 1);
    expect(next.dueDay).toBe("2026-03-06");
  });

  it("classifies all four mastery states", () => {
    expect(masteryLevel(record({ totalAttempts: 1, firstLearnedDay: "2026-01-01" }), "2026-01-01")).toBe("new");
    expect(masteryLevel(record({ attempts: [{ correct: true, at: "a" }, { correct: false, at: "b" }, { correct: true, at: "c" }, { correct: false, at: "d" }, { correct: true, at: "e" }] }), "2026-01-02")).toBe("needs_help");
    expect(masteryLevel(record({ intervalIndex: 4 }), "2026-01-02")).toBe("mastered");
    expect(masteryLevel(record(), "2026-01-02")).toBe("practicing");
  });

  it("applies new-learning and review dates consistently through the shared attempt helper", () => {
    let records = recordScheduledAttempt({}, { learnerId: "kid", item: "你", ability: "listen", kind: "character", correct: true, at: "2026-02-01T10:00:00.000Z", day: "2026-02-01" });
    expect(records["kid::你::listen"].dueDay).toBe("2026-02-02");
    records = recordScheduledAttempt(records, { learnerId: "kid", item: "你", ability: "listen", kind: "character", correct: true, at: "2026-02-01T10:05:00.000Z", day: "2026-02-01" });
    expect(records["kid::你::listen"]).toMatchObject({ intervalIndex: 0, dueDay: "2026-02-02", totalAttempts: 2 });
    records = recordScheduledAttempt(records, { learnerId: "kid", item: "你", ability: "listen", kind: "character", correct: true, at: "2026-02-02T10:00:00.000Z", day: "2026-02-02" });
    expect(records["kid::你::listen"]).toMatchObject({ intervalIndex: 1, dueDay: "2026-02-05", totalAttempts: 3 });
  });

  it("selects at most ten due earlier items in priority order and caps writing at two", () => {
    const catalog = Array.from({ length: 14 }, (_, index) => ({ learnerId: "kid", item: `字${index}`, ability: index < 5 ? "write" as const : "recognize" as const, kind: "character" as const, levelNumber: 1, writeEnabled: true }));
    const records = Object.fromEntries(catalog.map((candidate, index) => [`kid::${candidate.item}::${candidate.ability}`, record({ item: candidate.item, ability: candidate.ability, dueDay: "2026-01-01", attempts: [{ correct: index !== 5, at: `2026-01-${String(index + 1).padStart(2, "0")}T00:00:00.000Z` }, { correct: true, at: "2026-01-31T00:00:00.000Z" }] })]));
    records["kid::字5::recognize"] = record({ item: "字5", dueDay: "2026-01-01", attempts: [{ correct: false, at: "2026-01-01T00:00:00.000Z" }] });
    const selected = selectDueReviewItems(records, catalog, "kid", "2026-02-01", 2);
    expect(selected).toHaveLength(10);
    expect(selected[0].item).toBe("字5");
    expect(selected.filter((item) => item.ability === "write")).toHaveLength(2);
    expect(selectDueReviewItems(records, catalog, "kid", "2026-02-01", 1)).toEqual([]);
  });

  it("prioritizes a latest miss, then needs-help items, then the oldest due date", () => {
    const catalog = ["miss", "help", "old", "recent"].map((item) => ({ learnerId: "kid", item, ability: "recognize" as const, kind: "character" as const, levelNumber: 1 }));
    const records = {
      "kid::miss::recognize": record({ item: "miss", dueDay: "2026-01-20", attempts: [{ correct: false, at: "2026-02-01T00:00:00.000Z" }] }),
      "kid::help::recognize": record({ item: "help", dueDay: "2026-01-05", attempts: [{ correct: false, at: "2026-01-01T00:00:00.000Z" }, { correct: true, at: "2026-01-02T00:00:00.000Z" }, { correct: false, at: "2026-01-03T00:00:00.000Z" }, { correct: true, at: "2026-01-04T00:00:00.000Z" }, { correct: true, at: "2026-01-05T00:00:00.000Z" }] }),
      "kid::old::recognize": record({ item: "old", dueDay: "2026-01-01" }),
      "kid::recent::recognize": record({ item: "recent", dueDay: "2026-01-10" }),
    };
    expect(selectDueReviewItems(records, catalog, "kid", "2026-02-02", 2).map((item) => item.item)).toEqual(["miss", "help", "old", "recent"]);
  });

  it("keeps each day's review queue under ten while revisiting lesson-one characters three times in fourteen days", () => {
    let records: Record<string, SkillRecord> = {};
    const catalog: Array<{ learnerId: string; item: string; ability: "recognize"; kind: "character"; levelNumber: number }> = [];
    const reviewed = new Map<string, number>();
    const start = "2026-01-20";
    for (let lesson = 1; lesson <= 14; lesson += 1) {
      const today = addCalendarDays(start, lesson - 1);
      for (let index = 0; index < 6; index += 1) {
        const candidate = { learnerId: "kid", item: `L${lesson}C${index}`, ability: "recognize" as const, kind: "character" as const, levelNumber: lesson };
        catalog.push(candidate);
        const key = `kid::${candidate.item}::recognize`;
        if (!records[key]) records[key] = scheduleReviewResult(record({ item: candidate.item, intervalIndex: 0, totalAttempts: 1, firstLearnedDay: today, dueDay: today }), true, today, true);
      }
      const selected = selectDueReviewItems(records, catalog, "kid", today, lesson + 1);
      expect(selected.length).toBeLessThanOrEqual(10);
      for (const item of selected) {
        const key = `kid::${item.item}::${item.ability}`;
        reviewed.set(item.item, (reviewed.get(item.item) || 0) + 1);
        records[key] = scheduleReviewResult(records[key], true, today);
      }
    }
    expect(reviewed.get("L1C0")).toBeGreaterThanOrEqual(3);
  });

  it("handles month and year boundaries", () => {
    expect(addCalendarDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addCalendarDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});
