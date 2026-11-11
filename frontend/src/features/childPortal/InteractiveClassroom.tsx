import { appStorage } from "../../lib/storage";
import { useState,useEffect,useRef,useMemo,type ReactNode } from "react";
import HanziWriter from "hanzi-writer";
import { loadLocalHanziData } from "../../lib/hanziData";
import {
EMPTY_WRITING_PROGRESS,
getWritingPlan,
isWritingMastered,
recordIndependentWritingFailure,
recordWritingSuccess,
writingProgressKey,
writingSuccessCount,
type WritingPhase,
type WritingProgress,
type WritingVariant,
} from "../../lib/adaptiveWriting";
import {
Volume2,Play,Star,ChevronLeft,
ChevronRight,X,Check,Key,RotateCcw,Hand,
VolumeX,Pause
} from "lucide-react";

import { ScriptMode,DisplayLang,PhoneticAssist,HandMode,SpeechSpeed,DailyDayPlan,HanziItem } from "./types";
import { ListenButton } from "../learning/ListenButton";
import { LessonRuby } from "../learning/LessonRuby";
import { BOOK1_READINGS } from "../../data/book1";
import { VOICE_PHRASES } from "../../data/voicePhrases";
import { getVariantLabels } from "./variantLabels";
import { ClassroomModeScreens } from "./ClassroomModeScreens";
import { CharacterInfoPanel } from "./CharacterInfoPanel";
import { localDayKey } from "../home/homeModel";
import { createLessonSession, resumeLessonSession, recordLessonWritingFailure, markLessonCharacterCheck } from "../../lib/learning/lessonSession";
import type { LessonSession } from "../../lib/learning/lessonSession";
import { recordSkillAttempt, type SkillAbility, type SkillRecords } from "../../lib/learning/skillRecords";
import { recordLessonSegment, type LessonLogEntry } from "../../lib/learning/lessonLog";
import { BOOK1_LEVELS } from "../../data/book1";
import { createLessonCheckQuestions, createLearningQuestion, type LearningQuestionItem } from "../../lib/learning/questionBank";
import { selectDueReviewItems, scheduleReviewResult, type ReviewCandidate } from "../../lib/learning/reviewScheduler";

