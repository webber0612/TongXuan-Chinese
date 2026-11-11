import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ListenButton } from "../../learning/ListenButton";
import { X } from "lucide-react";
import { BOOK1_LEVELS } from "../../../data/book1";
import type { CourseLevel, QuizQuestionItem } from "../../../data/learningPathData";
import type { DisplayLang, PhoneticAssist, PinkyPromisePact, ScriptMode, SpeechSpeed } from "../types";
import { createStageQuestionPaper } from "../../../lib/learning/questionBank";
import { appStorage } from "../../../lib/storage";
import { recordSkillAttempt, type SkillRecords } from "../../../lib/learning/skillRecords";
import { scheduleReviewResult } from "../../../lib/learning/reviewScheduler";
import { localDayKey } from "../../home/homeModel";

export function StageQuizExamModal({ targetLevel, scriptMode, displayLang, phoneticAssist, learnerId, learnerName, R, t, playSound, onClose, onPassExam }: {
  targetLevel: CourseLevel; scriptMode: ScriptMode; displayLang: DisplayLang; phoneticAssist: PhoneticAssist;
  learnerId: string;
  learnerName: string; R: (text: string) => ReactNode; t: (key: string, values?: Record<string, string | number>) => string;
  playSound: (text: string, speed?: SpeechSpeed, force?: boolean) => void; onClose: () => void;
  onPassExam: (earnedStars: number, score: number, coins: number, pact: PinkyPromisePact | null) => void;
}) {
  void learnerName; void scriptMode; void displayLang;
  const questions = useMemo<QuizQuestionItem[]>(() => targetLevel.type === "stage_quiz"
    ? createStageQuestionPaper(BOOK1_LEVELS, targetLevel.quizScope || [], phoneticAssist, Math.random)
    : targetLevel.quizQuestions || [], [targetLevel, phoneticAssist]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const current = questions[currentIdx];
  const correctCount = questions.filter((question) => question.options[answers[question.id]]?.isCorrect).length;
  const missed = questions.filter((question) => answers[question.id] === undefined || !question.options[answers[question.id]]?.isCorrect);
  const score = questions.length ? Math.round(correctCount / questions.length * 100) : 100;

  useEffect(() => {
    if (current?.speechKey && !isSubmitted) playSound(t(current.speechKey, current.promptValues), "normal", true);
  }, [current?.id, isSubmitted]);

  const submit = () => {
    setIsSubmitted(true);
    if (typeof window !== "undefined") {
      let records: SkillRecords = {};
      try { records = JSON.parse(appStorage.getItem("tongxuan_skill_records") || "{}"); } catch { records = {}; }
      for (const question of questions) {
        const target = question.learningTarget;
        if (!target) continue;
        const previous = records[`${learnerId}::${target.item}::${target.ability}`];
        const correct = Boolean(question.options[answers[question.id]]?.isCorrect);
        records = recordSkillAttempt(records, { learnerId, item: target.item, ability: target.ability as "listen" | "recognize", correct, at: new Date().toISOString(), day: localDayKey(new Date()), kind: target.kind });
        const key = `${learnerId}::${target.item}::${target.ability}`;
        if (records[key]) records[key] = scheduleReviewResult(records[key], correct, localDayKey(new Date()), !previous || previous.firstLearnedDay === localDayKey(new Date()));
      }
      appStorage.setItem("tongxuan_skill_records", JSON.stringify(records));
    }
  };

  return <div className="modal-backdrop exam-modal-backdrop">
    <div className="stage-quiz-modal-card animate-fade">
      <button className="modal-close-x" onClick={onClose} aria-label={t("closeLesson")}><X size={20} /></button>
      <header className="stage-quiz-header">
        <div className="quiz-header-badge"><span className="quiz-header-icon">📝</span><div>
          <h2 className="quiz-header-title">{targetLevel.title}</h2>
          <p className="quiz-header-scope">{t("stageExamScope", { count: questions.length })}</p>
        </div></div>
        {!isSubmitted && <div className="quiz-progress-pill"><span>{currentIdx + 1}/{questions.length}</span></div>}
      </header>
      {!isSubmitted && current ? <main className="stage-quiz-body">
        <div className="quiz-question-box">
          <span className="question-type-tag">{t(current.titleKey || "stageExamPrompt")}</span>
          <h3 className="quiz-question-prompt">{R(current.promptKey ? t(current.promptKey, current.promptValues) : current.prompt)}</h3>
          {current.audioText && <ListenButton key={current.id} text={current.audioText} onPlay={(text) => playSound(text, "listen", true)} />}
          <div className="quiz-options-grid-4">{current.options.map((option, index) => <button type="button" key={`${option.text}-${index}`} className={`quiz-option-card ${answers[current.id] === index ? "is-selected" : ""}`} onClick={() => {
            setAnswers((previous) => ({ ...previous, [current.id]: index }));
            playSound(option.text, "normal", true);
          }}>{R(option.text)}</button>)}</div>
        </div>
        <footer className="quiz-footer-actions">
          <button className="quiz-nav-btn prev-btn" disabled={currentIdx === 0} onClick={() => setCurrentIdx((index) => index - 1)}>{t("stageExamPrevious")}</button>
          {currentIdx < questions.length - 1
            ? <button className="quiz-nav-btn next-btn" disabled={answers[current.id] === undefined} onClick={() => setCurrentIdx((index) => index + 1)}>{t("stageExamNext")}</button>
            : <button className="quiz-submit-btn" disabled={Object.keys(answers).length < questions.length} onClick={submit}>{t("stageExamSubmit")}</button>}
        </footer>
      </main> : <section className="stage-quiz-result-view">
        <h3>{t("stageExamComplete")}</h3>
        <p>{t("stageExamScore", { correct: correctCount, total: questions.length })}</p>
        {missed.length > 0 && <><h4>{t("stageExamRehearse")}</h4><ul>{missed.map((question) => <li key={question.id}>{question.learningTarget?.item || question.prompt}</li>)}</ul></>}
        <button className="quiz-submit-btn" onClick={() => onPassExam(0, score, 0, null)}>{t("closeLesson")}</button>
      </section>}
    </div>
  </div>;
}
