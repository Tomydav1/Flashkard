import { useState } from "react";
import {
  UserCircle,
  Copy,
  CheckCircle,
  Trash2,
  ShieldCheck,
  Info,
  Loader,
} from "lucide-react";
import { deleteCurrentUser } from "../lib/firebase";
import "./Account.scss";

const Account = ({ userId, cards = [], deleteCard }) => {
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const totalCards = cards.length;
  const mastered = cards.filter((c) => c.mastery_status === "mastered").length;
  const courses = [...new Set(cards.map((c) => c.course_name))].length;
  const avgEF = totalCards
    ? (
      cards.reduce((sum, c) => sum + (c.ease_factor || 0), 0) / totalCards
    ).toFixed(2)
    : "—";

  const handleCopy = () => {
    navigator.clipboard.writeText(userId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDeleteAll = async () => {
    setDeleting(true);
    setDeleteError(null);

    try {
      // Step 1: Delete every card from Firestore in parallel
      await Promise.all(cards.map((card) => deleteCard(card.id)));

      // Step 2: Delete the anonymous Firebase Auth user account
      await deleteCurrentUser();

      // Step 3: Hard reload — useAuth will call signInAnon() on the fresh page
      window.location.reload();
    } catch (err) {
      console.error("Delete all failed:", err);
      setDeleteError(
        err.message || "Something went wrong. Please try again."
      );
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div className="account">
      <div className="page-header">
        <h1 className="page-header__title">Account</h1>
        <p className="page-header__subtitle">Your session and study statistics</p>
      </div>

      {/* ── Profile Card ── */}
      <div className="card account__profile">
        <div className="account__avatar">
          <UserCircle size={48} strokeWidth={1.2} />
        </div>
        <div className="account__profile-info">
          <h2 className="account__profile-name">Anonymous User</h2>
          <p className="account__profile-sub">
            Your data is stored privately and tied to this session
          </p>
        </div>
      </div>

      {/* ── Session Info ── */}
      <div className="card account__section">
        <h3 className="account__section-title">
          <ShieldCheck size={15} />
          Session
        </h3>
        <div className="account__field">
          <label>User ID</label>
          <div className="account__id-row">
            <span className="account__id">{userId}</span>
            <button className="account__copy-btn" onClick={handleCopy}>
              {copied ? <CheckCircle size={14} /> : <Copy size={14} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="account__field-hint">
            <Info size={11} />
            Save this ID, if you clear your browser data, you may lose access
            to your cards
          </p>
        </div>
      </div>

      {/* ── Study Stats ── */}
      <div className="card account__section">
        <h3 className="account__section-title">
          <Info size={15} />
          Study Statistics
        </h3>
        <div className="account__stats-grid">
          <div className="account__stat">
            <span className="account__stat-val">{totalCards}</span>
            <span className="account__stat-label">Total Cards</span>
          </div>
          <div className="account__stat">
            <span className="account__stat-val">{courses}</span>
            <span className="account__stat-label">Courses</span>
          </div>
          <div className="account__stat">
            <span className="account__stat-val">{mastered}</span>
            <span className="account__stat-label">Mastered</span>
          </div>
          <div className="account__stat">
            <span className="account__stat-val">{avgEF}</span>
            <span className="account__stat-label">Avg Ease Factor</span>
          </div>
        </div>
      </div>

      {/* ── Danger Zone ── */}
      <div className="card account__section account__section--danger">
        <h3 className="account__section-title account__section-title--danger">
          <Trash2 size={15} />
          Danger Zone
        </h3>
        <p className="account__danger-desc">
          Clearing your data will permanently delete all your cards, courses,
          and progress, and remove your account. This cannot be undone.
        </p>

        {deleteError && (
          <p className="account__delete-error">{deleteError}</p>
        )}

        {!confirmDelete ? (
          <button
            className="btn btn--danger"
            onClick={() => setConfirmDelete(true)}
            disabled={deleting}
          >
            <Trash2 size={14} />
            Clear All Data
          </button>
        ) : (
          <div className="account__confirm">
            <p>
              This will delete <strong>{totalCards}</strong> card
              {totalCards !== 1 ? "s" : ""} across{" "}
              <strong>{courses}</strong> course
              {courses !== 1 ? "s" : ""} and remove your account permanently.
            </p>
            <div className="account__confirm-btns">
              <button
                className="btn btn--danger"
                onClick={handleDeleteAll}
                disabled={deleting}
              >
                {deleting ? (
                  <>
                    <Loader size={14} className="spin" />
                    Deleting…
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    Yes, Delete Everything
                  </>
                )}
              </button>
              <button
                className="btn btn--secondary"
                onClick={() => {
                  setConfirmDelete(false);
                  setDeleteError(null);
                }}
                disabled={deleting}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Account;
