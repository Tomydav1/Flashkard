import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Plus,
  Brain,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Inbox,
  ArrowLeft,
  Layers,
  Clock,
  Award,
  Trash2,
} from "lucide-react";
import "./Courses.scss";
import { parseMarkdown } from "../utils/markdownParser";
import { getCDABreakdown, getCdaLevel } from "../lib/cda";

const BATCH_SIZE = 5;

// ── Single Card Item ──────────────────────────────────────────────────────────
const CardItem = ({ card, onDelete }) => {
  const [expanded, setExpanded] = useState(false);

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (window.confirm(`Delete this card? This action cannot be undone.`)) {
      try {
        await onDelete(card.id);
      } catch (error) {
        alert(`Failed to delete card: ${error.message}`);
      }
    }
  };

  return (
    <div className={`course-card-item ${expanded ? "course-card-item--expanded" : ""}`}>
      <div className="course-card-item__header" onClick={() => setExpanded(!expanded)}>
        <div className="course-card-item__meta">
          <span className="course-card-item__topic">{card.topic_tag}</span>
          <span className={`course-card-item__cda cda--${getCdaLevel(card.cda_score)}`}>
            CDA {card.cda_score}
          </span>
          <span className={`badge badge--${card.mastery_status}`}>
            {card.mastery_status}
          </span>
        </div>
        <div className="course-card-item__actions">
          <button
            className="course-card-item__delete btn btn--danger btn--small"
            onClick={handleDelete}
            title="Delete card"
          >
            <Trash2 size={14} />
          </button>
          <button className="course-card-item__toggle">
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>
      </div>
      <p className="course-card-item__front">{card.front}</p>
      {expanded && (
        <div className="course-card-item__back-wrap">
          <div className="course-card-item__divider" />
          <p className="course-card-item__back markdown-content"
            dangerouslySetInnerHTML={{
              __html: parseMarkdown(card.back),
            }}></p>
        </div>
      )}
    </div>
  );
};

