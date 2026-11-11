export type LessonSegment = "review" | "text" | "chars" | "check";
export type LessonSession = {
  learnerId: string;
  levelNumber: number;
  day: string;
  segment: LessonSegment;
  charIndex: number;
  heardLines: number[];
  textAcknowledged: boolean;
  heardCharacter: boolean;
  characterCheckCorrect: boolean;
  writeFailures: number;
  checkIndex: number;
  checkAnswers: Record<string, boolean>;
  elapsedSeconds: number;
  segmentSeconds: Partial<Record<LessonSegment, number>>;
  retryQuestionIds: string[];
  completed: boolean;
  reviewIndex: number;
  reviewQueueKeys: string[];
  reviewAnswers: Record<string, boolean>;
  reviewFirstAnswers: Record<string, boolean>;
};

const ORDER: LessonSegment[] = ["review", "text", "chars", "check"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function createLessonSession(learnerId: string, levelNumber: number, day: string): LessonSession {
  return { learnerId, levelNumber, day, segment: "review", charIndex: 0, heardLines: [], textAcknowledged: false, heardCharacter: false, characterCheckCorrect: false, writeFailures: 0, checkIndex: 0, checkAnswers: {}, elapsedSeconds: 0, segmentSeconds: {}, retryQuestionIds: [], completed: false, reviewIndex: 0, reviewQueueKeys: [], reviewAnswers: {}, reviewFirstAnswers: {} };
}

export function resumeLessonSession(value: unknown, learnerId: string, levelNumber: number, day: string): LessonSession {
  if (!value || typeof value !== "object") return createLessonSession(learnerId, levelNumber, day);
  const raw = value as Partial<LessonSession>;
  if (raw.learnerId !== learnerId || raw.levelNumber !== levelNumber || raw.day !== day || !DAY.test(day) || !ORDER.includes(raw.segment as LessonSegment)) return createLessonSession(learnerId, levelNumber, day);
  return {
    learnerId, levelNumber, day, segment: raw.segment as LessonSegment,
    charIndex: Number.isInteger(raw.charIndex) && Number(raw.charIndex) >= 0 ? Number(raw.charIndex) : 0,
    heardLines: Array.isArray(raw.heardLines) ? raw.heardLines.filter((n): n is number => Number.isInteger(n) && n >= 0) : [],
    textAcknowledged: raw.textAcknowledged === true, heardCharacter: raw.heardCharacter === true,
    characterCheckCorrect: raw.characterCheckCorrect === true, writeFailures: Math.max(0, Math.min(3, Number(raw.writeFailures) || 0)),
    checkIndex: Math.max(0, Number(raw.checkIndex) || 0), checkAnswers: raw.checkAnswers && typeof raw.checkAnswers === "object" ? raw.checkAnswers : {},
    elapsedSeconds: Math.max(0, Number(raw.elapsedSeconds) || 0), segmentSeconds: raw.segmentSeconds && typeof raw.segmentSeconds === "object" ? raw.segmentSeconds : {},
    retryQuestionIds: Array.isArray(raw.retryQuestionIds) ? raw.retryQuestionIds.filter((id): id is string => typeof id === "string") : [], completed: raw.completed === true,
    reviewIndex: Math.max(0, Number(raw.reviewIndex) || 0), reviewQueueKeys: Array.isArray(raw.reviewQueueKeys) ? raw.reviewQueueKeys.filter((id): id is string => typeof id === "string") : [],
    reviewAnswers: raw.reviewAnswers && typeof raw.reviewAnswers === "object" ? raw.reviewAnswers : {}, reviewFirstAnswers: raw.reviewFirstAnswers && typeof raw.reviewFirstAnswers === "object" ? raw.reviewFirstAnswers : {},
  };
}

export function canAdvanceLessonSession(session: LessonSession, input: { lineCount: number; characterCount: number; writeRequired: boolean }): boolean {
  if (session.segment === "review") return true;
  if (session.segment === "text") return session.heardLines.length >= input.lineCount && session.textAcknowledged;
  if (session.segment === "chars") return session.heardCharacter && session.characterCheckCorrect && (!input.writeRequired || session.writeFailures >= 3 || session.checkAnswers.write === true);
  return session.checkAnswers[String(session.checkIndex)] !== undefined;
}

export function advanceLessonSegment(session: LessonSession, input: { lineCount: number; characterCount: number; writeRequired: boolean }): LessonSession {
  if (!canAdvanceLessonSession(session, input)) return session;
  if (session.segment === "check") {
    return session.checkIndex + 1 < input.characterCount
      ? { ...session, checkIndex: session.checkIndex + 1 }
      : { ...session, completed: true };
  }
  const nextSegment = ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(session.segment) + 1)];
  if (session.segment === "chars" && session.charIndex + 1 < input.characterCount) {
    return { ...session, charIndex: session.charIndex + 1, heardCharacter: false, characterCheckCorrect: false, writeFailures: 0, checkAnswers: {} };
  }
  if (session.segment === "chars") return { ...session, segment: "check", checkIndex: 0 };
  return { ...session, segment: nextSegment, heardCharacter: false, characterCheckCorrect: false, writeFailures: 0 };
}

export function markLessonCharacterCheck(session: LessonSession, correct: boolean): LessonSession {
  return { ...session, characterCheckCorrect: correct };
}

export function recordLessonWritingFailure(session: LessonSession): LessonSession {
  return { ...session, writeFailures: Math.min(3, session.writeFailures + 1), ...(session.writeFailures >= 2 ? { checkAnswers: { ...session.checkAnswers, write: true } } : {}) };
}
