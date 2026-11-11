import { describe, expect, it } from "vitest";
import { recordSkillAttempt, repairSkillRecords, seedWritingSkillRecords, skillRecordKey, type SkillRecords } from "./skillRecords";

const empty: SkillRecords = {};
const input = (n: number, correct = n % 2 === 0) => ({ learnerId: "learner-1", item: "你", ability: "listen" as const, correct, at: `2026-11-01T00:${String(n).padStart(2, "0")}:00.000Z`, day: "2026-11-01", kind: "character" as const });

describe("skill records", () => {
  it("records attempts, totals, day fields, and only the latest ten attempts", () => {
    let records = empty;
    for (let index = 0; index < 12; index += 1) records = recordSkillAttempt(records, input(index));
    const item = records[skillRecordKey("learner-1", "你", "listen")];
    expect(item).toMatchObject({ totalAttempts: 12, totalCorrect: 6, firstLearnedDay: "2026-11-01", dueDay: "2026-11-01" });
    expect(item.attempts).toHaveLength(10);
    expect(item.attempts[0].at).toBe(input(2).at);
  });

  it("keeps writing records limited to writable characters and repairs records independently", () => {
    expect(recordSkillAttempt(empty, { ...input(1), ability: "write", kind: "word", writeEnabled: true })).toBe(empty);
    expect(recordSkillAttempt(empty, { ...input(1), ability: "write", writeEnabled: false })).toBe(empty);
    const valid = recordSkillAttempt(empty, { ...input(1), ability: "recognize" });
    const repaired = repairSkillRecords({ ...valid, bad: { learnerId: "", item: "好", ability: "write" } });
    expect(Object.keys(repaired.records)).toEqual([skillRecordKey("learner-1", "你", "recognize")]);
    expect(repaired.discarded).toEqual(["bad"]);
  });

  it("seeds a mastered legacy handwriting item as one correct attempt", () => {
    const seeded = seedWritingSkillRecords({ "learner-1::好::trad": { guidedSuccesses: 2, reducedHintSuccesses: 1, independentSuccesses: 1, mastered: true } }, "2026-11-01", "2026-11-02", "2026-11-01T12:00:00.000Z");
    expect(seeded[skillRecordKey("learner-1", "好", "write")]).toMatchObject({ totalAttempts: 4, totalCorrect: 4, attempts: [{ correct: true }], dueDay: "2026-11-02" });
    const legacyMastered = seedWritingSkillRecords({ "learner-1::他::trad": { mastered: true } }, "2026-11-01", "2026-11-02", "2026-11-01T12:00:00.000Z");
    expect(legacyMastered[skillRecordKey("learner-1", "他", "write")].totalCorrect).toBe(1);
  });
});
