import type { CourseLevel, QuizOption, QuizQuestionItem } from "../../data/learningPathData";
import type { PhoneticAssist } from "../../features/childPortal/types";
import { toneOptions } from "../tones";
import { shuffle } from "./shuffle";
import type { SkillItemKind } from "./skillRecords";
export type QuestionAbility = "recognize" | "listen";

export type LearningQuestionItem = {
  item: string;
  kind: SkillItemKind;
  levelNumber: number;
  simplified?: string;
  zhuyin?: string;
  pinyin?: string;
  exampleSentence?: string;
};

export type QuestionBankInput = {
  target: LearningQuestionItem & { ability: QuestionAbility };
  learnedItems: readonly LearningQuestionItem[];
  courses: readonly CourseLevel[];
  phoneticAssist: PhoneticAssist;
  random: () => number;
  optionCount?: number;
};

type Kind = "listen-char" | "char-reading" | "cloze-sentence" | "listen-word";

function optionsFor(target: LearningQuestionItem, learned: readonly LearningQuestionItem[], random: () => number, optionCount = 4): QuizOption[] {
  const pool = [...new Map([...learned, target].filter((item) => item.kind === target.kind).map((item) => [item.item, item])).values()];
  const ordered = [target, ...pool.filter((item) => item.item !== target.item).sort((a, b) => Number(b.levelNumber === target.levelNumber) - Number(a.levelNumber === target.levelNumber) || a.levelNumber - b.levelNumber)];
  const unique = [...new Set(ordered.map((item) => item.item))].slice(0, Math.max(2, Math.min(4, optionCount)));
  return shuffle(unique, random).map((text) => ({ text, isCorrect: text === target.item }));
}

function clozeSource(target: LearningQuestionItem, courses: readonly CourseLevel[]): string | null {
  if (target.kind === "word" && target.exampleSentence?.includes(target.item)) return target.exampleSentence.replace(target.item, "＿＿");
  const questions = courses.filter((level) => level.levelNumber <= target.levelNumber).flatMap((level) => level.quizQuestions || []);
  const existing = questions.find((question) => question.type === "cloze-sentence" && question.options.some((option) => option.isCorrect && option.text === target.item));
  if (!existing) return null;
  return existing.prompt.replace(/^.*?　/, "");
}

function questionKind(input: QuestionBankInput): Kind {
  const { target } = input;
  if (target.kind === "word") return target.ability === "listen" ? "listen-word" : "cloze-sentence";
  if (target.ability === "listen") return "listen-char";
  if (target.ability === "recognize") return clozeSource(target, input.courses) ? "cloze-sentence" : "char-reading";
  return "char-reading";
}

function toneQuestion(input: QuestionBankInput, id: string): QuizQuestionItem {
  const { target, phoneticAssist, random } = input;
  const readings = toneOptions(target.pinyin || "", target.zhuyin || "");
  const usePinyin = phoneticAssist === "pinyin";
  return {
    id, type: "char-reading", title: "", prompt: "", titleKey: "questionCharReadingTitle", promptKey: "questionCharReadingPrompt",
    speechKey: "questionCharReadingSpeech", promptValues: { item: target.item },
    options: shuffle(readings, random).map((reading) => ({ text: usePinyin ? reading.pinyin : reading.zhuyin, isCorrect: reading.correct })),
    explanation: "", learningTarget: { item: target.item, ability: "recognize", kind: "character" },
  };
}

/** Pure question builder: candidate content, notation preference, and randomness are explicit inputs. */
export function createLearningQuestion(input: QuestionBankInput): QuizQuestionItem {
  const { target, learnedItems, courses, random } = input;
  const id = `learning-${target.levelNumber}-${target.kind}-${target.item}-${target.ability}`;
  const kind = questionKind(input);
  if (kind === "char-reading") return toneQuestion(input, id);
  const options = optionsFor(target, learnedItems, random, input.optionCount);
  const common = { id, options, explanation: "", learningTarget: { item: target.item, ability: target.ability, kind: target.kind } };
  if (kind === "listen-char") return { ...common, type: kind, title: "", prompt: "", titleKey: "questionListenCharTitle", promptKey: "questionListenCharPrompt", speechKey: "questionListenCharSpeech", audioText: target.item };
  if (kind === "listen-word") return { ...common, type: kind, title: "", prompt: "", titleKey: "questionListenWordTitle", promptKey: "questionListenWordPrompt", speechKey: "questionListenWordSpeech", audioText: target.item };
  const sentence = clozeSource(target, courses) || "＿＿";
  return { ...common, type: kind, title: "", prompt: "", titleKey: "questionClozeTitle", promptKey: "questionClozePrompt", speechKey: "questionClozeSpeech", promptValues: { sentence } };
}

/** Creates a first-attempt check with recognition and listening alternating for new characters. */
export function createLessonCheckQuestions(
  characters: readonly LearningQuestionItem[], learnedItems: readonly LearningQuestionItem[], courses: readonly CourseLevel[], phoneticAssist: PhoneticAssist, random: () => number,
): QuizQuestionItem[] {
  return characters.map((character, index) => createLearningQuestion({
    target: { ...character, ability: index % 2 === 0 ? "recognize" : "listen" },
    learnedItems, courses, phoneticAssist, random,
  }));
}

/** Builds a bounded stage paper from the authored lesson scope, alternating abilities. */
export function createStageQuestionPaper(
  courses: readonly CourseLevel[], levelNumbers: readonly number[], phoneticAssist: PhoneticAssist, random: () => number, maxQuestions = 20,
): QuizQuestionItem[] {
  const scope = new Set(levelNumbers);
  const stageLessons = courses.filter((level) => level.type === "lesson" && scope.has(level.levelNumber));
  const maxLevel = Math.max(0, ...levelNumbers);
  const learnedItems: LearningQuestionItem[] = courses.filter((level) => level.type === "lesson" && level.levelNumber <= maxLevel).flatMap((level) => [
    ...level.characters.map((character) => ({ item: character.char, kind: "character" as const, levelNumber: level.levelNumber, simplified: character.charHans, pinyin: character.pinyin, zhuyin: `${character.zhuyin}${character.zhuyinTone}` })),
    ...level.vocabulary.map((word) => ({ item: word.word, kind: "word" as const, levelNumber: level.levelNumber, exampleSentence: word.exampleSentence })),
  ]);
  const targets = stageLessons.flatMap((level) => level.characters.map((character) => ({
    item: character.char, kind: "character" as const, levelNumber: level.levelNumber, simplified: character.charHans,
    pinyin: character.pinyin, zhuyin: `${character.zhuyin}${character.zhuyinTone}`,
  }))).slice(0, Math.max(0, maxQuestions));
  return targets.map((target, index) => createLearningQuestion({
    target: { ...target, ability: index % 2 === 0 ? "recognize" : "listen" },
    learnedItems, courses, phoneticAssist, random,
  }));
}
