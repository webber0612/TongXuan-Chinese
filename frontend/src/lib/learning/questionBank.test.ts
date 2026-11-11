import { describe, expect, it } from "vitest";
import { BOOK1_LEVELS } from "../../data/book1";
import { createLearningQuestion, createLessonCheckQuestions, createStageQuestionPaper, type LearningQuestionItem } from "./questionBank";

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 0x1_0000_0000; };
}

function itemsThrough(levelNumber: number): LearningQuestionItem[] {
  return BOOK1_LEVELS.filter((level) => level.type === "lesson" && level.levelNumber <= levelNumber).flatMap((level) => [
    ...level.characters.map((character) => ({ item: character.char, kind: "character" as const, levelNumber: level.levelNumber, simplified: character.charHans, pinyin: character.pinyin, zhuyin: `${character.zhuyin}${character.zhuyinTone}` })),
    ...level.vocabulary.map((word) => ({ item: word.word, kind: "word" as const, levelNumber: level.levelNumber, exampleSentence: word.exampleSentence })),
  ]);
}

describe("learning question bank", () => {
  it("builds listen-char, character-reading, cloze, and listen-word questions with matching targets", () => {
    const learned = itemsThrough(1);
    const you = learned.find((item) => item.item === "你")!;
    const good = learned.find((item) => item.item === "好")!;
    const word = learned.find((item) => item.kind === "word")!;
    const cases = [
      { target: { ...you, ability: "listen" as const }, courses: BOOK1_LEVELS },
      { target: { ...you, ability: "recognize" as const }, courses: [] },
      { target: { ...good, ability: "recognize" as const }, courses: BOOK1_LEVELS },
      { target: { ...word, ability: "listen" as const }, courses: BOOK1_LEVELS },
    ];
    const questions = cases.map(({ target, courses }) => createLearningQuestion({ target, learnedItems: learned, courses, phoneticAssist: "zhuyin", random: seeded(10) }));
    expect(questions.map((question) => question.type)).toEqual(["listen-char", "char-reading", "cloze-sentence", "listen-word"]);
    for (const question of questions) {
      const correct = question.options.filter((option) => option.isCorrect);
      expect(correct).toHaveLength(1);
      if (question.type !== "char-reading") expect(correct[0].text).toBe(question.learningTarget?.item);
      expect(question.learningTarget?.ability).toBeDefined();
      expect(new Set(question.options.map((option) => option.text)).size).toBe(question.options.length);
      expect(question.options.every((option) => learned.some((item) => item.item === option.text) || question.type === "char-reading")).toBe(true);
    }
    expect(questions[0].options).toHaveLength(4);
    expect(questions[3].learningTarget).toMatchObject({ item: word.item, ability: "listen", kind: "word" });
  });

  it("uses only one phonetic notation and reproduces option order from a fixed seed", () => {
    const learned = itemsThrough(1);
    const target = learned.find((item) => item.item === "好")!;
    const input = { target: { ...target, ability: "recognize" as const }, learnedItems: learned, courses: [], phoneticAssist: "pinyin" as const };
    const first = createLearningQuestion({ ...input, random: seeded(42) });
    const again = createLearningQuestion({ ...input, random: seeded(42) });
    expect(first.options).toEqual(again.options);
    expect(first.type).toBe("char-reading");
    expect(first.options.every((option) => /[a-zāáǎàōóǒò]/i.test(option.text))).toBe(true);
    expect(first.options.some((option) => /ㄅ|ㄆ|ㄇ/.test(option.text))).toBe(false);
    const zhuyin = createLearningQuestion({ ...input, phoneticAssist: "zhuyin", random: seeded(42) });
    expect(zhuyin.options.every((option) => /ㄅ|ㄆ|ㄇ|ㄋ|ㄏ/.test(option.text))).toBe(true);
  });

  it("generates a non-empty check for all eight authored lessons", () => {
    const lessons = BOOK1_LEVELS.filter((level) => level.type === "lesson" && level.levelNumber <= 10);
    expect(lessons).toHaveLength(8);
    for (const level of lessons) {
      const learned = itemsThrough(level.levelNumber);
      const characters = learned.filter((item) => item.levelNumber === level.levelNumber && item.kind === "character");
      const questions = createLessonCheckQuestions(characters, learned, BOOK1_LEVELS, "zhuyin", seeded(level.levelNumber));
      expect(questions.length).toBeGreaterThan(0);
      expect(questions.every((question) => question.options.length >= 2 && question.options.some((option) => option.isCorrect))).toBe(true);
      expect(questions.every((question) => question.type !== "stroke-count")).toBe(true);
    }
  });

  it("builds a stage question paper capped at twenty questions with alternating abilities", () => {
    const paper = createStageQuestionPaper(BOOK1_LEVELS, BOOK1_LEVELS[4].quizScope || [], "zhuyin", seeded(7));
    expect(paper).toHaveLength(20);
    expect(paper.map((question) => question.learningTarget?.ability).slice(0, 4)).toEqual(["recognize", "listen", "recognize", "listen"]);
    expect(paper.every((question) => question.options.some((option) => option.isCorrect))).toBe(true);
  });
});