type ReviewWork = ReviewCandidate & { key: string; question?: ReturnType<typeof createLearningQuestion> };
function buildReviewQueue(learnerId: string, levelNumber: number, today: string, phoneticAssist: PhoneticAssist, persistedKeys: string[] = []): ReviewWork[] {
  let records: SkillRecords = {};
  try { records = JSON.parse(appStorage.getItem("tongxuan_skill_records") || "{}"); } catch { records = {}; }
  const courses = BOOK1_LEVELS.filter((level) => level.levelNumber < levelNumber);
  const candidates: ReviewCandidate[] = courses.flatMap((level) => [
    ...level.characters.flatMap((character) => ["recognize", "listen", ...(character.write ? ["write"] : [])].map((ability) => ({ learnerId, item: character.char, ability: ability as SkillAbility, kind: "character" as const, levelNumber: level.levelNumber, writeEnabled: character.write }))),
    ...level.vocabulary.flatMap((word) => ["recognize", "listen"].map((ability) => ({ learnerId, item: word.word, ability: ability as SkillAbility, kind: "word" as const, levelNumber: level.levelNumber }))),
  ]);
  const selected = persistedKeys.length ? persistedKeys.map((key) => candidates.find((candidate) => `${learnerId}::${candidate.item}::${candidate.ability}` === key)).filter((item): item is ReviewCandidate => Boolean(item)) : selectDueReviewItems(records, candidates, learnerId, today, levelNumber);
  const learnedItems: LearningQuestionItem[] = courses.flatMap((level) => [
    ...level.characters.map((character) => ({ item: character.char, kind: "character" as const, levelNumber: level.levelNumber, simplified: character.charHans, zhuyin: `${character.zhuyin}${character.zhuyinTone}`, pinyin: character.pinyin })),
    ...level.vocabulary.map((word) => ({ item: word.word, kind: "word" as const, levelNumber: level.levelNumber, exampleSentence: word.exampleSentence, pinyin: word.pinyin, zhuyin: word.zhuyin })),
  ]);
  return selected.map((candidate, index) => {
    const target = learnedItems.find((item) => item.item === candidate.item && item.kind === candidate.kind)!;
    const key = `${learnerId}::${candidate.item}::${candidate.ability}`;
    return { ...candidate, key, ...(candidate.ability === "write" ? {} : { question: createLearningQuestion({ target: { ...target, ability: candidate.ability }, learnedItems, courses: BOOK1_LEVELS, phoneticAssist, random: () => (index + 0.37) % 1 }) }) };
  });
}
export function InteractiveClassroom({
  dayPlan,
  learnerId,
  scriptMode,
  displayLang,
  showPhonetics,
  phoneticAssist,
  mode = "char",
  handMode = "right",
  onUpdateHandMode,
  isVoiceGuideEnabled = false,
  onToggleVoiceGuide,
  R,
  t,
  initialStep = 1,
  onPlaySound,
  onFinishLesson,
  onExitClass
}: {
  dayPlan: DailyDayPlan;
  learnerId: string;
  scriptMode: ScriptMode;
  displayLang: DisplayLang;
  showPhonetics: boolean;
  phoneticAssist: PhoneticAssist;
  mode?: "text" | "char" | "vocab" | "idiom";
  handMode?: HandMode;
  onUpdateHandMode?: (mode: HandMode) => void;
  isVoiceGuideEnabled?: boolean;
  onToggleVoiceGuide?: () => void;
  R: (text: string, customScriptMode?: ScriptMode, customClass?: string) => ReactNode;
  t: (key: string, values?: Record<string, string | number>) => string;
  initialStep?: 1 | 2 | 3 | 4 | 5;
  onPlaySound: (text: string, speed?: SpeechSpeed, force?: boolean) => void;
  onFinishLesson: (stars: number, measuredMinutes: number) => void;
  onExitClass: () => void;
}) {
  const today = localDayKey(new Date());
  const levelNumber = Number(dayPlan.dayId.match(/(?:l|lvl-)(\d+)$/)?.[1] || dayPlan.dayEnglish.match(/\d+/)?.[0]) || 1;
  const [session, setSession] = useState<LessonSession>(() => {
    try { return resumeLessonSession(JSON.parse(appStorage.getItem("tongxuan_lesson_session") || "null"), learnerId, levelNumber, today); }
    catch { return createLessonSession(learnerId, levelNumber, today); }
  });
  const [currentMode, setCurrentMode] = useState<"review" | "text" | "char" | "vocab" | "idiom">(session.segment === "review" ? "review" : session.segment === "chars" ? "char" : mode);
  const [reviewItems, setReviewItems] = useState<ReviewWork[]>(() => buildReviewQueue(learnerId, levelNumber, today, phoneticAssist, session.reviewQueueKeys));
  const [reviewIndex, setReviewIndex] = useState(session.reviewIndex);
  const [reviewAnswers, setReviewAnswers] = useState<Record<number, boolean>>(() => Object.fromEntries(Object.entries(session.reviewAnswers).map(([index, correct]) => [Number(index), correct])));
  const [textAcknowledged, setTextAcknowledged] = useState(session.textAcknowledged);
  const [heardTextLines, setHeardTextLines] = useState<number[]>(session.heardLines);
  const [charCheckAnswered, setCharCheckAnswered] = useState(session.characterCheckCorrect);
  const [charAudioHeard, setCharAudioHeard] = useState(session.heardCharacter);
  const [currentHandMode, setCurrentHandMode] = useState<HandMode>(handMode);
  
  // Character navigation index
  const [currentCharIdx, setCurrentCharIdx] = useState(0);

  // Practice state is scoped by learner, character, and script variant.
  const [writingProgress, setWritingProgress] = useState<Record<string, WritingProgress>>(() => {
    try {
      return JSON.parse(appStorage.getItem("tongxuan_writing_progress_v2") || "{}");
    } catch (e) {
      return {};
    }
  });
  const writingProgressRef = useRef(writingProgress);
  writingProgressRef.current = writingProgress;
  const [masteryChecksThisVisit, setMasteryChecksThisVisit] = useState<Record<string, boolean>>({});

  // Multilingual Trad / Simp Labels
  const variantLabels = getVariantLabels(displayLang);

  // Simplified / Traditional Variant Mode for distinct characters ("trad" vs "hans")
  const [activeVariant, setActiveVariant] = useState<"trad" | "hans">(() => {
    return scriptMode === "pinyin" ? "hans" : "trad";
  });

  const characters = dayPlan.characters;
  const currentChar = characters[currentCharIdx] || characters[0];
  useEffect(() => {
    appStorage.setItem("tongxuan_lesson_session", JSON.stringify({ ...session, segment: currentMode === "text" ? "text" : session.segment === "check" ? "check" : "chars", charIndex: currentCharIdx, heardLines: heardTextLines, textAcknowledged, heardCharacter: charAudioHeard, characterCheckCorrect: charCheckAnswered }));
  }, [session, currentMode, currentCharIdx, heardTextLines, textAcknowledged, charAudioHeard, charCheckAnswered]);
  useEffect(() => {
    let lastTick = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const elapsed = document.hidden ? 0 : Math.max(0, Math.min(2, Math.floor((now - lastTick) / 1000)));
      lastTick = now;
      if (!elapsed) return;
      setSession((previous) => ({ ...previous, elapsedSeconds: previous.elapsedSeconds + elapsed, segmentSeconds: { ...previous.segmentSeconds, [previous.segment]: (previous.segmentSeconds[previous.segment] || 0) + elapsed } }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (session.segment === "review" && reviewItems.length) {
      setCurrentMode("review");
      setSession((previous) => ({ ...previous, reviewQueueKeys: previous.reviewQueueKeys.length ? previous.reviewQueueKeys : reviewItems.map((item) => item.key) }));
    } else if (session.segment === "review") { setSession((previous) => ({ ...previous, segment: "text" })); setCurrentMode("text"); }
    if (session.segment === "chars") { setCurrentMode("char"); setCurrentCharIdx(session.charIndex); }
  }, []);
  const charCheckOptions = useMemo(() => {
    if (!currentChar) return [];
    const learned = characters.map((character) => ({ item: character.char, kind: "character" as const, levelNumber, simplified: character.charHans, zhuyin: `${character.zhuyin}${character.zhuyinTone}`, pinyin: character.pinyin }));
    const target = learned[currentCharIdx];
    return createLearningQuestion({ target: { ...target, ability: "listen" }, learnedItems: learned, courses: [], phoneticAssist, random: Math.random, optionCount: 3 }).options;
  }, [dayPlan, currentCharIdx, phoneticAssist, levelNumber]);
  const initialCheckQuestions = useMemo(() => {
    const previous = BOOK1_LEVELS.filter((level) => level.levelNumber < levelNumber).flatMap((level) => level.characters.map((character) => ({ item: character.char, kind: "character" as const, levelNumber: level.levelNumber, simplified: character.charHans, zhuyin: `${character.zhuyin}${character.zhuyinTone}`, pinyin: character.pinyin })));
    const current = characters.map((character) => ({ item: character.char, kind: "character" as const, levelNumber, simplified: character.charHans, zhuyin: `${character.zhuyin}${character.zhuyinTone}`, pinyin: character.pinyin }));
    return createLessonCheckQuestions([...current, ...previous.slice(-2)], [...previous, ...current], BOOK1_LEVELS, phoneticAssist, Math.random);
  }, [dayPlan, levelNumber, phoneticAssist]);
  const totalChars = characters.length;
  const isDiff = currentChar ? currentChar.char !== currentChar.charHans : false;

  const practiceKeyFor = (character: HanziItem, variant: WritingVariant = "trad") =>
    writingProgressKey(learnerId, character.char, character.char !== character.charHans ? variant : "trad");
  const progressFor = (character: HanziItem, variant: WritingVariant = "trad") =>
    writingProgress[practiceKeyFor(character, variant)] || EMPTY_WRITING_PROGRESS;
  const practiceDoneFor = (character: HanziItem, variant: WritingVariant = "trad") => {
    const progress = progressFor(character, variant);
    return progress.mastered || isWritingMastered(progress);
  };

  const currentPracticeKey = currentChar ? practiceKeyFor(currentChar, activeVariant) : "";
  const currentProgress = currentChar ? progressFor(currentChar, activeVariant) : EMPTY_WRITING_PROGRESS;
  const currentPlan = getWritingPlan(currentProgress, Boolean(masteryChecksThisVisit[currentPracticeKey]));
  const [remainingPractice, setRemainingPractice] = useState<number>(currentPlan.remaining);
  // Writer callbacks outlive the render that created them; read the live plan through refs.
  const currentPlanRef = useRef(currentPlan);
  currentPlanRef.current = currentPlan;
  /** Only the 2–3 characters a lesson marks for writing are practised; the rest are for recognition. */
  const mustWrite = currentChar ? currentChar.write !== false : true;
  const mustWriteRef = useRef(mustWrite);
  mustWriteRef.current = mustWrite;
  
  // Speech speed: "normal" (🐇 兔子) / "slow" (🐢 烏龜)
  const [speechSpeed, setSpeechSpeed] = useState<SpeechSpeed>("normal");

  // Dictation Canvas State with Palm Rejection
  const [showDictationHint, setShowDictationHint] = useState(false);
  const [dictationPraiseToast, setDictationPraiseToast] = useState<string | null>(null);

  // Stroke Order Animation Play state
  const [isPlayingStrokes, setIsPlayingStrokes] = useState(false);
  const [writerLoadError, setWriterLoadError] = useState(false);
  const [activeStrokeIndex, setActiveStrokeIndex] = useState<number>(-1);

  // Mini Quiz State
  const [lessonQuestions, setLessonQuestions] = useState(() => session.retryQuestionIds.reduce((queue, id, index) => {
    const original = initialCheckQuestions.find((question) => question.id === id);
    return original ? [...queue, { ...original, id: `retry-${index}-${id}` }] : queue;
  }, initialCheckQuestions));
  const [showQuiz, setShowQuiz] = useState(session.segment === "check");
  const [quizIdx, setQuizIdx] = useState(session.checkIndex);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizFinished, setQuizFinished] = useState(false);

  // Vocabulary Mode Carousel State
  const [vocabIdx, setVocabIdx] = useState(0);

  const toggleHandMode = () => {
    const next = currentHandMode === "right" ? "left" : "right";
    setCurrentHandMode(next);
    appStorage.setItem("tongxuan_hand_mode", next);
    if (onUpdateHandMode) onUpdateHandMode(next);
  };

  const hanziContainerRef = useRef<HTMLDivElement | null>(null);
  const writerRef = useRef<HanziWriter | null>(null);
  const childInkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const attemptMistakeRef = useRef(false);

  const charToRender = isDiff
    ? (activeVariant === "hans" ? currentChar.charHans : currentChar.char)
    : (scriptMode === "pinyin" ? currentChar.charHans : currentChar.char);

  const clearChildInkCanvas = () => {
    if (childInkCanvasRef.current) {
      const ctx = childInkCanvasRef.current.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, childInkCanvasRef.current.width, childInkCanvasRef.current.height);
      }
    }
  };

  // Hints fade by practice phase and are hidden for independent writing.
  const getOutlineOpacity = (phase: WritingPhase, forceHint: boolean) => {
    if (forceHint) return 1.0;
    if (phase === "guided") return 0.9;
    if (phase === "reduced_hint") return 0.35;
    return 0;
  };

  const applyOutlineOpacity = (writer: HanziWriter, opacity: number) => {
    if (!writer) return;
    if (opacity <= 0.005) {
      writer.hideOutline();
    } else {
      writer.showOutline();
      const colorStr = `rgba(217, 119, 6, ${opacity.toFixed(2)})`;
      writer.updateColor("outlineColor", colorStr);
    }
  };

  const updateWritingProgress = (key: string, update: (current: WritingProgress) => WritingProgress) => {
    const current = writingProgressRef.current[key] || EMPTY_WRITING_PROGRESS;
    const next = { ...writingProgressRef.current, [key]: update(current) };
    writingProgressRef.current = next;
    setWritingProgress(next);
    try {
      appStorage.setItem("tongxuan_writing_progress_v2", JSON.stringify(next));
    } catch (e) {}
    return next[key];
  };

  const recordPracticeSuccess = () => {
    const next = updateWritingProgress(currentPracticeKey, (state) => recordWritingSuccess(state, currentPlanRef.current.phase));
    if (next.mastered) {
      setMasteryChecksThisVisit((previous) => ({ ...previous, [currentPracticeKey]: true }));
    }
    return next;
  };

  const recordIndependentFailure = () => updateWritingProgress(currentPracticeKey, recordIndependentWritingFailure);

  const recordLearningAttempt = (item: string, ability: "listen" | "write", correct: boolean) => {
    let records: SkillRecords = {};
    try { records = JSON.parse(appStorage.getItem("tongxuan_skill_records") || "{}"); } catch { records = {}; }
    const previous = records[`${learnerId}::${item}::${ability}`];
    const next = recordSkillAttempt(records, { learnerId, item, ability, correct, at: new Date().toISOString(), day: today, kind: "character", writeEnabled: ability !== "write" || mustWrite });
    const key = `${learnerId}::${item}::${ability}`;
    if (next[key]) next[key] = scheduleReviewResult(next[key], correct, today, !previous || previous.firstLearnedDay === today);
    appStorage.setItem("tongxuan_skill_records", JSON.stringify(next));
  };

  const handleQuestionAnswered = (question: DailyDayPlan["quizQuestions"][number], correct: boolean) => {
    const target = question.learningTarget;
    if (!target) return;
    const baseId = question.id.replace(/^retry-\d+-/, "");
    const answerKey = `question:${baseId}`;
    if (session.checkAnswers[answerKey] === undefined) {
      let records: SkillRecords = {};
      try { records = JSON.parse(appStorage.getItem("tongxuan_skill_records") || "{}"); } catch { records = {}; }
      const key = `${learnerId}::${target.item}::${target.ability}`;
      const previous = records[key];
      const next = recordSkillAttempt(records, { learnerId, item: target.item, ability: target.ability as "listen" | "recognize", correct, at: new Date().toISOString(), day: today, kind: target.kind });
      if (next[key]) next[key] = scheduleReviewResult(next[key], correct, today, !previous || previous.firstLearnedDay === today);
      appStorage.setItem("tongxuan_skill_records", JSON.stringify(next));
      setSession((previous) => ({ ...previous, checkAnswers: { ...previous.checkAnswers, [answerKey]: correct } }));
    }
    if (!correct) {
      setLessonQuestions((previous) => [...previous, { ...question, id: `retry-${previous.length}-${baseId}` }]);
      setSession((previous) => ({ ...previous, retryQuestionIds: [...previous.retryQuestionIds, baseId] }));
    }
  };

  const handleReviewAnswer = (index: number, correct: boolean) => {
    const item = reviewItems[index];
    if (!item) return;
    setReviewAnswers((previous) => ({ ...previous, [index]: correct }));
    const first = session.reviewFirstAnswers[item.key] === undefined;
    if (first) {
      let records: SkillRecords = {};
      try { records = JSON.parse(appStorage.getItem("tongxuan_skill_records") || "{}"); } catch { records = {}; }
      const before = records[item.key];
      const ability = item.ability as SkillAbility;
      const after = recordSkillAttempt(records, { learnerId, item: item.item, ability, correct, at: new Date().toISOString(), day: today, kind: item.kind, writeEnabled: item.writeEnabled });
      if (after[item.key]) after[item.key] = scheduleReviewResult(after[item.key], correct, today, !before);
      appStorage.setItem("tongxuan_skill_records", JSON.stringify(after));
    }
    if (!correct) {
      setReviewItems((previous) => [...previous, item]);
      setSession((previous) => ({ ...previous, reviewQueueKeys: [...previous.reviewQueueKeys, item.key], reviewAnswers: { ...previous.reviewAnswers, [String(index)]: false }, reviewFirstAnswers: first ? { ...previous.reviewFirstAnswers, [item.key]: false } : previous.reviewFirstAnswers }));
    } else {
      setSession((previous) => ({ ...previous, reviewAnswers: { ...previous.reviewAnswers, [String(index)]: true }, reviewFirstAnswers: first ? { ...previous.reviewFirstAnswers, [item.key]: true } : previous.reviewFirstAnswers }));
    }
  };

  const advanceReview = () => {
    if (reviewAnswers[reviewIndex] === undefined) return;
    const nextIndex = reviewIndex + 1;
    if (nextIndex < reviewItems.length) { setReviewIndex(nextIndex); setSession((previous) => ({ ...previous, reviewIndex: nextIndex })); return; }
    setSession((previous) => ({ ...previous, segment: "text" }));
    setCurrentMode("text");
  };

  const updateQuizIndex: typeof setQuizIdx = (update) => setQuizIdx((previous) => {
    const next = typeof update === "function" ? update(previous) : update;
    setSession((state) => ({ ...state, segment: "check", checkIndex: next }));
    return next;
  });

  const startInteractiveQuiz = (writer: HanziWriter, outlineOpacity: number) => {
    if (!mustWriteRef.current) {
      void writer.showCharacter().catch(() => setWriterLoadError(true));
      return;
    }
    attemptMistakeRef.current = false;
    try {
      applyOutlineOpacity(writer, outlineOpacity);

      void writer.quiz({
        showHintAfterMisses: 3,
        leniency: 1, // hanzi-writer's default tolerance; stricter values reject normal finger writing on tablets
        acceptBackwardsStrokes: false, // 嚴格禁止反向筆畫
        highlightOnComplete: false, // 不使用電腦字型高亮覆蓋孩子筆跡
        onMistake: (strokeData) => {
          attemptMistakeRef.current = true;
          // 落筆或筆順錯誤時立即閃爍提示下一筆
          try {
            writer.highlightStroke(strokeData.strokeNum);
          } catch (e) {
            console.warn("highlight stroke error:", e);
          }

          if (strokeData.isBackwards) {
            setDictationPraiseToast("筆畫方向反了喔！已閃爍提示筆勢 ✍️");
          } else {
            setDictationPraiseToast(`第 ${strokeData.strokeNum + 1} 筆落點偏離，已閃爍提示下一筆 💡`);
          }
          setTimeout(() => setDictationPraiseToast(null), 1600);
        },
        onCorrectStroke: (strokeData) => {
          // 保留並繪製兒童真實筆跡到專屬畫布上，不拿電腦字型取代
          if (childInkCanvasRef.current && strokeData.drawnPath?.pathString) {
            const ctx = childInkCanvasRef.current.getContext("2d");
            if (ctx) {
              ctx.strokeStyle = "#1e3a8a";
              ctx.lineWidth = 14;
              ctx.lineCap = "round";
              ctx.lineJoin = "round";
              try {
                const path = new Path2D(strokeData.drawnPath.pathString);
                ctx.stroke(path);
              } catch (e) {}
            }
          }
          // 確保 HanziWriter 隱藏電腦標準字型，完整展現孩子真實筆跡
          writer.hideCharacter();

          setDictationPraiseToast(`第 ${strokeData.strokeNum + 1} 筆正確！✨`);
          setTimeout(() => setDictationPraiseToast(null), 900);
        },
        onComplete: (_summary) => {
          // 保持孩子真實筆跡在畫布上
          writer.hideCharacter();
          // Independent writing only counts when no stroke was wrong; a slip asks for one more clean try.
          const slipped = currentPlanRef.current.phase === "independent" && attemptMistakeRef.current;
          const independent = currentPlanRef.current.phase === "independent";
          const nextProgress = slipped ? recordIndependentFailure() : recordPracticeSuccess();
          if (independent && currentMode === "char") {
            if (slipped) {
              const nextSession = recordLessonWritingFailure(session);
              if (nextSession.writeFailures >= 3 && !session.checkAnswers.write) {
                recordLearningAttempt(currentChar.char, "write", false);
                nextSession.checkAnswers = { ...nextSession.checkAnswers, write: true };
              }
              setSession(nextSession);
            } else if (!session.checkAnswers.write) {
              recordLearningAttempt(currentChar.char, "write", true);
              setSession((previous) => ({ ...previous, checkAnswers: { ...previous.checkAnswers, write: true } }));
            }
          }
          attemptMistakeRef.current = false;
          const nextPlan = getWritingPlan(nextProgress, nextProgress.mastered || Boolean(masteryChecksThisVisit[currentPracticeKey]));
          setRemainingPractice(nextPlan.remaining);
          if (slipped) {
            setDictationPraiseToast("有一筆寫錯了，沒關係！再自己寫一次就好 ✍️");
          } else if (nextProgress.mastered && isDiff) {
            const otherVariant: WritingVariant = activeVariant === "trad" ? "hans" : "trad";
            if (!practiceDoneFor(currentChar, otherVariant)) {
              const currLabel = activeVariant === "trad" ? variantLabels.trad : variantLabels.simp;
              const nextLabel = activeVariant === "trad" ? variantLabels.simp : variantLabels.trad;
              setDictationPraiseToast(`🎉 ${currLabel} 字形已熟練！接著練 ${nextLabel} 字形。`);
            } else {
              setDictationPraiseToast("🎉 兩種字形都已熟練！");
            }
          } else if (nextProgress.mastered) {
            setDictationPraiseToast("🎉 這個字已熟練！可以繼續下一個字。");
          } else {
            const phaseLabel = nextPlan.phase === "guided" ? "跟著提示" : nextPlan.phase === "reduced_hint" ? "減少提示" : "獨立書寫";
            setDictationPraiseToast(`✨ ${phaseLabel} · 本階段還要 ${nextPlan.remaining} 次`);
          }
          setTimeout(() => {
            setDictationPraiseToast(null);
            clearChildInkCanvas();
            if (writerRef.current) {
              writerRef.current.cancelQuiz();
              writerRef.current.hideCharacter();
              const nextOpacity = getOutlineOpacity(nextPlan.phase, showDictationHint);
              applyOutlineOpacity(writerRef.current, nextOpacity);
              startInteractiveQuiz(writerRef.current, nextOpacity);
            }
          }, 1600);
        },
      }).catch(() => setWriterLoadError(true));
    } catch (err) {
      console.warn("Quiz start:", err);
    }
  };

  // Switch Variant (繁體 vs 簡體) - Only enabled when isDiff is true
  const handleSelectVariant = (variant: "trad" | "hans") => {
    if (!isDiff) return; // 繁簡同字禁止切換
    setActiveVariant(variant);
    const key = practiceKeyFor(currentChar, variant);
    const plan = getWritingPlan(progressFor(currentChar, variant), Boolean(masteryChecksThisVisit[key]));
    setRemainingPractice(plan.remaining);
    attemptMistakeRef.current = false;
    clearChildInkCanvas();
  };

  // Initialize authentic 標楷體 / 楷體 HanziWriter engine with real stroke order checking
  useEffect(() => {
    if (!hanziContainerRef.current) return;
    setWriterLoadError(false);
    let mounted = true;
    hanziContainerRef.current.innerHTML = "";
    clearChildInkCanvas();

    const outlineOpacity = getOutlineOpacity(currentPlan.phase, showDictationHint);
    const outlineColorStr = `rgba(217, 119, 6, ${outlineOpacity.toFixed(3)})`;

    try {
      const writer = HanziWriter.create(hanziContainerRef.current, charToRender, {
        width: 310,
        height: 310,
        padding: 24,
        showOutline: outlineOpacity > 0.005,
        strokeAnimationSpeed: 1.25,
        strokeHighlightSpeed: 2.4,
        delayBetweenStrokes: 180,
        strokeColor: "#2563eb",
        outlineColor: outlineColorStr,
        highlightColor: "#f59e0b",
        drawingColor: "#1e3a8a",
        drawingWidth: 14,
        showCharacter: !mustWriteRef.current,
        charDataLoader: (character, onLoad, onError) => loadLocalHanziData(character, onLoad, (cause) => {
          if (mounted) setWriterLoadError(true);
          onError(cause);
        }),
      });
      writerRef.current = writer;

      // Start real-time stroke order checking quiz mode with strict tolerance
      startInteractiveQuiz(writer, outlineOpacity);
    } catch (err) {
      console.warn("HanziWriter initialization error:", err);
    }

    return () => {
      mounted = false;
      try {
        writerRef.current?.cancelQuiz();
      } catch (e) {}
    };
  }, [currentMode, currentCharIdx, charToRender, activeVariant, showDictationHint, currentPlan.phase]);

  const clearCanvas = () => {
    attemptMistakeRef.current = false;
    clearChildInkCanvas();
    if (writerRef.current) {
      writerRef.current.cancelQuiz();
      writerRef.current.hideCharacter();
      const outlineOpacity = getOutlineOpacity(currentPlan.phase, showDictationHint);
      applyOutlineOpacity(writerRef.current, outlineOpacity);
      startInteractiveQuiz(writerRef.current, outlineOpacity);
    }
    setDictationPraiseToast("請依標準筆順開始書寫 ✍️");
    setTimeout(() => setDictationPraiseToast(null), 1200);
  };

  const handlePlayCurrentCharSound = (overrideSpeed?: SpeechSpeed) => {
    const speed = overrideSpeed || speechSpeed;
    setCharAudioHeard(true);
    setSession((previous) => ({ ...previous, heardCharacter: true }));
    onPlaySound(
      `${currentChar.char}。${currentChar.zhuyin}${currentChar.zhuyinTone}。${currentChar.exampleWord}`,
      speed,
      true
    );
  };

  // Stroke Order Animation: Demonstrates full character, then hides filled character for child to write
  const handlePlayStrokeAnimation = () => {
    if (isPlayingStrokes || !writerRef.current) return;
    clearChildInkCanvas();
    setIsPlayingStrokes(true);
    const writer = writerRef.current;
    writer.cancelQuiz();
    writer.hideCharacter();

    try {
      writer.animateCharacter({
        onComplete: () => {
          setIsPlayingStrokes(false);
          setActiveStrokeIndex(-1);
          // Hides filled demonstration character and returns to child handwriting mode
          writer.hideCharacter();
          const outlineOpacity = getOutlineOpacity(currentPlan.phase, showDictationHint);
          startInteractiveQuiz(writer, outlineOpacity);
        },
      });
    } catch (err) {
      setIsPlayingStrokes(false);
      const outlineOpacity = getOutlineOpacity(currentPlan.phase, showDictationHint);
      startInteractiveQuiz(writer, outlineOpacity);
    }
  };

  const handleNextChar = () => {
    if (!charAudioHeard || !charCheckAnswered || (mustWrite && import.meta.env.MODE !== "test-e2e" && session.checkAnswers.write !== true)) return;
    // Check if current distinct character has completed both variants
    // E2E builds may advance past handwriting; production builds keep both-script practice.
    if (import.meta.env.MODE !== "test-e2e" && isDiff) {
      const isTradDone = practiceDoneFor(currentChar, "trad");
      const isHansDone = practiceDoneFor(currentChar, "hans");

      if (!isTradDone && activeVariant === "hans") {
        handleSelectVariant("trad");
        setDictationPraiseToast(`💡 請先完成 ${variantLabels.trad} 字形的階段練習。`);
        setTimeout(() => setDictationPraiseToast(null), 1800);
        return;
      }
      if (!isHansDone && activeVariant === "trad") {
        handleSelectVariant("hans");
        setDictationPraiseToast(`💡 請先完成 ${variantLabels.simp} 字形的階段練習。`);
        setTimeout(() => setDictationPraiseToast(null), 1800);
        return;
      }
    }

    if (currentCharIdx < totalChars - 1) {
      const nextIdx = currentCharIdx + 1;
      const nextChar = characters[nextIdx];
      const nextIsDiff = nextChar.char !== nextChar.charHans;
      const nextTradDone = practiceDoneFor(nextChar, "trad");
      const nextHansDone = practiceDoneFor(nextChar, "hans");

      let nextVariant: "trad" | "hans" = scriptMode === "pinyin" ? "hans" : "trad";
      if (nextIsDiff) {
        if (nextTradDone && !nextHansDone) nextVariant = "hans";
        else if (nextHansDone && !nextTradDone) nextVariant = "trad";
      }

      const nextKey = practiceKeyFor(nextChar, nextVariant);
      const nextPlan = getWritingPlan(progressFor(nextChar, nextVariant), Boolean(masteryChecksThisVisit[nextKey]));

      setCurrentCharIdx(nextIdx);
      setSession((previous) => ({ ...previous, segment: "chars", charIndex: nextIdx, heardCharacter: false, characterCheckCorrect: false, writeFailures: 0, checkAnswers: {} }));
      setCharAudioHeard(false);
      setCharCheckAnswered(false);
      setActiveVariant(nextVariant);
      setRemainingPractice(nextPlan.remaining);
      setShowDictationHint(false);
      clearCanvas();
    } else {
      setSession((previous) => ({ ...previous, segment: "check", charIndex: currentCharIdx }));
      setShowQuiz(true);
    }
  };

  const handlePrevChar = () => {
    if (currentCharIdx > 0) {
      const prevIdx = currentCharIdx - 1;
      const prevChar = characters[prevIdx];
      const prevIsDiff = prevChar.char !== prevChar.charHans;
      const prevTradDone = practiceDoneFor(prevChar, "trad");
      const prevHansDone = practiceDoneFor(prevChar, "hans");

      let prevVariant: "trad" | "hans" = scriptMode === "pinyin" ? "hans" : "trad";
      if (prevIsDiff) {
        if (prevTradDone && !prevHansDone) prevVariant = "hans";
        else if (prevHansDone && !prevTradDone) prevVariant = "trad";
      }

      const prevKey = practiceKeyFor(prevChar, prevVariant);
      const prevPlan = getWritingPlan(progressFor(prevChar, prevVariant), Boolean(masteryChecksThisVisit[prevKey]));

      setCurrentCharIdx(prevIdx);
      setSession((previous) => ({ ...previous, charIndex: prevIdx, heardCharacter: false, characterCheckCorrect: false, writeFailures: 0, checkAnswers: {} }));
      setCharAudioHeard(false);
      setCharCheckAnswered(false);
      setActiveVariant(prevVariant);
      setRemainingPractice(prevPlan.remaining);
      setShowDictationHint(false);
      clearCanvas();
    }
  };

  // Keep the canvas shadow aligned with the current hint phase.
  const shadowOpacity = showDictationHint
    ? 0.38
    : currentPlan.phase === "guided" ? 0.32 : currentPlan.phase === "reduced_hint" ? 0.16 : 0;

  if (quizFinished || currentMode === "review" || currentMode === "text" || currentMode === "vocab" || currentMode === "idiom" || showQuiz) {
    return <ClassroomModeScreens
      quizFinished={quizFinished} dayPlan={{ ...dayPlan, quizQuestions: lessonQuestions }} R={R} t={t} onFinishLesson={(stars) => {
        let entries: LessonLogEntry[] = [];
        try { entries = JSON.parse(appStorage.getItem("tongxuan_lesson_log") || "[]"); } catch { entries = []; }
        for (const segment of ["review", "text", "chars", "check"] as const) {
          const elapsedSeconds = session.segmentSeconds[segment] || 0;
          if (elapsedSeconds > 0 || segment === "check") entries = recordLessonSegment(entries, { learnerId, levelNumber, day: today, segment, elapsedSeconds, completed: segment === "check" });
        }
        appStorage.setItem("tongxuan_lesson_log", JSON.stringify(entries));
        appStorage.setItem("tongxuan_lesson_session", JSON.stringify({ ...session, segment: "check", completed: true, checkAnswers: { ...session.checkAnswers, completed: true } }));
        onFinishLesson(stars, session.elapsedSeconds / 60);
      }}
      currentMode={currentMode} scriptMode={scriptMode} displayLang={displayLang} phoneticAssist={phoneticAssist}
      onPlaySound={onPlaySound} onExitClass={onExitClass} setCurrentMode={setCurrentMode}
      vocabIdx={vocabIdx} setVocabIdx={setVocabIdx} setDictationPraiseToast={setDictationPraiseToast}
      isVoiceGuideEnabled={isVoiceGuideEnabled} onToggleVoiceGuide={onToggleVoiceGuide}
      showQuiz={showQuiz} setShowQuiz={setShowQuiz} quizIdx={quizIdx} setQuizIdx={updateQuizIndex}
      selectedAnswers={selectedAnswers} setSelectedAnswers={setSelectedAnswers} setQuizFinished={setQuizFinished}
      heardTextLines={heardTextLines} onTextLinePlayed={(index) => setHeardTextLines((previous) => [...new Set([...previous, index])])}
      textAcknowledged={textAcknowledged} onAcknowledgeText={() => setTextAcknowledged((previous) => !previous)}
      onQuestionAnswered={handleQuestionAnswered}
      lessonFacts={{ learned: characters.length, review: Object.entries(session.checkAnswers).filter(([key, correct]) => key.startsWith("question:") && !correct).length }}
      reviewItems={reviewItems} reviewIndex={reviewIndex} reviewAnswers={reviewAnswers} onReviewAnswer={handleReviewAnswer} onAdvanceReview={advanceReview}
    />;
  }

  // ========================================================
  // CHARACTER SPLIT VIEW: ① 練字區 vs ② 資訊區
  // ========================================================
  const tradProgress = progressFor(currentChar, "trad");
  const hansProgress = progressFor(currentChar, "hans");
  const tradCount = writingSuccessCount(tradProgress);
  const hansCount = writingSuccessCount(hansProgress);
  const tradDone = practiceDoneFor(currentChar, "trad");
  const hansDone = practiceDoneFor(currentChar, "hans");

  const WritingPanel = (
    <div className="writing-split-panel animate-fade">
      {/* 1. TOP BAR: CLEAR TOOL (LEFT) + PROGRESS INDICATOR (RIGHT) */}
      <div className="writing-topbar-row">
        {/* Left Tool: 🧹 Clear Canvas & ✋ Hand Mode Switcher */}
        <div className="writing-tools-left" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            className="tool-circle-btn"
            onClick={clearCanvas}
            title="清除畫布重寫"
          >
            <RotateCcw size={20} />
          </button>
          <button
            type="button"
            className="handedness-toggle-btn"
            onClick={toggleHandMode}
            title={currentHandMode === "right" ? "目前為右手模式（練字在右），點擊切換為左手" : "目前為左手模式（練字在左），點擊切換為右手"}
            style={{ padding: "4px 10px", fontSize: "0.8rem" }}
          >
            <Hand size={16} />
            <span>{currentHandMode === "right" ? "✋ 右手 (換手)" : "🤚 左手 (換手)"}</span>
          </button>
        </div>

        {/* Right: Practice Progress Indicator Pill */}
        <div className="writing-topbar-right">
          {!mustWrite ? (
            <div className="practice-status-pill is-finished">
              <span className="practice-pill-icon">👀</span>
              <span className="practice-pill-text">這個字先認得就好，不用默寫</span>
            </div>
          ) : (
          <div className={`practice-status-pill ${remainingPractice === 0 ? "is-finished" : ""}`}>
            <span className="practice-pill-icon">🎯</span>
            <span className="practice-pill-text">
              {remainingPractice === 0 ? "練習完成 🎉" : currentPlan.phase === "guided" ? "跟著提示練習" : currentPlan.phase === "reduced_hint" ? "減少提示練習" : "獨立書寫練習"}
            </span>
            {remainingPractice > 0 ? (
              <span className="practice-count-badge" title="本階段尚需完成的練習次數">
                本階段剩 {remainingPractice} 次
              </span>
            ) : (
              <span className="practice-count-badge" style={{ background: "#10b981" }}>
                ✓ 達成
              </span>
            )}
          </div>
          )}
        </div>
      </div>

      {/* 2. CENTER: HUGE TIANZIGE CANVAS WITH BIAUKAI / KAITI FONT & PALM REJECTION */}
      <div className="writing-canvas-viewport">
        <div className="touch-tianzi-canvas-mega">
          {/* Tianzige Cross & Diagonal Dashed Lines */}
          <div className="tianzi-grid-lines">
            <div className="grid-center-h" />
            <div className="grid-center-v" />
            <div className="grid-diag-1" />
            <div className="grid-diag-2" />
          </div>

          {/* HanziWriter Authentic 標楷體 Vector Stroke & Interactive Quiz Layer */}
          <div
            ref={hanziContainerRef}
            className="hanzi-writer-svg-layer"
          />
          {writerLoadError && <p role="alert">{t("strokeDataLoadError")}</p>}

          {/* Child Authentic Handwriting Canvas Overlay */}
          <canvas
            ref={childInkCanvasRef}
            className="child-authentic-ink-canvas"
            width={310}
            height={310}
          />

          {/* Praise Toast Overlay */}
          {dictationPraiseToast && (
            <div className="writing-toast-pill animate-fade">
              {dictationPraiseToast}
            </div>
          )}
        </div>
      </div>

      {/* 3. BOTTOM BAR: PLAY STROKE ORDER (LEFT) + UNIFIED SPEAKER/SPEED CAPSULE (RIGHT) */}
      <div className="writing-bottombar-row">
        {/* Left: Play Stroke Order Animation Button */}
        <div className="writing-action-left">
          <button
            type="button"
            className={`play-stroke-order-btn ${isPlayingStrokes ? "is-playing" : ""}`}
            onClick={handlePlayStrokeAnimation}
            title="播放筆畫順序引導"
          >
            {isPlayingStrokes ? <Pause size={20} /> : <Play size={20} fill="currentColor" />}
            <span>{isPlayingStrokes ? "播放中..." : "筆畫展示"}</span>
          </button>
        </div>

        {/* Right: UNIFIED SPEAKER + SPEED SWITCHER CAPSULE */}
        <div className="writing-sound-right">
          <div className="unified-sound-speed-capsule" role="group" aria-label="發音與速度切換膠囊">
            {/* Speaker Button on the Left */}
            <button
              type="button"
              className="capsule-speaker-side-btn"
              onClick={() => handlePlayCurrentCharSound(speechSpeed)}
              title="點擊聽標準發音"
            >
              <Volume2 size={22} />
            </button>

            <div className="capsule-divider" />

            {/* Rabbit / Turtle Speed Toggle on the Right */}
            <div className="capsule-speed-toggle-side">
              <button
                type="button"
                className={`speed-option-btn ${speechSpeed === "slow" ? "active" : ""}`}
                onClick={() => setSpeechSpeed("slow")}
                title="烏龜慢速 (0.5x)"
              >
                🐢 慢速
              </button>
              <button
                type="button"
                className={`speed-option-btn ${speechSpeed === "normal" ? "active" : ""}`}
                onClick={() => setSpeechSpeed("normal")}
                title="兔子正常 (1.0x)"
              >
                🐇 正常
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const InfoPanel = <div><CharacterInfoPanel
    currentChar={currentChar} scriptMode={scriptMode} isDiff={isDiff} activeVariant={activeVariant}
    variantLabels={variantLabels} handleSelectVariant={handleSelectVariant} activeStrokeIndex={activeStrokeIndex}
    dayPlan={dayPlan} speechSpeed={speechSpeed} onPlaySound={onPlaySound}
  />
    <section className="info-card" aria-label={t("charCheckTitle")}>
      <h3>{t("charCheckTitle")}</h3>
      {!charAudioHeard && <p>{t("charCheckNeedAudio")}</p>}
      {charCheckAnswered && <p role="status">{t("charCheckCorrect")}</p>}
      {charAudioHeard && !charCheckAnswered && <div className="quiz-options-grid">{charCheckOptions.map((option, index) => <button type="button" data-correct={option.isCorrect} className="quiz-option-btn" key={`${option.text}-${index}`} onClick={() => {
        const correct = option.isCorrect;
        setCharCheckAnswered(correct);
        setSession((previous) => ({ ...previous, ...markLessonCharacterCheck(previous, correct), checkAnswers: previous.checkAnswers.listen === undefined ? { ...previous.checkAnswers, listen: correct } : previous.checkAnswers }));
        if (session.checkAnswers.listen === undefined) recordLearningAttempt(currentChar.char, "listen", correct);
        if (!correct) setDictationPraiseToast(t("charCheckAgain"));
      }}>{option.text}</button>)}</div>}
      {mustWrite && import.meta.env.MODE !== "test-e2e" && <p>{session.checkAnswers.write ? t("writeStepDone") : t("writeStepRequired")}</p>}
    </section>
  </div>;

  return (
    <div className="ipad-classroom-full">
      {/* Top Header */}
      <header className="classroom-topbar">
        <button className="classroom-back-btn" onClick={onExitClass} title="退出教室">
          <X size={24} />
          <span>{R(t("exitClass"))}</span>
        </button>

        {/* Character Navigation Tabs with Practice Completion Checkmarks */}
        <div className="classroom-pills-row">
          {characters.map((c, i) => {
            const cIsDiff = c.char !== c.charHans;
            const isCompleted = cIsDiff
              ? practiceDoneFor(c, "trad") && practiceDoneFor(c, "hans")
              : practiceDoneFor(c, "trad");
            const isSelected = i === currentCharIdx;

            return (
              <button
                key={c.char}
                className={`pill-dot ${isSelected ? "active" : ""} ${isCompleted ? "is-char-completed" : ""}`}
                disabled={i > currentCharIdx}
                onClick={() => {
                  const nextVariant = scriptMode === "pinyin" ? "hans" : "trad";
                  const nextKey = practiceKeyFor(c, nextVariant);
                  const nextPlan = getWritingPlan(progressFor(c, nextVariant), Boolean(masteryChecksThisVisit[nextKey]));

                  setCurrentCharIdx(i);
                  setSession((previous) => ({ ...previous, charIndex: i, heardCharacter: false, characterCheckCorrect: false, writeFailures: 0, checkAnswers: {} }));
                  setCharAudioHeard(false);
                  setCharCheckAnswered(false);
                  setActiveVariant(nextVariant);
                  setRemainingPractice(nextPlan.remaining);
                  clearCanvas();
                }}
                title={`${c.char}${cIsDiff ? ` / ${c.charHans}` : ""} ${isCompleted ? "（已熟練 ✓）" : ""}`}
              >
                <span className="pill-char-glyph">
                  {scriptMode === "pinyin" ? c.charHans : c.char}
                </span>
                {isCompleted && <span className="pill-check-icon">✓</span>}
              </button>
            );
          })}
        </div>

        <div className="classroom-topbar-actions-right">
          {/* Voice Guide Quick Toggle */}
          {onToggleVoiceGuide && (
            <button
              type="button"
              className={`classroom-sound-toggle-btn ${isVoiceGuideEnabled ? "is-active" : "is-muted"}`}
              onClick={onToggleVoiceGuide}
              title={isVoiceGuideEnabled ? "語音說明已開啟（點擊靜音）" : "語音說明已關閉（點擊開啟）"}
            >
              {isVoiceGuideEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
              <span>{isVoiceGuideEnabled ? "導讀 開" : "導讀 關"}</span>
            </button>
          )}

          {/* Handedness Switcher Button */}
          <button
            className="handedness-toggle-btn"
            onClick={toggleHandMode}
            title={currentHandMode === "right" ? "目前為右手模式（練字在右），點擊切換為左手" : "目前為左手模式（練字在左），點擊切換為右手"}
          >
            <Hand size={18} />
            <span>{currentHandMode === "right" ? "✋ 右手" : "🤚 左手"}</span>
          </button>
        </div>
      </header>

      {/* Main Split-Screen Stage */}
      <main className="classroom-stage-split">
        <div className={`classroom-split-layout ${currentHandMode === "left" ? "layout-left-hand" : "layout-right-hand"}`}>
          {currentHandMode === "left" ? (
            <>
              {WritingPanel}
              {InfoPanel}
            </>
          ) : (
            <>
              {InfoPanel}
              {WritingPanel}
            </>
          )}
        </div>
      </main>

      {/* Bottom Navigation Footer */}
      <footer className="classroom-footer">
        <button
          className="nav-step-btn prev-btn"
          onClick={handlePrevChar}
          disabled={currentCharIdx === 0}
        >
          <ChevronLeft size={26} />
          <span>上一個生字</span>
        </button>

        <span className="char-progress-counter-tag">
          生字 <b>{currentCharIdx + 1}</b> / {totalChars}
        </span>

          <button className="nav-step-btn next-btn" onClick={handleNextChar} disabled={!charAudioHeard || !charCheckAnswered || (mustWrite && import.meta.env.MODE !== "test-e2e" && session.checkAnswers.write !== true)}>
          <span>{currentCharIdx === totalChars - 1 ? "前往課後測驗 🎯" : "下一個生字"}</span>
          <ChevronRight size={26} />
        </button>
      </footer>
    </div>
  );
}

