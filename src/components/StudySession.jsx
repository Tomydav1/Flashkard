import { useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Brain,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  CheckCircle,
  Clock,
  Layers,
  PlayCircle,
  Eye
} from "lucide-react";
import useSRS from "../hooks/useSRS";
import { parseMarkdown } from "../utils/markdownParser";
import { getCdaLevel } from "../lib/cda";
import "./StudySession.scss";

const GRADE_LABELS = [
  { grade: 0, label: "Again", sublabel: "Complete blank", className: "g0" },
  { grade: 1, label: "Hard", sublabel: "Wrong but close", className: "g1" },
  { grade: 2, label: "Difficult", sublabel: "Correct with effort", className: "g2" },
  { grade: 3, label: "Good", sublabel: "Correct with hesitation", className: "g3" },
  { grade: 4, label: "Easy", sublabel: "Correct with ease", className: "g4" },
  { grade: 5, label: "Perfect", sublabel: "Instant recall", className: "g5" },
];

const StudySession = ({
  dueCards = [],
  updateCardSRS,
  getLastStudiedCardByCourse,
  getLastStudiedCard,
  cards = [],
}) => {
  const location = useLocation();
  // courseName comes from router state when navigating from Courses page.
  // If no explicit course is provided, fall back to the last-studied course.
  const explicitCourseName = location.state?.courseName ?? null;

  const [cardHistory, setCardHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const lastStudiedCard = getLastStudiedCard();
  const courseName = explicitCourseName ?? lastStudiedCard?.course_name ?? null;

  const filteredDueCards = courseName
    ? dueCards.filter((c) => c.course_name === courseName)
    : dueCards;

  const filteredAllCards = courseName
    ? cards.filter((c) => c.course_name === courseName)
    : cards;

  // Cards the hook uses to seed a FRESH session (only read at startSession time)
  const liveSessionCards =
    filteredDueCards.length > 0 ? filteredDueCards : filteredAllCards;

  const displayLastStudiedCard = courseName
    ? getLastStudiedCardByCourse(courseName)
    : lastStudiedCard;

  const {
    currentCard,
    remainingCount,
    originalTotal,
    sessionTotal,
    showAnswer,
    sessionComplete,
    hasUnfinishedSession,
    isActive,
    revealAnswer,
    startSession,
    gradeCard,
    resetSession,
  } = useSRS(liveSessionCards, updateCardSRS, courseName);

  // ── Card history (previous card nav) ────────────────────────────────────
  const isViewingHistory = historyIndex > 0;
  const activeCard = isViewingHistory
    ? cardHistory[cardHistory.length - historyIndex]
    : currentCard;
  const activeShowAnswer = isViewingHistory ? true : showAnswer;
  const canGoPrevious = cardHistory.length > 0 && historyIndex < cardHistory.length;

  const handleGradeCard = (grade) => {
    if (!currentCard) return;
    setCardHistory((h) => [...h, currentCard]);
    setHistoryIndex(0);
    gradeCard(grade);
  };

  const handlePreviousCard = () => {
    if (historyIndex < cardHistory.length) setHistoryIndex((i) => i + 1);
  };

  const handleReset = () => {
    setCardHistory([]);
    setHistoryIndex(0);
    resetSession();
  };

  // ── Session Complete ─────────────────────────────────────────────────────
  if (sessionComplete) {
    return (
      <div className="study">
        <div className="study__complete">
          <CheckCircle size={52} strokeWidth={1.2} />
          <h2>Session Complete!</h2>
          <p>
            {courseName
              ? `You've reviewed all ${filteredDueCards.length > 0 ? "due" : ""} cards for ${courseName}`
              : "You've reviewed all your cards"}
          </p>
          <div className="study__complete-stats">
            <div className="study__complete-stat">
              <span>{originalTotal}</span>
              <label>Cards Reviewed</label>
            </div>
          </div>
          <button className="btn btn--primary" onClick={handleReset}>
            <RotateCcw size={15} />
            Start Over
          </button>
        </div>
      </div>
    );
  }

  // ── Landing / Pre-session ────────────────────────────────────────────────
  // Show landing when not yet active. isActive is true when a session was
  // restored from storage on mount (user navigated away mid-session).
  if (!isActive) {
    const hasDue = filteredDueCards.length > 0;
    const cardCount = liveSessionCards.length;

    return (
      <div className="study">
        <div className="page-header">
          <h1 className="page-header__title">
            {courseName ? `Study · ${courseName}` : "Study Session"}
          </h1>
          <p className="page-header__subtitle">
            {cardCount > 0
              ? `${cardCount} card${cardCount > 1 ? "s" : ""} ${hasDue ? "due for review" : "available for review"}`
              : "No cards available"}
          </p>
        </div>

        {lastStudiedCard && (
          <div className="study__last">
            <div className="study__last-header">
              <Clock size={14} />
              <span>Last Studied</span>
            </div>
            <div className="card study__last-card">
              <div className="study__last-meta">
                <span className="study__last-course">{lastStudiedCard.course_name}</span>
                <span className={`preview-card__cda cda--${getCdaLevel(lastStudiedCard.cda_score)}`}>
                  CDA {lastStudiedCard.cda_score}
                </span>
              </div>
              <p className="study__last-front">{lastStudiedCard.front}</p>
              <div
                className="study__last-back markdown-content"
                dangerouslySetInnerHTML={{ __html: parseMarkdown(lastStudiedCard.back) }}
              />
            </div>
          </div>
        )}

        {cardCount > 0 && (
          <div className="study__start-actions">
            <button
              className="btn btn--primary study__start-btn"
              onClick={startSession}
            >
              {hasUnfinishedSession ? (
                <><PlayCircle size={16} /> Continue Session · {remainingCount} Left</>
              ) : hasDue ? (
                <><Brain size={16} /> Start Session · {filteredDueCards.length} Due</>
              ) : (
                <><Brain size={16} /> Review All Cards · {filteredAllCards.length} Total</>
              )}
            </button>

            {hasUnfinishedSession && (
              <button
                className="btn btn--secondary study__start-btn"
                onClick={handleReset}
              >
                <RotateCcw size={15} />
                Start Over
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // ── Active Session ───────────────────────────────────────────────────────
  const subtitle = `${remainingCount} card${remainingCount !== 1 ? "s" : ""} to review`;

  return (
    <div className="study">
      <div className="page-header">
        <h1 className="page-header__title">
          {courseName ? `Study · ${courseName}` : "Study Session"}
        </h1>
        <p className="page-header__subtitle">{subtitle}</p>
      </div>

      <div className="study__progress">
        <div
          className="study__progress-fill"
          style={{
            width: `${sessionTotal > 0 ? ((sessionTotal - remainingCount) / sessionTotal) * 100 : 0}%`,
          }}
        />
      </div>

      {activeCard && (
        <div className="study__session">
          <div className="study__card-header">
            <div className="study__card-meta">
              <span className="study__card-course">
                <Layers size={12} />
                {activeCard.course_name}
              </span>
              <span className="study__card-topic">{activeCard.topic_tag}</span>
              <span className={`preview-card__cda cda--${getCdaLevel(activeCard.cda_score)}`}>
                CDA {activeCard.cda_score}
              </span>
              <span className={`badge badge--${activeCard.mastery_status}`}>
                {activeCard.mastery_status}
              </span>
            </div>

            <div className="study__card-nav">
              {canGoPrevious && (
                <button
                  className="btn btn--secondary prev-btn"
                  onClick={handlePreviousCard}
                >
                  <ChevronLeft size={14} />
                  Previous Card
                </button>
              )}
            </div>
          </div>

          <div className={`study__card card ${activeShowAnswer ? "study__card--flipped" : ""}`}>
            <p className="study__card-front">{activeCard.front}</p>

            {activeShowAnswer && (
              <div className="study__card-answer">
                <div className="study__card-divider" />
                <div
                  className="study__card-back markdown-content"
                  dangerouslySetInnerHTML={{ __html: parseMarkdown(activeCard.back) }}
                />
              </div>
            )}
          </div>

          {!activeShowAnswer && (
            <div className="study__show-answer">
              <button className="btn btn--primary" onClick={revealAnswer}>
                <Eye size={14} />
                Show Answer
              </button>
            </div>
          )}

          {activeShowAnswer && (
            <div className="study__grades">
              <p className="study__grades-label">How well did you recall this?</p>
              <div className="study__grades-row">
                {GRADE_LABELS.map(({ grade, label, sublabel, className }) => (
                  <button
                    key={grade}
                    className={`study__grade-btn study__grade-btn--${className}`}
                    onClick={() => {
                      if (isViewingHistory) {
                        setHistoryIndex(0);
                      } else {
                        handleGradeCard(grade);
                      }
                    }}
                  >
                    <span className="study__grade-num">{grade}</span>
                    <span className="study__grade-label">{label}</span>
                    <span className="study__grade-sub">{sublabel}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default StudySession;