// ── Course Detail View ────────────────────────────────────────────────────────
const CourseDetail = ({ courseName, cards, dueCards, onBack, deleteCard, deleteCourse }) => {
  const navigate = useNavigate();
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);

  const courseCards = cards.filter((c) => c.course_name === courseName);
  const courseDue = dueCards.filter((c) => c.course_name === courseName);
  const mastered = courseCards.filter((c) => c.mastery_status === "mastered").length;
  const mastery = courseCards.length
    ? Math.round((mastered / courseCards.length) * 100)
    : 0;

  useEffect(() => {
    if (courseCards.length === 0) return;

    console.group(`📊 CDA Breakdown for course: ${courseName}`);
    courseCards.forEach((card, index) => {
      const breakdown = getCDABreakdown(card.front, card.back, card.semantic_difficulty);
      console.log(`Card ${index + 1}:`, {
        id: card.id,
        topic: card.topic_tag,
        semanticScore: breakdown.semanticScore,
        objectiveScore: breakdown.objectiveScore,
        cdaScore: breakdown.cdaScore,
        easeFactor: breakdown.initialEaseFactor,
        metrics: breakdown.metrics,
      });
    });
    console.groupEnd();
  }, [courseName, courseCards]);

  const visibleCards = courseCards.slice(0, visibleCount);
  const hasMore = visibleCount < courseCards.length;

  return (
    <div className="course-detail">
      {/* Back Button */}
      <button className="course-detail__back btn btn--secondary" onClick={onBack}>
        <ArrowLeft size={15} />
        All Courses
      </button>

      {/* Header */}
      <div className="page-header">
        <h1 className="page-header__title">{courseName}</h1>
        <p className="page-header__subtitle">{mastery}% mastered</p>
      </div>

      {/* Mastery Bar */}
      <div className="course-detail__mastery-bar-wrap">
        <div
          className="course-detail__mastery-bar-fill"
          style={{ width: `${mastery}%` }}
        />
      </div>

      {/* Stats Row */}
      <div className="course-detail__stats">
        <div className="course-detail__stat">
          <Layers size={15} />
          <span className="course-detail__stat-val">{courseCards.length}</span>
          <span className="course-detail__stat-label">Total Cards</span>
        </div>
        <div className="course-detail__stat">
          <Clock size={15} />
          <span className="course-detail__stat-val">{courseDue.length}</span>
          <span className="course-detail__stat-label">Due Now</span>
        </div>
        <div className="course-detail__stat">
          <Award size={15} />
          <span className="course-detail__stat-val">{mastered}</span>
          <span className="course-detail__stat-label">Mastered</span>
        </div>
        <div className="course-detail__stat">
          <Brain size={15} />
          <span className="course-detail__stat-val">
            {courseCards.length - mastered}
          </span>
          <span className="course-detail__stat-label">Remaining</span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="course-detail__actions">
        <button
          className="btn btn--primary"
          onClick={() => navigate("/study", { state: { courseName } })}
        >
          <Brain size={15} />
          {courseDue.length > 0
            ? `Study Session · ${courseDue.length} Due`
            : `Review All Cards · ${courseCards.length} Total`}
        </button>
        <button
          className="btn btn--secondary"
          onClick={() => navigate("/generate", { state: { courseName } })}
        >
          <Plus size={15} />
          Add Cards
        </button>
        <button
          className="btn btn--danger"
          onClick={async () => {
            if (window.confirm(`Delete course "${courseName}" and all ${courseCards.length} cards? This action cannot be undone.`)) {
              try {
                await deleteCourse(courseName);
                onBack();
              } catch (error) {
                alert(`Failed to delete course: ${error.message}`);
              }
            }
          }}
        >
          <Trash2 size={15} />
          Delete Course
        </button>
      </div>

      {/* Cards List */}
      <div className="course-detail__cards">
        <h3 className="course-detail__cards-title">
          <BookOpen size={14} />
          Cards in this Course
        </h3>

        {courseCards.length === 0 ? (
          <div className="course-detail__empty">No cards yet — add some above</div>
        ) : (
          <>
            <div className="course-detail__cards-list card">
              {visibleCards.map((card) => (
                <CardItem key={card.id} card={card} onDelete={deleteCard} />
              ))}
            </div>

            {hasMore && (
              <button
                className="course-detail__see-more btn btn--secondary"
                onClick={() => setVisibleCount((prev) => prev + BATCH_SIZE)}
              >
                <ChevronDown size={14} />
                See More · {Math.min(BATCH_SIZE, courseCards.length - visibleCount)} more
              </button>
            )}

            {!hasMore && courseCards.length > BATCH_SIZE && (
              <button
                className="course-detail__see-more btn btn--secondary"
                onClick={() => setVisibleCount(BATCH_SIZE)}
              >
                <ChevronUp size={14} />
                Show Less
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

// ── Main Courses Page ─────────────────────────────────────────────────────────
const Courses = ({ cards = [], dueCards = [], getCourseNames = () => [], deleteCard, deleteCourse }) => {
  const navigate = useNavigate();
  const [selectedCourse, setSelectedCourse] = useState(null);
  const courseNames = getCourseNames();

  const getCourseStats = (courseName) => {
    const courseCards = cards.filter((c) => c.course_name === courseName);
    const courseDue = dueCards.filter((c) => c.course_name === courseName);
    const mastered = courseCards.filter((c) => c.mastery_status === "mastered").length;
    const mastery = courseCards.length
      ? Math.round((mastered / courseCards.length) * 100)
      : 0;
    const hasStudied = courseCards.some((c) => c.last_reviewed);
    return { total: courseCards.length, due: courseDue.length, mastery, hasStudied };
  };

  // Show course detail if one is selected
  if (selectedCourse) {
    return (
      <CourseDetail
        courseName={selectedCourse}
        cards={cards}
        dueCards={dueCards}
        onBack={() => setSelectedCourse(null)}
        deleteCard={deleteCard}
        deleteCourse={deleteCourse}
      />
    );
  }

  return (
    <div className="courses">
      <div className="heading">
        <div className="page-header">
          <h1 className="page-header__title">Courses</h1>
          <p className="page-header__subtitle">
            {courseNames.length === 0
              ? "Generate your first set of cards to get started"
              : `${courseNames.length} course${courseNames.length > 1 ? "s" : ""} · ${cards.length} total cards`}
          </p>
        </div>

        <button
          className="courses__add-btn btn btn--secondary"
          onClick={() => navigate("/generate")}
        >
          <Plus size={16} />
          New Course
        </button>
      </div>

      {/* Empty State */}
      {courseNames.length === 0 && (
        <div className="courses__empty">
          <Inbox size={40} strokeWidth={1.2}/>
          <p>No courses yet</p>
          <span>Go to Generate Cards to create your first course</span>
          <button
            className="btn btn--primary"
            onClick={() => navigate("/generate")}
          >
            <Plus size={15} />
            Generate Cards
          </button>
        </div>
      )}

      {/* Course Grid */}
      <div className="courses__grid">
        {courseNames.map((courseName) => {
          const { total, due, mastery, hasStudied } = getCourseStats(courseName);

          return (
            <div className="course-card card" key={courseName}>
              {/* Header */}
              <div className="card-top">
                <div className="course-card__header">
                  <div className="course-card__icon">
                    <BookOpen size={18} strokeWidth={1.8} />
                  </div>
                  <div className="course-card__info">
                    <h2 className="course-card__name">{courseName}</h2>
                  </div>
                  {due > 0 && (
                    <span className="badge badge--overdue">{due} due</span>
                  )}
                </div>

                <span className="course-card__mastery-label">
                  {mastery}% mastered
                </span>

                {/* Mastery Bar */}
                <div className="course-card__mastery">
                  <div className="course-card__mastery-bar">
                    <div
                      className="course-card__mastery-fill"
                      style={{ width: `${mastery}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="card-bottom">
                <span className="course-card__meta">
                  <b>{total}</b> card{total !== 1 ? "s" : ""}
                </span>

                {/* Single Action Button */}
                <div className="course-card__actions">
                  <button
                    className="btn btn--primary course-card__main-btn"
                    onClick={() => setSelectedCourse(courseName)}
                  >
                    {hasStudied ? (
                      <>
                        Continue Learning
                      </>
                    ) : (
                      <>
                        Start Learning
                      </>
                    )}
                    <ChevronRight size={14} className="course-card__arrow" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Courses;
