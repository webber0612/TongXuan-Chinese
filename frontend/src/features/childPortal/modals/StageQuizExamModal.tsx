import { useState,type ReactNode } from "react";
import { ListenButton } from "../../learning/ListenButton";
import { useUiText } from "../useUiText";
import {
Volume2,X
} from "lucide-react";
import {
TONGXUAN_AUTHORED_DRAFT_LEVELS,
type CourseLevel,type QuizQuestionItem,generateQuizPaper
} from "../../../data/learningPathData";

import { ScriptMode,DisplayLang,PhoneticAssist,SpeechSpeed,PinkyPromisePact } from "../types";
import { VOICE_PHRASES } from "../../../data/voicePhrases";
/* ========================================================
   6. 階段檢核測驗券 & 全冊大驗收互動考場 (Stage Quiz & Milestone Exam Modal)
   - 幸運開箱抽 100~200 金幣
   - 「🤙 學習打勾勾約定」3 天連續打卡獎勵翻倍機制
   ======================================================== */
export function StageQuizExamModal({
  targetLevel,
  scriptMode,
  displayLang,
  phoneticAssist,
  learnerName,
  R,
  playSound,
  onClose,
  onPassExam
}: {
  targetLevel: CourseLevel;
  scriptMode: ScriptMode;
  displayLang: DisplayLang;
  phoneticAssist: PhoneticAssist;
  learnerName: string;
  R: (text: string) => ReactNode;
  playSound: (text: string, speed?: SpeechSpeed, force?: boolean) => void;
  onClose: () => void;
  onPassExam: (earnedStars: number, score: number, coins: number, pact: PinkyPromisePact | null) => void;
}) {
  const t = useUiText();
  const [questions, setQuestions] = useState<QuizQuestionItem[]>(() =>
    targetLevel.quizQuestions && targetLevel.quizQuestions.length > 0
      ? targetLevel.quizQuestions
      : generateQuizPaper(targetLevel, TONGXUAN_AUTHORED_DRAFT_LEVELS)
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [examScore, setExamScore] = useState(0);

  // Lucky Chest & Pinky Promise States
  const [drawnChestCoins, setDrawnChestCoins] = useState<number | null>(null);
  const [isChestOpened, setIsChestOpened] = useState(false);
  const [showPactDialog, setShowPactDialog] = useState(false);

  const isMilestone = targetLevel.type === "milestone_exam";
  const currentQ = questions[currentIdx];
  const totalQuestions = questions.length;
  const answeredCount = Object.keys(selectedAnswers).length;

  const handleSelectOption = (optIdx: number) => {
    if (isSubmitted) return;
    const newAnswers = { ...selectedAnswers, [currentQ.id]: optIdx };
    setSelectedAnswers(newAnswers);
    const chosenOpt = currentQ.options[optIdx];
    if (chosenOpt) {
      playSound(chosenOpt.text, "normal", true);
    }
  };

  const handleSubmitExam = () => {
    let correct = 0;
    questions.forEach((q) => {
      const chosen = selectedAnswers[q.id];
      if (chosen !== undefined && q.options[chosen]?.isCorrect) {
        correct++;
      }
    });
    const finalScore = totalQuestions > 0 ? Math.round((correct / totalQuestions) * 100) : 100;
    setExamScore(finalScore);
    setIsSubmitted(true);

    if (finalScore >= 60) {
      // 隨機抽取 100 ~ 200 金幣
      const randomCoins = Math.floor(100 + Math.random() * 101);
      setDrawnChestCoins(randomCoins);
      playSound(VOICE_PHRASES.quizPassed, "normal", true);
    } else {
      playSound(VOICE_PHRASES.quizAlmost, "normal", true);
    }
  };

  const handleOpenLuckyChest = () => {
    setIsChestOpened(true);
    playSound(VOICE_PHRASES.chestOpened, "normal", true);
    setShowPactDialog(true);
  };

  const handleAcceptPinkyPromise = () => {
    const stars = examScore >= 90 ? 3 : examScore >= 70 ? 2 : 1;
    const totalCoins = (isMilestone ? 100 : 30) + (drawnChestCoins || 100);
    const pact: PinkyPromisePact = {
      bonusCoins: drawnChestCoins || 100,
      requiredDays: 3,
      currentDays: 0,
      startDate: new Date().toLocaleDateString(),
      isCompleted: false,
      rewardClaimed: false
    };
    playSound(VOICE_PHRASES.pinkyPromise, "normal", true);
    onPassExam(stars, examScore, totalCoins, pact);
  };

  const handleDeclinePinkyPromise = () => {
    const stars = examScore >= 90 ? 3 : examScore >= 70 ? 2 : 1;
    const totalCoins = (isMilestone ? 100 : 30) + (drawnChestCoins || 100);
    onPassExam(stars, examScore, totalCoins, null);
  };

  return (
    <div className="modal-backdrop exam-modal-backdrop">
      <div className="stage-quiz-modal-card animate-fade">
        <button className="modal-close-x" onClick={onClose} aria-label={t("ls.closeExam")}>
          <X size={20} />
        </button>

        {/* Exam Header */}
        <div className="stage-quiz-header">
          <div className="quiz-header-badge">
            <span className="quiz-header-icon">{isMilestone ? "👑" : "📝"}</span>
            <div>
              <h2 className="quiz-header-title">
                {isMilestone ? t("ls.milestoneTitle") : targetLevel.title}
              </h2>
              <p className="quiz-header-scope">
                {t("ls.quizScope", { a: targetLevel.quizScope?.[0] ?? "", b: targetLevel.quizScope?.[targetLevel.quizScope.length - 1] ?? "" })}
              </p>
            </div>
          </div>
          {!isSubmitted && (
            <div className="quiz-progress-pill">
              <span>{t("ls.quizProgress", { n: answeredCount, total: totalQuestions })}</span>
              <div className="quiz-progress-bar-track">
                <div
                  className="quiz-progress-bar-fill"
                  style={{ width: `${totalQuestions > 0 ? (answeredCount / totalQuestions) * 100 : 0}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Exam Body */}
        {!isSubmitted ? (
          <div className="stage-quiz-body">
            {currentQ && (
              <div className="quiz-question-box">
                <div className="question-type-tag-row">
                  <span className="question-type-tag">
                    第 {currentIdx + 1} 題 · {currentQ.title}
                  </span>
                </div>

                <h3 className="quiz-question-prompt">{R(currentQ.prompt)}</h3>
                {currentQ.audioText && (
                  <ListenButton key={currentQ.id} text={currentQ.audioText} onPlay={(text) => playSound(text, "listen", true)} />
                )}

                <div className="quiz-options-grid-4">
                  {currentQ.options.map((opt, optIdx) => {
                    const isSelected = selectedAnswers[currentQ.id] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        className={`quiz-option-card ${isSelected ? "is-selected" : ""}`}
                        onClick={() => handleSelectOption(optIdx)}
                      >
                        <span className="option-letter-badge">
                          {["A", "B", "C", "D"][optIdx]}
                        </span>
                        <div className="option-text-group">
                          {/* Listening options show the bare character: phonetic hints would give the answer away. */}
                          <span className="option-main-text">{currentQ.audioText ? opt.text : R(opt.text)}</span>
                          {opt.subText && !currentQ.audioText && (
                            <span className="option-sub-text">{opt.subText}</span>
                          )}
                        </div>
                        {isSelected && <span className="option-check-icon">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Bottom Controls */}
            <div className="quiz-footer-actions">
              <button
                type="button"
                className="quiz-nav-btn prev-btn"
                disabled={currentIdx === 0}
                onClick={() => {
                  setCurrentIdx((prev) => Math.max(0, prev - 1));
                }}
              >
                {t("ls.prevQ")}
              </button>

              {currentIdx < totalQuestions - 1 ? (
                <button
                  type="button"
                  className="quiz-nav-btn next-btn"
                  onClick={() => {
                    setCurrentIdx((prev) => Math.min(totalQuestions - 1, prev + 1));
                  }}
                >
                  {t("ls.nextQ")}
                </button>
              ) : (
                <button
                  type="button"
                  className="quiz-submit-btn"
                  onClick={handleSubmitExam}
                >
                  {t("ls.submitExam")}
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Result & Lucky Chest Celebration Screen */
          <div className="stage-quiz-result-view">
            <div className={`quiz-result-card ${examScore >= 60 ? "is-passed" : "is-failed"}`}>
              <div className="result-celebration-emoji">
                {examScore >= 90 ? "🏆" : examScore >= 60 ? "🎉" : "💪"}
              </div>
              <h3 className="result-title">
                {examScore >= 90
                  ? t("ls.resultTop")
                  : examScore >= 60
                  ? t("ls.resultPass")
                  : t("ls.resultRetry")}
              </h3>

              <div className="result-score-pill">
                <span className="score-val">{examScore}</span>
                <span className="score-unit">{t("ls.scoreUnit")}</span>
              </div>

              {/* Lucky Chest Opening Section for Passing Students */}
              {examScore >= 60 && (
                <div className="lucky-chest-card-section animate-fade">
                  {!isChestOpened ? (
                    <div className="lucky-chest-closed-box">
                      <div className="chest-pulsing-icon" onClick={handleOpenLuckyChest}>
                        🎁
                      </div>
                      <h4>{t("ls.chestTitle")}</h4>
                      <button
                        type="button"
                        className="open-lucky-chest-btn"
                        onClick={handleOpenLuckyChest}
                      >
                        {t("ls.chestOpen")}
                      </button>
                    </div>
                  ) : (
                    <div className="lucky-chest-opened-box animate-fade">
                      <div className="chest-opened-icon">🌟 🪙 🌟</div>
                      <h4 className="chest-drawn-title">
                        {t("ls.chestWon", { n: drawnChestCoins ?? 0 })}
                      </h4>

                      {/* Pinky Promise Offer Section */}
                      {showPactDialog && (
                        <div className="pinky-promise-callout-box animate-fade">
                          <div className="pact-header-row">
                            <span className="pact-icon">🤙</span>
                            <strong>{t("ls.pactTitle")}</strong>
                          </div>
                          <p className="pact-desc">
                            {t("ls.pactDesc", { n: drawnChestCoins ?? 0 })}
                          </p>
                          <div className="pact-actions-row">
                            <button
                              type="button"
                              className="accept-pact-btn"
                              onClick={handleAcceptPinkyPromise}
                            >
                              {t("ls.pactAccept")}
                            </button>
                            <button
                              type="button"
                              className="decline-pact-btn"
                              onClick={handleDeclinePinkyPromise}
                            >
                              {t("ls.pactDecline")}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Milestone Certificate for Level 25 */}
              {isMilestone && examScore >= 60 && (
                <div className="milestone-diploma-certificate">
                  <div className="certificate-inner-border">
                    <div className="cert-header">
                      <span className="cert-badge">🏅</span>
                      <h4 className="cert-title">{t("ls.certTitle")}</h4>
                    </div>
                    <p className="cert-recipient">
                      {t("ls.certRecipient", { name: learnerName })}
                    </p>
                    <p className="cert-body">
                      {t("ls.certBody")}
                    </p>
                    <div className="cert-footer">
                      <span className="cert-date">{t("ls.certDate", { date: new Date().toLocaleDateString() })}</span>
                      <span className="cert-seal">{t("ls.certSeal")}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Review Questions Accordion */}
              <div className="quiz-review-list">
                <h4 className="review-title">{t("ls.reviewTitle")}</h4>
                {questions.map((q, idx) => {
                  const chosen = selectedAnswers[q.id];
                  const isCorrect = chosen !== undefined && q.options[chosen]?.isCorrect;
                  const correctOpt = q.options.find((o) => o.isCorrect);
                  return (
                    <div key={q.id} className={`review-q-item ${isCorrect ? "is-correct" : "is-wrong"}`}>
                      <div className="review-q-header">
                        <span className="review-q-status">{isCorrect ? t("ls.answerCorrect") : t("ls.answerWrong")}</span>
                        <span className="review-q-prompt">{t("ls.reviewPrompt", { n: idx + 1, prompt: q.prompt })}</span>
                      </div>
                      <p className="review-q-ans">
                        <strong>{t("ls.correctAnswer")}</strong>{correctOpt?.text} {correctOpt?.subText ? `(${correctOpt.subText})` : ""} · {q.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>

              {examScore < 60 && (
                <div className="result-actions-row">
                  <button
                    type="button"
                    className="result-retry-btn"
                    onClick={() => {
                      setIsSubmitted(false);
                      setCurrentIdx(0);
                      setSelectedAnswers({});
                    }}
                  >
                    {t("ls.retryExam")}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

