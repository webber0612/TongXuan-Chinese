import { appStorage, getDeletedLearnerIds, setDeletedLearnerIds } from "../../lib/storage";
import { autoSyncDrive } from "../../lib/googleDriveSync";
import { playVoiceClips } from "../../lib/voiceClips";
import { alignBook1Progress, BOOK1_LEVELS } from "../../data/book1";
import { useState,useEffect,useRef,type ReactNode } from "react";
import { renderRuby } from "../../lib/chinesePhonetics";
import { useLocale } from "../../lib/i18n";
import {
TONGXUAN_AUTHORED_DRAFT_LEVELS,
type CourseLevel,getLearnerLevelsProgress
} from "../../data/learningPathData";

import { ScriptMode,DisplayLang,PhoneticAssist,HandMode,SpeechSpeed,DailyDayPlan,ChildLearner } from "./types";
import { translateUi } from "./uiText";
import { courseLevelToDayPlan } from "./dayPlan";
import { DEFAULT_LEARNERS } from "./defaultLearners";
import { DISPLAY_LANGUAGE_CONFIRMED_KEY, type FirstRunResult } from "../onboarding/FirstRunSetup";
import { VOICE_PHRASES } from "../../data/voicePhrases";

export interface ChildPortalProps {
  /** Name of the profile selected in the shell; matched against local learners. */
  activeChildName?: string;
}

/** State and handlers for the child portal; the page and its views only render from this. */
/**
 * Browser speech is only the fallback for text without a recorded clip. Halving its rate
 * (tried on 2026-11-04) made built-in voices sound broken, so it stays near conversational pace.
 */
const FALLBACK_SPEECH_RATES: Record<SpeechSpeed, number> = { normal: 0.8, listen: 0.7, slow: 0.55 };

