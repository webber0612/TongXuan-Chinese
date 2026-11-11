import { describe, expect, it } from "vitest";
import { advanceLessonSegment, canAdvanceLessonSession, createLessonSession, markLessonCharacterCheck, recordLessonWritingFailure, resumeLessonSession } from "./lessonSession";
import type { LessonSession } from "./lessonSession";

describe("lesson session state machine", () => {
  it("blocks text and character progression until their requirements are met", () => {
    let session = createLessonSession("kid", 1, "2026-11-11");
    session = advanceLessonSegment(session, { lineCount: 2, characterCount: 6, writeRequired: false });
    expect(session.segment).toBe("text");
    session = { ...session, segment: "text", heardLines: [0] };
    expect(canAdvanceLessonSession(session, { lineCount: 2, characterCount: 6, writeRequired: false })).toBe(false);
    session = { ...session, heardLines: [0, 1], textAcknowledged: true };
    expect(advanceLessonSegment(session, { lineCount: 2, characterCount: 6, writeRequired: false }).segment).toBe("chars");
    session = { ...session, segment: "chars", heardCharacter: true };
    expect(canAdvanceLessonSession(session, { lineCount: 2, characterCount: 6, writeRequired: false })).toBe(false);
    session = markLessonCharacterCheck(session, true);
    expect(canAdvanceLessonSession(session, { lineCount: 2, characterCount: 6, writeRequired: false })).toBe(true);
  });

  it("resumes only for the same learner, lesson and local day", () => {
    const session = { ...createLessonSession("kid", 2, "2026-11-11"), segment: "chars" as const, charIndex: 3 };
    expect(resumeLessonSession(session, "kid", 2, "2026-11-11")).toMatchObject({ segment: "chars", charIndex: 3 });
    expect(resumeLessonSession(session, "kid", 2, "2026-11-12")).toMatchObject({ segment: "review", charIndex: 0 });
  });

  it("caps independent writing failures at three and then permits forward progress", () => {
    let session: LessonSession = { ...createLessonSession("kid", 1, "2026-11-11"), segment: "chars", heardCharacter: true, characterCheckCorrect: true };
    session = recordLessonWritingFailure(session);
    session = recordLessonWritingFailure(session);
    expect(canAdvanceLessonSession(session, { lineCount: 1, characterCount: 6, writeRequired: true })).toBe(false);
    session = recordLessonWritingFailure(session);
    expect(session.writeFailures).toBe(3);
    expect(canAdvanceLessonSession(session, { lineCount: 1, characterCount: 6, writeRequired: true })).toBe(true);
  });

  it("keeps check position until answered and marks completion after its last answer", () => {
    let session: LessonSession = { ...createLessonSession("kid", 1, "2026-11-11"), segment: "check" };
    session = { ...session, checkAnswers: { "0": true } };
    session = advanceLessonSegment(session, { lineCount: 1, characterCount: 2, writeRequired: false });
    expect(session.checkIndex).toBe(1);
    expect(session.completed).toBe(false);
    session = { ...session, checkAnswers: { ...session.checkAnswers, "1": true } };
    session = advanceLessonSegment(session, { lineCount: 1, characterCount: 2, writeRequired: false });
    expect(session.completed).toBe(true);
  });
});
