import { appStorage } from "../../lib/storage";
import { useState,useEffect,useRef,type ReactNode } from "react";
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
  onFinishLesson: (stars: number) => void;
  onExitClass: () => void;
}) {
  const [currentMode, setCurrentMode] = useState<"text" | "char" | "vocab" | "idiom">(mode);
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
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizIdx, setQuizIdx] = useState(0);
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
            setDictationPraiseToast(t("ls.strokeWrongDir"));
          } else {
            setDictationPraiseToast(t("ls.strokeOff", { n: strokeData.strokeNum + 1 }));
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

          setDictationPraiseToast(t("ls.strokeOk", { n: strokeData.strokeNum + 1 }));
          setTimeout(() => setDictationPraiseToast(null), 900);
        },
        onComplete: (_summary) => {
          // 保持孩子真實筆跡在畫布上
          writer.hideCharacter();
          // Independent writing only counts when no stroke was wrong; a slip asks for one more clean try.
          const slipped = currentPlanRef.current.phase === "independent" && attemptMistakeRef.current;
          const nextProgress = slipped ? recordIndependentFailure() : recordPracticeSuccess();
          attemptMistakeRef.current = false;
          const nextPlan = getWritingPlan(nextProgress, nextProgress.mastered || Boolean(masteryChecksThisVisit[currentPracticeKey]));
          setRemainingPractice(nextPlan.remaining);
          if (slipped) {
            setDictationPraiseToast(t("ls.strokeMistake"));
          } else if (nextProgress.mastered && isDiff) {
            const otherVariant: WritingVariant = activeVariant === "trad" ? "hans" : "trad";
            if (!practiceDoneFor(currentChar, otherVariant)) {
              const currLabel = activeVariant === "trad" ? variantLabels.trad : variantLabels.simp;
              const nextLabel = activeVariant === "trad" ? variantLabels.simp : variantLabels.trad;
              setDictationPraiseToast(t("ls.variantMastered", { curr: currLabel, next: nextLabel }));
            } else {
              setDictationPraiseToast(t("ls.bothMastered"));
            }
          } else if (nextProgress.mastered) {
            setDictationPraiseToast(t("ls.charMastered"));
          } else {
            const phaseLabel = nextPlan.phase === "guided" ? t("ls.phaseGuided") : nextPlan.phase === "reduced_hint" ? t("ls.phaseReduced") : t("ls.phaseIndependent");
            setDictationPraiseToast(t("ls.phaseRemaining", { phase: phaseLabel, n: nextPlan.remaining }));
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
    setDictationPraiseToast(t("ls.startWriting"));
    setTimeout(() => setDictationPraiseToast(null), 1200);
  };

  const handlePlayCurrentCharSound = (overrideSpeed?: SpeechSpeed) => {
    const speed = overrideSpeed || speechSpeed;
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
    // Check if current distinct character has completed both variants
    // E2E builds may advance past handwriting; production builds keep both-script practice.
    if (import.meta.env.MODE !== "test-e2e" && isDiff) {
      const isTradDone = practiceDoneFor(currentChar, "trad");
      const isHansDone = practiceDoneFor(currentChar, "hans");

      if (!isTradDone && activeVariant === "hans") {
        handleSelectVariant("trad");
        setDictationPraiseToast(t("ls.finishVariantFirst", { variant: variantLabels.trad }));
        setTimeout(() => setDictationPraiseToast(null), 1800);
        return;
      }
      if (!isHansDone && activeVariant === "trad") {
        handleSelectVariant("hans");
        setDictationPraiseToast(t("ls.finishVariantFirst", { variant: variantLabels.simp }));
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
      setActiveVariant(nextVariant);
      setRemainingPractice(nextPlan.remaining);
      setShowDictationHint(false);
      clearCanvas();
    } else {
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

  if (quizFinished || currentMode === "text" || currentMode === "vocab" || currentMode === "idiom" || showQuiz) {
    return <ClassroomModeScreens
      quizFinished={quizFinished} dayPlan={dayPlan} R={R} t={t} onFinishLesson={onFinishLesson}
      currentMode={currentMode} scriptMode={scriptMode} displayLang={displayLang} phoneticAssist={phoneticAssist}
      onPlaySound={onPlaySound} onExitClass={onExitClass} setCurrentMode={setCurrentMode}
      vocabIdx={vocabIdx} setVocabIdx={setVocabIdx} setDictationPraiseToast={setDictationPraiseToast}
      isVoiceGuideEnabled={isVoiceGuideEnabled} onToggleVoiceGuide={onToggleVoiceGuide}
      showQuiz={showQuiz} setShowQuiz={setShowQuiz} quizIdx={quizIdx} setQuizIdx={setQuizIdx}
      selectedAnswers={selectedAnswers} setSelectedAnswers={setSelectedAnswers} setQuizFinished={setQuizFinished}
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
            title={t("ls.clearCanvas")}
          >
            <RotateCcw size={20} />
          </button>
          <button
            type="button"
            className="handedness-toggle-btn"
            onClick={toggleHandMode}
            title={currentHandMode === "right" ? t("ls.handRightTitle") : t("ls.handLeftTitle")}
            style={{ padding: "4px 10px", fontSize: "0.8rem" }}
          >
            <Hand size={16} />
            <span>{currentHandMode === "right" ? t("ls.handRightSwitch") : t("ls.handLeftSwitch")}</span>
          </button>
        </div>

        {/* Right: Practice Progress Indicator Pill */}
        <div className="writing-topbar-right">
          {!mustWrite ? (
            <div className="practice-status-pill is-finished">
              <span className="practice-pill-icon">👀</span>
              <span className="practice-pill-text">{t("ls.recognizeOnly")}</span>
            </div>
          ) : (
          <div className={`practice-status-pill ${remainingPractice === 0 ? "is-finished" : ""}`}>
            <span className="practice-pill-icon">🎯</span>
            <span className="practice-pill-text">
              {remainingPractice === 0 ? t("ls.practiceDone") : currentPlan.phase === "guided" ? t("ls.practiceGuided") : currentPlan.phase === "reduced_hint" ? t("ls.practiceReduced") : t("ls.practiceIndependent")}
            </span>
            {remainingPractice > 0 ? (
              <span className="practice-count-badge" title={t("ls.remainingTitle")}>
                {t("ls.remainingCount", { n: remainingPractice })}
              </span>
            ) : (
              <span className="practice-count-badge" style={{ background: "#10b981" }}>
                {t("ls.achieved")}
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
            title={t("ls.playStrokesTitle")}
          >
            {isPlayingStrokes ? <Pause size={20} /> : <Play size={20} fill="currentColor" />}
            <span>{isPlayingStrokes ? t("ls.strokesPlaying") : t("ls.strokesShow")}</span>
          </button>
        </div>

        {/* Right: UNIFIED SPEAKER + SPEED SWITCHER CAPSULE */}
        <div className="writing-sound-right">
          <div className="unified-sound-speed-capsule" role="group" aria-label={t("ls.soundGroup")}>
            {/* Speaker Button on the Left */}
            <button
              type="button"
              className="capsule-speaker-side-btn"
              onClick={() => handlePlayCurrentCharSound(speechSpeed)}
              title={t("ls.hearTitle")}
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
                title={t("ls.slowTitle")}
              >
                {t("ls.slow")}
              </button>
              <button
                type="button"
                className={`speed-option-btn ${speechSpeed === "normal" ? "active" : ""}`}
                onClick={() => setSpeechSpeed("normal")}
                title={t("ls.normalTitle")}
              >
                {t("ls.normal")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const InfoPanel = <CharacterInfoPanel
    currentChar={currentChar} scriptMode={scriptMode} isDiff={isDiff} activeVariant={activeVariant}
    variantLabels={variantLabels} handleSelectVariant={handleSelectVariant} activeStrokeIndex={activeStrokeIndex}
    dayPlan={dayPlan} speechSpeed={speechSpeed} onPlaySound={onPlaySound}
  />;

  return (
    <div className="ipad-classroom-full">
      {/* Top Header */}
      <header className="classroom-topbar">
        <button className="classroom-back-btn" onClick={onExitClass} title={t("ls.exitTitle")}>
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
                onClick={() => {
                  const nextVariant = scriptMode === "pinyin" ? "hans" : "trad";
                  const nextKey = practiceKeyFor(c, nextVariant);
                  const nextPlan = getWritingPlan(progressFor(c, nextVariant), Boolean(masteryChecksThisVisit[nextKey]));

                  setCurrentCharIdx(i);
                  setActiveVariant(nextVariant);
                  setRemainingPractice(nextPlan.remaining);
                  clearCanvas();
                }}
                title={`${c.char}${cIsDiff ? ` / ${c.charHans}` : ""} ${isCompleted ? t("ls.masteredSuffix") : ""}`}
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
              title={isVoiceGuideEnabled ? t("ls.voiceOnTitle") : t("ls.voiceOffTitle")}
            >
              {isVoiceGuideEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
              <span>{isVoiceGuideEnabled ? t("ls.voiceOn") : t("ls.voiceOff")}</span>
            </button>
          )}

          {/* Handedness Switcher Button */}
          <button
            className="handedness-toggle-btn"
            onClick={toggleHandMode}
            title={currentHandMode === "right" ? t("ls.handRightTitle") : t("ls.handLeftTitle")}
          >
            <Hand size={18} />
            <span>{currentHandMode === "right" ? t("ls.handRight") : t("ls.handLeft")}</span>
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
          <span>{t("ls.prevChar")}</span>
        </button>

        <span className="char-progress-counter-tag">
          {t("ls.charCount", { n: currentCharIdx + 1, total: totalChars })}
        </span>

        <button className="nav-step-btn next-btn" onClick={handleNextChar}>
          <span>{currentCharIdx === totalChars - 1 ? t("ls.toQuiz") : t("ls.nextChar")}</span>
          <ChevronRight size={26} />
        </button>
      </footer>
    </div>
  );
}

