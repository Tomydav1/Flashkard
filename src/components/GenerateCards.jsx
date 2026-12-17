import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Sparkles, BookOpen, Check, AlertCircle, Loader } from "lucide-react";
import "./GenerateCards.scss";
import { parseMarkdown } from "../utils/markdownParser";
import { getCdaLevel } from "../lib/cda";

const GenerateCards = ({ previewGeneratedCards, saveGeneratedCards, generating }) => {
  const location = useLocation();

  const [courseName, setCourseName] = useState("");
  const [content, setContent] = useState("");
  const [generatedCards, setGeneratedCards] = useState([]);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [toastLeaving, setToastLeaving] = useState(false);

  useEffect(() => {
    if (!toast) return;

    const leaveTimeoutId = window.setTimeout(() => setToastLeaving(true), 3700);
    const dismissTimeoutId = window.setTimeout(() => setToast(null), 4000);
    return () => {
      window.clearTimeout(leaveTimeoutId);
      window.clearTimeout(dismissTimeoutId);
    };
  }, [toast]);

  // Pre-fill course name if navigated from Courses page
  useEffect(() => {
    if (location.state?.courseName) {
      setCourseName(location.state.courseName);
    }
  }, [location.state?.courseName]);

  const handleGenerate = async () => {
    if (!courseName.trim()) {
      setError("Please enter a course name.");
      return;
    }
    if (content.trim().length < 30) {
      setError("Please paste more content — at least a short paragraph.");
      return;
    }

    setError(null);
    setToastLeaving(false);
    setToast(null);
    setGeneratedCards([]);

    try {
      const preview = await previewGeneratedCards(content.trim(), courseName.trim());
      setGeneratedCards(preview.map((card) => ({ ...card, saved: false, saving: false })));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveCard = async (index) => {
    const card = generatedCards[index];
    if (!card || card.saved || card.saving) return;

    setGeneratedCards((prev) =>
      prev.map((item, i) => (i === index ? { ...item, saving: true } : item)),
    );

    try {
      const [saved] = await saveGeneratedCards([{ ...card, saved: undefined }]);
      setGeneratedCards((prev) =>
        prev.map((item, i) =>
          i === index ? { ...item, ...saved, saved: true, saving: false } : item,
        ),
      );
      setToastLeaving(false);
      setToast({ count: 1, courseName: saved.course_name });
    } catch (err) {
      setError(err.message);
      setGeneratedCards((prev) =>
        prev.map((item, i) => (i === index ? { ...item, saving: false } : item)),
      );
    }
  };

  const handleSaveAll = async () => {
    const unsaved = generatedCards.filter((card) => !card.saved);
    if (!unsaved.length) return;

    setSaving(true);
    setError(null);

    try {
      await saveGeneratedCards(unsaved.map((card) => ({ ...card, saved: undefined })));
      setToastLeaving(false);
      setToast({ count: unsaved.length, courseName: unsaved[0].course_name });
      resetState();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const resetState = () => {
    setGeneratedCards([]);
    setContent("");
    setCourseName("");
    setSaving(false);
    setError(null);
  };

  return (
    <div className="generate">
      <div className="page-header">
        <h1 className="page-header__title">Generate Cards</h1>
        <p className="page-header__subtitle">
          Paste your study content and let AI generate flashcards automatically
        </p>
      </div>

      {toast && (
        <div
          className={`generate__toast${toastLeaving ? " generate__toast--leaving" : ""}`}
          role="status"
          aria-live="polite"
        >
          <span className="generate__toast-icon">
            <Check size={16} strokeWidth={3} />
          </span>
          <span>
            {toast.count} card{toast.count !== 1 ? "s" : ""} saved to {toast.courseName}
          </span>
        </div>
      )}

      <div className="generate__layout">
        {/* ── Left: Input Panel ── */}
        <div className="generate__input-panel card">
          {/* Course Name */}
          <div className="generate__field">
            <label className="generate__label">
              <BookOpen size={14} />
              Course Name
            </label>
            <input
              className="generate__input"
              type="text"
              placeholder="e.g. Biology, Thermodynamics, History..."
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
            />
          </div>

          {/* Study Content */}
          <div className="generate__field">
            <label className="generate__label">
              <Sparkles size={14} />
              Study Content
            </label>
            <textarea
              className="generate__textarea"
              placeholder="Paste your lecture notes, textbook excerpt, or any study material here. The AI will extract key concepts and generate atomic flashcards..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            <span className="generate__char-count">
              {content.length} characters
            </span>
          </div>

          {/* Error */}
          {error && (
            <div className="generate__error">
              <AlertCircle size={15} />
              {error}
            </div>
          )}

          {/* Generate Button */}
          <button
            className="btn btn--primary generate__btn"
            onClick={handleGenerate}
            disabled={generating}
          >
            {generating ? (
              <>
                <Loader size={15} className="generate__spinner" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles size={15} />
                Generate Cards
              </>
            )}
          </button>
        </div>

        {/* ── Right: Preview Panel ── */}
        <div className="generate__preview-panel">
          <h2 className="generate__preview-title">
            {generatedCards.length > 0
              ? `${generatedCards.length} Cards Generated`
              : "Preview"}
          </h2>

          {generatedCards.length > 0 && (
            <div className="generate__preview-actions">
              <button
                className="btn btn--secondary generate__btn"
                onClick={handleSaveAll}
                disabled={saving || generatedCards.every((card) => card.saved)}
              >
                {saving ? "Saving all..." : "Save All Cards to Course"}
              </button>
              <span className="generate__preview-note">
                {generatedCards.filter((card) => !card.saved).length} unsaved card{generatedCards.filter((card) => !card.saved).length !== 1 ? "s" : ""} ready to save.
              </span>
            </div>
          )}

          {generatedCards.length === 0 && !generating && (
            <div className="generate__preview-empty">
              <Sparkles size={32} strokeWidth={1.2} />
              <p>Generated cards will appear here</p>
            </div>
          )}

          {generating && (
            <div className="generate__preview-empty">
              <Loader size={32} strokeWidth={1.2} className="generate__spinner" />
              <p>Generating your flashcards...</p>
              <span>Running CDA scoring and saving to Firestore</span>
            </div>
          )}

          <div className="generate__cards-list">
            {generatedCards.map((card, i) => (
              <div className="preview-card" key={i}>
                <div className="preview-card__header">
                  <span className="preview-card__topic">{card.topic_tag}</span>
                  <span className={`preview-card__cda cda--${getCdaLevel(card.cda_score)}`}>
                    CDA {card.cda_score}
                  </span>
                </div>
                <p className="preview-card__front">{card.front}</p>
                <p className="preview-card__back markdown-content"
                  dangerouslySetInnerHTML={{
                    __html: parseMarkdown(card.back),
                  }}></p>
                <div className="preview-card__footer">
                  <span className="badge badge--new">New</span>
                  <span className="preview-card__ef">
                    EF {card.ease_factor}
                  </span>
                </div>
                <div className="preview-card__actions">
                  {card.saved ? (
                    <button className="btn btn--success btn--small" disabled>
                      Saved
                    </button>
                  ) : (
                    <button
                      className="btn btn--secondary btn--small"
                      onClick={() => handleSaveCard(i)}
                      disabled={saving || card.saving}
                    >
                      {card.saving ? "Saving..." : "Save Card"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GenerateCards;
