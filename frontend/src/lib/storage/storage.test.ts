// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { EMPTY_WRITING_PROGRESS } from "../adaptiveWriting";
import { appStorage, getLearners, getLessonLog, getSkillRecords, getWritingProgress, migrate, SCHEMA_VERSION, setLearners, setLessonLog, setSkillRecords, setWritingProgress, STORAGE_ERROR_KEY } from "./index";
import { skillRecordKey } from "../learning/skillRecords";

const learner = {
  id: "child-1", name: "小安", avatar: "🐼", scriptMode: "dual" as const,
  phoneticAssist: "zhuyin" as const, handMode: "right" as const,
  points: { coins: 7, stars: 3 }, levelsProgress: [], redemptions: [],
  totalMinutesLearned: 2, streakDays: 1,
  book1Progress: [{ levelNumber: 1, status: "completed" as const, completedAt: "2026-10-01", starsEarned: 3, score: 95, masteryStatus: "PRACTICED" as const, softUnlocked: true }],
};

beforeEach(() => localStorage.clear());

describe("versioned local storage", () => {
  it("backs up and migrates unversioned progress without changing balances", () => {
    localStorage.setItem("tongxuan_learners_list", JSON.stringify([learner]));
    localStorage.setItem("tongxuan_writing_progress_v2", JSON.stringify({ "child-1::你::trad": EMPTY_WRITING_PROGRESS }));
    migrate();
    expect(localStorage.getItem("tongxuan_schema_version")).toBe(String(SCHEMA_VERSION));
    expect(JSON.parse(localStorage.getItem("tongxuan_backup_0")!).tongxuan_learners_list).toBe(JSON.stringify([learner]));
    expect(getLearners()[0].points).toEqual({ coins: 7, stars: 3 });
    expect(getLearners()[0].book1Progress?.[0].updatedAt).toBeTruthy();
    expect(getWritingProgress()["child-1::你::trad"].updatedAt).toBeTruthy();
  });

  it("migrates schema v1 to v2 with a backup and an idempotent mastered-writing seed", () => {
    localStorage.setItem("tongxuan_schema_version", "1");
    localStorage.setItem("tongxuan_learners_list", JSON.stringify([learner]));
    localStorage.setItem("tongxuan_writing_progress_v2", JSON.stringify({ "child-1::你::trad": { guidedSuccesses: 2, reducedHintSuccesses: 1, independentSuccesses: 1, independentFailures: 0, mastered: true } }));
    migrate();
    const backup = localStorage.getItem("tongxuan_backup_1");
    expect(localStorage.getItem("tongxuan_schema_version")).toBe("2");
    expect(JSON.parse(backup!).tongxuan_writing_progress_v2).toContain("mastered");
    expect(getSkillRecords()[skillRecordKey("child-1", "你", "write")]).toMatchObject({ totalAttempts: 4, totalCorrect: 4, attempts: [{ correct: true }] });
    migrate();
    expect(localStorage.getItem("tongxuan_backup_1")).toBe(backup);
    expect(getSkillRecords()[skillRecordKey("child-1", "你", "write")].totalAttempts).toBe(4);
  });

  it("records malformed JSON and missing required fields without throwing", () => {
    localStorage.setItem("tongxuan_learners_list", "{broken");
    expect(getLearners()).toEqual([]);
    localStorage.setItem("tongxuan_learners_list", JSON.stringify([{ name: "missing id" }]));
    expect(getLearners()).toEqual([]);
    expect(JSON.parse(localStorage.getItem(STORAGE_ERROR_KEY)!)).toHaveLength(2);
  });

  it("repairs one incomplete level and preserves learner balances", () => {
    const incomplete = structuredClone(learner) as typeof learner;
    delete (incomplete.book1Progress[0] as { score?: number }).score;
    localStorage.setItem("tongxuan_learners_list", JSON.stringify([incomplete]));
    expect(getLearners()[0].points.coins).toBe(7);
    expect(getLearners()[0].book1Progress?.[0].score).toBeNull();
    expect(JSON.parse(localStorage.getItem(STORAGE_ERROR_KEY)!).length).toBeGreaterThan(0);
  });

  it("drops only a learner without an id and keeps the other learner", () => {
    localStorage.setItem("tongxuan_learners_list", JSON.stringify([learner, { name: "壞資料" }]));
    expect(getLearners().map((entry) => entry.id)).toEqual(["child-1"]);
  });

  it("repairs one writing record without dropping valid records", () => {
    localStorage.setItem("tongxuan_writing_progress_v2", JSON.stringify({ good: EMPTY_WRITING_PROGRESS, broken: { mastered: true } }));
    expect(Object.keys(getWritingProgress())).toEqual(["good", "broken"]);
    expect(getWritingProgress().broken.guidedSuccesses).toBe(0);
  });

  it("backs up an unreadable old value before replacing it", () => {
    localStorage.setItem("tongxuan_learners_list", "{broken");
    setLearners([learner]);
    expect(localStorage.getItem("tongxuan_backup_unreadable_tongxuan_learners_list")).toBe("{broken");
    expect(getLearners()[0].id).toBe("child-1");
  });

  it("is idempotent and only stamps changed learner and writing records", () => {
    localStorage.setItem("tongxuan_learners_list", JSON.stringify([learner]));
    migrate();
    const once = localStorage.getItem("tongxuan_learners_list");
    const backup = localStorage.getItem("tongxuan_backup_0");
    migrate();
    expect(JSON.parse(localStorage.getItem("tongxuan_learners_list")!)).toEqual(JSON.parse(once!));
    expect(localStorage.getItem("tongxuan_backup_0")).toBe(backup);
    setLearners(getLearners());
    expect(JSON.parse(localStorage.getItem("tongxuan_learners_list")!)).toEqual(JSON.parse(once!));
    setLearners([{ ...getLearners()[0], points: { coins: 8, stars: 3 } }]);
    expect(getLearners()[0].points.coins).toBe(8);
    setWritingProgress({ a: EMPTY_WRITING_PROGRESS });
    const first = getWritingProgress().a.updatedAt;
    setWritingProgress(getWritingProgress());
    expect(getWritingProgress().a.updatedAt).toBe(first);
    expect(appStorage.getItem("tongxuan_voice_guide")).toBeNull();
  });

  it("keeps the learner when a lesson has a wrong-typed field", () => {
    const odd = structuredClone(learner) as unknown as { book1Progress: Array<Record<string, unknown>> };
    odd.book1Progress.push({ levelNumber: "2", status: "current", starsEarned: "1", score: 0, completedAt: null });
    odd.book1Progress.push({ status: "locked" });
    localStorage.setItem("tongxuan_learners_list", JSON.stringify([odd]));
    const [kept] = getLearners();
    expect(kept.points.coins).toBe(7);
    expect(kept.book1Progress?.map((entry) => [entry.levelNumber, entry.starsEarned, entry.score])).toEqual([[1, 3, 95], [2, 1, 0]]);
  });

  it("keeps other writing records when one has wrong-typed fields", () => {
    localStorage.setItem("tongxuan_writing_progress_v2", JSON.stringify({ good: EMPTY_WRITING_PROGRESS, odd: { guidedSuccesses: "2", mastered: "true" } }));
    const progress = getWritingProgress();
    expect(Object.keys(progress)).toEqual(["good", "odd"]);
    expect(progress.odd.guidedSuccesses).toBe(2);
    expect(progress.odd.mastered).toBe(true);
  });

  it("backs up the original text before writing a repaired copy", () => {
    const original = JSON.stringify([learner, { name: "no id" }]);
    localStorage.setItem("tongxuan_learners_list", original);
    getLearners();
    expect(localStorage.getItem("tongxuan_backup_repaired_tongxuan_learners_list")).toBe(original);
  });

  it("repairs malformed skill records and lesson log entries individually", () => {
    localStorage.setItem("tongxuan_skill_records", JSON.stringify({
      "child-1::你::listen": { learnerId: "child-1", item: "你", ability: "listen", attempts: [], totalAttempts: 0, totalCorrect: 0, intervalIndex: 0, dueDay: "2026-11-01", firstLearnedDay: "2026-11-01", updatedAt: "2026-11-01T00:00:00Z" },
      broken: { learnerId: "", item: "壞", ability: "write" },
    }));
    expect(Object.keys(getSkillRecords())).toEqual(["child-1::你::listen"]);
    localStorage.setItem("tongxuan_lesson_log", JSON.stringify([
      { learnerId: "child-1", levelNumber: 1, day: "2026-11-01", segments: { text: 20 }, completed: false },
      { learnerId: "", levelNumber: 0, day: "bad", segments: {}, completed: false },
    ]));
    expect(getLessonLog()).toHaveLength(1);
    setSkillRecords({});
    setLessonLog([]);
    expect(getSkillRecords()).toEqual({});
    expect(getLessonLog()).toEqual([]);
  });
});