export function useChildPortalController({ activeChildName }: ChildPortalProps) {
  // Learner Profiles Storage
  const [learners, setLearners] = useState<ChildLearner[]>(() => {
    const saved = appStorage.getItem("tongxuan_learners_list");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    return DEFAULT_LEARNERS;
  });

  const [activeLearnerId, setActiveLearnerId] = useState<string>(() => {
    const saved = appStorage.getItem("tongxuan_active_learner_id");
    return saved || "learner-1";
  });

  useEffect(() => {
    const refreshFromSync = () => {
      const saved = appStorage.getItem("tongxuan_learners_list");
      if (saved) setLearners(JSON.parse(saved) as ChildLearner[]);
      setActiveLearnerId(appStorage.getItem("tongxuan_active_learner_id") || "learner-1");
    };
    window.addEventListener("tongxuan-sync-applied", refreshFromSync);
    return () => window.removeEventListener("tongxuan-sync-applied", refreshFromSync);
  }, []);

  const activeLearner = (activeChildName ? learners.find((l) => l.name.trim().toLowerCase() === activeChildName.trim().toLowerCase()) : null) || learners.find((l) => l.id === activeLearnerId) || learners[0] || DEFAULT_LEARNERS[0];

  // Helper to update active learner data and persist
  const updateActiveLearner = (updater: Partial<ChildLearner> | ((prev: ChildLearner) => ChildLearner)) => {
    setLearners((prev) => {
      const updated = prev.map((l) => {
        if (l.id === activeLearnerId) {
          return typeof updater === "function" ? updater(l) : { ...l, ...updater };
        }
        return l;
      });
      appStorage.setItem("tongxuan_learners_list", JSON.stringify(updated));
      return updated;
    });
  };

  // 關卡編號 (預設為當前未鎖定的關卡)
  const [selectedLevelNum, setSelectedLevelNum] = useState<number>(() => {
    const cur = alignBook1Progress(activeLearner.book1Progress).find((p) => p.status === "current");
    return cur ? cur.levelNumber : 1;
  });

  // 階段測驗券 / 榮譽大考 Modal 狀態
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [activeQuizTargetLevel, setActiveQuizTargetLevel] = useState<CourseLevel | null>(null);
  const [achievementsModalOpen, setAchievementsModalOpen] = useState(false);

  const scriptMode: ScriptMode = activeLearner.scriptMode || "dual";
  const phoneticAssist: PhoneticAssist = activeLearner.phoneticAssist || "zhuyin";
  const handMode: HandMode = activeLearner.handMode || "right";
  const learnerPoints = activeLearner.points || { coins: 0, stars: 0 };
  const learnerLevelsProgress = alignBook1Progress(activeLearner.book1Progress);
  const completedCount = activeLearner.book1Progress?.filter((entry) => entry.status === "completed").length || 0;
  const previousCompletedCount = useRef(completedCount);
  useEffect(() => {
    if (completedCount > previousCompletedCount.current) void autoSyncDrive();
    previousCompletedCount.current = completedCount;
  }, [completedCount]);

  // One display language for the whole app: the shell, this portal and every modal read the same state.
  const { language: displayLang, setLanguage: setDisplayLang } = useLocale();

  const [isDarkEyeCare, setIsDarkEyeCare] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [parentLockOpen, setParentLockOpen] = useState(false);
  const [chestModalOpen, setChestModalOpen] = useState(false);
  const [inClassroom, setInClassroom] = useState(false);
  const [classroomMode, setClassroomMode] = useState<"text" | "char" | "vocab" | "idiom">("char");
  const [classroomInitialStep, setClassroomInitialStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  const [rewardsShopModalOpen, setRewardsShopModalOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [aboutInitialTab, setAboutInitialTab] = useState<"about" | "roadmap" | "legal" | "disclaimer">("about");
  const [customPracticePlan, setCustomPracticePlan] = useState<DailyDayPlan | null>(null);
  // "full": brand-new family, run every setup step. "language": a family that set up before
  // the language step existed, so only ask which language the app should speak.
  const [onboardingMode, setOnboardingMode] = useState<"full" | "language" | null>(() => {
    if (typeof window === "undefined") return null;
    if (import.meta.env.MODE === "test") return null;
    if (!appStorage.getItem("tongxuan_onboarded")) return "full";
    return appStorage.getItem(DISPLAY_LANGUAGE_CONFIRMED_KEY) ? null : "language";
  });
  const onboardingOpen = onboardingMode !== null;
  const setOnboardingOpen = (open: boolean) => setOnboardingMode(open ? "full" : null);

  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    if (!menuOpen) return;
    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [menuOpen]);

  // Global Eye-Care Dark Mode Background Sync
  useEffect(() => {
    if (isDarkEyeCare) {
      document.documentElement.classList.add("is-dark-eyecare-global");
      document.body.classList.add("is-dark-eyecare-global");
    } else {
      document.documentElement.classList.remove("is-dark-eyecare-global");
      document.body.classList.remove("is-dark-eyecare-global");
    }
    return () => {
      document.documentElement.classList.remove("is-dark-eyecare-global");
      document.body.classList.remove("is-dark-eyecare-global");
    };
  }, [isDarkEyeCare]);

  // UI Translation Helper
  const t = (key: string, values?: Record<string, string | number>) => translateUi(displayLang, key, values);

  const updateScriptMode = (mode: ScriptMode) => {
    updateActiveLearner({ scriptMode: mode });
  };

  const updatePhoneticAssist = (mode: PhoneticAssist) => {
    updateActiveLearner({ phoneticAssist: mode });
  };

  const updateHandMode = (mode: HandMode) => {
    updateActiveLearner({ handMode: mode });
  };

  // Chinese Ruby Annotation Helper
  const R = (text: string, customScriptMode?: ScriptMode, customClass?: string): ReactNode => {
    if (phoneticAssist === "off") {
      return <span className={customClass}>{text}</span>;
    }
    const mode = phoneticAssist === "pinyin" ? "pinyin" : "zhuyin";
    return renderRuby(text, true, customScriptMode || mode, customClass);
  };

  // 背景語音導讀開關
  const [isVoiceGuideEnabled, setIsVoiceGuideEnabled] = useState<boolean>(() => {
    const saved = appStorage.getItem("tongxuan_voice_guide");
    return saved === "true";
  });

  const toggleVoiceGuide = () => {
    setIsVoiceGuideEnabled((prev) => {
      const next = !prev;
      appStorage.setItem("tongxuan_voice_guide", next ? "true" : "false");
      return next;
    });
  };

  function startLessonAtStep(step: 1 | 2 | 3 | 4 | 5, mode: "text" | "char" | "vocab" | "idiom" = "char") {
    setCustomPracticePlan(null);
    setClassroomInitialStep(step);
    setClassroomMode(mode);
    setInClassroom(true);
  }

  const handleOnboardingComplete = (config: FirstRunResult) => {
    appStorage.setItem("tongxuan_onboarded", "true");
    appStorage.setItem(DISPLAY_LANGUAGE_CONFIRMED_KEY, "true");
    setDisplayLang(config.displayLang);
    const languageOnly = onboardingMode === "language";
    setOnboardingMode(null);
    if (languageOnly || !config.profile) return;
    const { profile } = config;
    appStorage.setItem("tongxuan_hand_mode", profile.handMode);
    updateActiveLearner({
      name: profile.name,
      avatar: profile.avatar,
      scriptMode: profile.scriptMode,
      handMode: profile.handMode,
      ...(profile.age ? { age: profile.age } : {})
    });
  };

  const selectedLevel = BOOK1_LEVELS.find((l) => l.levelNumber === selectedLevelNum) || BOOK1_LEVELS[0];
  const selectedLevelProgress = learnerLevelsProgress.find((p) => p.levelNumber === selectedLevelNum) || {
    levelNumber: selectedLevelNum,
    status: selectedLevelNum === 1 ? ("current" as const) : ("locked" as const),
    completedAt: null,
    starsEarned: 0,
    score: null,
    masteryStatus: selectedLevelNum === 1 ? ("IN_PROGRESS" as const) : ("NOT_STARTED" as const),
    softUnlocked: selectedLevelNum === 1
  };

  const selectedDay: DailyDayPlan = courseLevelToDayPlan(selectedLevel, selectedLevelProgress);

  const launchStageQuiz = (level: CourseLevel) => {
    setActiveQuizTargetLevel(level);
    setQuizModalOpen(true);
  };

  const handleSelectLearner = (id: string) => {
    setActiveLearnerId(id);
    appStorage.setItem("tongxuan_active_learner_id", id);
    setLoginModalOpen(false);
    const chosen = learners.find((l) => l.id === id);
    if (chosen) {
      const curLvl = alignBook1Progress(chosen.book1Progress).find((p) => p.status === "current");
      if (curLvl) setSelectedLevelNum(curLvl.levelNumber);
      playSound(VOICE_PHRASES.welcomeBack);
    }
  };

  const handleDeleteLearner = (id: string) => {
    if (learners.length <= 1) {
      alert("系統中至少需要保留一位學習者帳號喔！");
      return;
    }
    const target = learners.find((l) => l.id === id);
    if (!target) return;
    if (confirm(`確定要刪除學習者「${target.name}」的紀錄嗎？刪除後無法恢復。`)) {
      setDeletedLearnerIds({ ...getDeletedLearnerIds(), [id]: new Date().toISOString() });
      const nextList = learners.filter((l) => l.id !== id);
      setLearners(nextList);
      appStorage.setItem("tongxuan_learners_list", JSON.stringify(nextList));
      if (activeLearnerId === id) {
        const nextActiveId = nextList[0].id;
        setActiveLearnerId(nextActiveId);
        appStorage.setItem("tongxuan_active_learner_id", nextActiveId);
      }
    }
  };

  const handleAddLearner = (newLearner: ChildLearner) => {
    const updated = [...learners, newLearner];
    setLearners(updated);
    setActiveLearnerId(newLearner.id);
    appStorage.setItem("tongxuan_learners_list", JSON.stringify(updated));
    appStorage.setItem("tongxuan_active_learner_id", newLearner.id);
    setSelectedLevelNum(1);
    setLoginModalOpen(false);
    playSound(VOICE_PHRASES.welcomeNew);
  };

  // 家長在後台贈送點數給孩子
  const handleParentGiftPoints = (coins: number, stars: number, note: string) => {
    updateActiveLearner((prev) => ({
      ...prev,
      points: {
        coins: prev.points.coins + coins,
        stars: prev.points.stars + stars
      }
    }));
    alert(`🎉 成功贈送 🪙 ${coins} 金幣 與 ⭐ ${stars} 星星 給「${activeLearner.name}」！\n附言：${note}`);
  };

  // Story line audio playback & kid repeat recording state
  const [activeRecordingLineIdx, setActiveRecordingLineIdx] = useState<number | null>(null);
  const [linePraiseMessages, setLinePraiseMessages] = useState<Record<number, string>>({});

  const handlePlaySingleLine = (text: string) => {
    playSound(text, "normal", true);
  };

  const handleToggleRecordLine = (lineIdx: number, targetText: string) => {
    try {
      if (activeRecordingLineIdx === lineIdx) {
        setActiveRecordingLineIdx(null);
        setLinePraiseMessages((prev) => ({
          ...prev,
          [lineIdx]: "🌟 復誦完成！大聲念得非常棒！🪙 +2 金幣"
        }));
        updateActiveLearner((prev) => ({
          ...prev,
          points: { ...prev.points, coins: prev.points.coins + 2 }
        }));
        playSound(VOICE_PHRASES.readAloudGreat, "normal", true);
      } else {
        setActiveRecordingLineIdx(lineIdx);
        setLinePraiseMessages((prev) => ({
          ...prev,
          [lineIdx]: "🎙️ 正在聆聽小朋友朗讀... 讀完請再按一次結束！"
        }));

        const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (SpeechRec) {
          try {
            const rec = new SpeechRec();
            rec.lang = scriptMode === "pinyin" ? "zh-CN" : "zh-TW";
            rec.continuous = false;
            rec.interimResults = false;
            rec.onresult = (evt: any) => {
              try {
                const transcript = evt?.results?.[0]?.[0]?.transcript || targetText;
                setActiveRecordingLineIdx(null);
                setLinePraiseMessages((prev) => ({
                  ...prev,
                  [lineIdx]: `🌟 讀得太棒了：「${transcript}」！🪙 +2 金幣`
                }));
                updateActiveLearner((prev) => ({
                  ...prev,
                  points: { ...prev.points, coins: prev.points.coins + 2 }
                }));
                playSound(VOICE_PHRASES.readAloudSpirited, "normal", true);
              } catch (e) {}
            };
            rec.onerror = () => {
              // Graceful error fallback
            };
            rec.onend = () => {
              // Ensure recording state resets smoothly
            };
            rec.start();
          } catch (e) {}
        }

        // Automatic fallback timer for child engagement (4 seconds)
        setTimeout(() => {
          setActiveRecordingLineIdx((curr) => {
            if (curr === lineIdx) {
              setLinePraiseMessages((prev) => ({
                ...prev,
                [lineIdx]: "🌟 復誦完成！大聲朗讀很清晰！🪙 +2 金幣"
              }));
              updateActiveLearner((prev) => ({
                ...prev,
                points: { ...prev.points, coins: prev.points.coins + 2 }
              }));
              playSound(VOICE_PHRASES.readAloudSpirited, "normal", true);
              return null;
            }
            return curr;
          });
        }, 4000);
      }
    } catch (err) {
      console.error("Speech repeat error:", err);
      setActiveRecordingLineIdx(null);
    }
  };

  const playSound = (text: string, speed: SpeechSpeed = "normal", force = false) => {
    if (!isVoiceGuideEnabled && !force) {
      return;
    }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    if (playVoiceClips(text, speed)) return;
    if ("speechSynthesis" in window) {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = scriptMode === "zhuyin" ? "zh-TW" : scriptMode === "pinyin" ? "zh-CN" : "zh-TW";
      utter.rate = FALLBACK_SPEECH_RATES[speed];
      utter.pitch = 1.08;
      window.speechSynthesis.speak(utter);
    }
  };

  return {
    activeChildName,
    learners,
    setLearners,
    activeLearnerId,
    setActiveLearnerId,
    activeLearner,
    updateActiveLearner,
    selectedLevelNum,
    setSelectedLevelNum,
    quizModalOpen,
    setQuizModalOpen,
    activeQuizTargetLevel,
    setActiveQuizTargetLevel,
    achievementsModalOpen,
    setAchievementsModalOpen,
    scriptMode,
    phoneticAssist,
    handMode,
    learnerPoints,
    learnerLevelsProgress,
    displayLang,
    setDisplayLang,
    isDarkEyeCare,
    setIsDarkEyeCare,
    menuOpen,
    setMenuOpen,
    loginModalOpen,
    setLoginModalOpen,
    parentLockOpen,
    setParentLockOpen,
    chestModalOpen,
    setChestModalOpen,
    inClassroom,
    setInClassroom,
    classroomMode,
    setClassroomMode,
    classroomInitialStep,
    setClassroomInitialStep,
    rewardsShopModalOpen,
    setRewardsShopModalOpen,
    aboutModalOpen,
    setAboutModalOpen,
    aboutInitialTab,
    setAboutInitialTab,
    customPracticePlan,
    setCustomPracticePlan,
    onboardingOpen,
    onboardingMode,
    setOnboardingOpen,
    menuRef,
    t,
    updateScriptMode,
    updatePhoneticAssist,
    updateHandMode,
    R,
    isVoiceGuideEnabled,
    setIsVoiceGuideEnabled,
    toggleVoiceGuide,
    startLessonAtStep,
    handleOnboardingComplete,
    selectedLevel,
    selectedLevelProgress,
    selectedDay,
    launchStageQuiz,
    handleSelectLearner,
    handleDeleteLearner,
    handleAddLearner,
    handleParentGiftPoints,
    activeRecordingLineIdx,
    setActiveRecordingLineIdx,
    linePraiseMessages,
    setLinePraiseMessages,
    handlePlaySingleLine,
    handleToggleRecordLine,
    playSound,
  };
}

export type ChildPortalController = ReturnType<typeof useChildPortalController>;
