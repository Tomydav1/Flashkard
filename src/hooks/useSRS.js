import { useState, useEffect } from "react";

// ─── SM-2 Core Algorithm ──────────────────────────────────────────────────────

const updateEaseFactor = (ef, grade) => {
  const newEF = ef + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02));
  return parseFloat(Math.max(1.3, newEF).toFixed(2));
};

const calculateNextInterval = (n, ef, prevInterval) => {
  if (n === 0) return 1;
  if (n === 1) return 6;
  return Math.round(prevInterval * ef);
};

const getNextReviewDate = (intervalDays) => {
  const date = new Date();
  date.setDate(date.getDate() + intervalDays);
  return date.toISOString();
};

// ─── Main SRS Update Function ─────────────────────────────────────────────────

export const processSRSReview = (card, grade) => {
  const { ease_factor, interval, n_repetitions } = card;
  const newEF = updateEaseFactor(ease_factor, grade);
  let newN, newInterval;

  if (grade < 3) {
    newN = 0;
    newInterval = 1;
  } else {
    newInterval = calculateNextInterval(n_repetitions, newEF, interval);
    newN = n_repetitions + 1;
  }

  return {
    ease_factor: newEF,
    interval: newInterval,
    n_repetitions: newN,
    next_review_date: getNextReviewDate(newInterval),
    last_reviewed: new Date().toISOString(),
    mastery_status: newN === 0 ? "learning" : newN >= 3 ? "mastered" : "learning",
  };
};

// ─── Initial SRS Fields for a New Card ───────────────────────────────────────

export const getInitialSRSFields = (easeFactor) => ({
  ease_factor: easeFactor,
  interval: 1,
  n_repetitions: 0,
  next_review_date: getNextReviewDate(0),
  last_reviewed: null,
  mastery_status: "new",
});

// ─── Session Persistence ──────────────────────────────────────────────────────
//
// Persists the FULL queue + courseName so both survive component unmount
// (navigation) and Firestore snapshot updates that shrink the live card list.
//
// courseName is stored alongside the queue so we can detect when the user
// genuinely switches course (vs. location.state being lost on navigation).

const SESSION_KEY = "srs_session";

const saveSession = (queue, originalTotal, sessionTotal, courseName) => {
  try {
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ queue, originalTotal, sessionTotal, courseName })
    );
  } catch (_) {}
};

const loadSession = () => {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.queue) || parsed.queue.length === 0) return null;
    return parsed;
  } catch (_) {
    return null;
  }
};

const clearSession = () => {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch (_) {}
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const sortByCDA = (cardList) =>
  [...cardList].sort((a, b) => (b.cda_score ?? 0) - (a.cda_score ?? 0));

// ─── useSRS Hook ──────────────────────────────────────────────────────────────

/**
 * @param {object[]} cards        - The live card list for THIS course/context.
 * @param {Function} onUpdate     - Callback to persist SRS fields to Firestore.
 * @param {string|null} courseName - The current course (null = all courses).
 *
 * Session lifecycle:
 *  - startSession()  : snapshot the current card list and save to storage.
 *  - gradeCard()     : grade < 3 requeues at back; grade >= 3 removes from queue.
 *  - resetSession()  : clears storage, rebuilds from live cards.
 *  - On mount        : if storage has a session for the SAME courseName, restore it.
 *                      If courseName differs, clear storage (genuine course switch).
 *                      Firestore re-renders that change `cards` are ignored once
 *                      a session is active.
 */
const useSRS = (cards = [], onUpdate, courseName = null) => {
  const initSession = () => {
    // ── TIMING: Session restore ── (remove before final submission)
    const _restoreT0 = performance.now();
    const saved = loadSession();
    const _restoreT1 = performance.now();
    console.log(`⏱️ [TABLE 4.4] Session restore from sessionStorage: ${(_restoreT1 - _restoreT0).toFixed(3)}ms`);
    // ── END TIMING ──

    // Restore saved session only if it's for the same course context
    if (saved && saved.courseName === (courseName ?? "all")) {
      return {
        queue: saved.queue,
        originalTotal: saved.originalTotal,
        sessionTotal: saved.sessionTotal,
        requeuedCount: 0,
        active: true, // was mid-session when user navigated away
      };
    }
    // No matching saved session — idle state, waiting for startSession()
    return {
      queue: [],
      originalTotal: 0,
      sessionTotal: 0,
      requeuedCount: 0,
      active: false,
    };
  };

  const [session, setSession] = useState(initSession);
  const [showAnswer, setShowAnswer] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(false);

  // When courseName changes (genuine course switch), clear any saved session
  // for the old course and drop back to idle. We compare against what's in
  // storage rather than a ref so this survives unmount/remount cycles too.
  useEffect(() => {
    const saved = loadSession();
    if (saved && saved.courseName !== (courseName ?? "all")) {
      // User switched to a different course — discard the old session
      clearSession();
      setSession({
        queue: [],
        originalTotal: 0,
        sessionTotal: 0,
        requeuedCount: 0,
        active: false,
      });
      setShowAnswer(false);
      setSessionComplete(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseName]);

  // Persist queue to storage whenever it changes (only while active)
  useEffect(() => {
    if (!session.active || sessionComplete || session.queue.length === 0) return;
    saveSession(session.queue, session.originalTotal, session.sessionTotal, courseName ?? "all");
  }, [session.queue, session.originalTotal, session.sessionTotal, session.active, sessionComplete, courseName]);

  // ── Public API ────────────────────────────────────────────────────────────

  /**
   * Snapshot the current live card list and begin a session.
   * Called explicitly by the UI when the user presses Start / Continue.
   */
  const startSession = () => {
    const saved = loadSession();
    // If there's a valid saved session for this course, resume it exactly
    if (saved && saved.courseName === (courseName ?? "all")) {
      setSession({
        queue: saved.queue,
        originalTotal: saved.originalTotal,
        sessionTotal: saved.sessionTotal,
        requeuedCount: 0,
        active: true,
      });
    } else {
      // Fresh session — snapshot the live card list now
      const sorted = sortByCDA(cards);
      setSession({
        queue: sorted,
        originalTotal: cards.length,
        sessionTotal: cards.length,
        requeuedCount: 0,
        active: true,
      });
    }
    setShowAnswer(false);
    setSessionComplete(false);
  };

  const revealAnswer = () => setShowAnswer(true);

  const gradeCard = async (grade) => {
    const currentCard = session.queue[0];
    if (!currentCard) return;

    const updatedFields = processSRSReview(currentCard, grade);
    await onUpdate(currentCard.id, updatedFields);

    setSession((prev) => {
      const [head, ...rest] = prev.queue;
      let newQueue;
      let newSessionTotal = prev.sessionTotal;
      let newRequeuedCount = prev.requeuedCount;

      if (grade < 3) {
        // Requeue at back — grades 0/1/2 all mean "didn't recall well enough"
        newQueue = [...rest, { ...head, ...updatedFields }];
        newRequeuedCount += 1;
        newSessionTotal += 1;
      } else {
        newQueue = rest;
      }

      if (newQueue.length === 0) {
        clearSession();
        setSessionComplete(true);
      }

      return {
        ...prev,
        queue: newQueue,
        sessionTotal: newSessionTotal,
        requeuedCount: newRequeuedCount,
      };
    });

    setShowAnswer(false);
  };

  const resetSession = () => {
    clearSession();
    setSession({
      queue: [],
      originalTotal: 0,
      sessionTotal: 0,
      requeuedCount: 0,
      active: false,
    });
    setShowAnswer(false);
    setSessionComplete(false);
  };

  const currentCard = session.queue[0] ?? null;
  const remainingCount = session.queue.length;

  // A resumable session exists in storage for this course context
  const hasUnfinishedSession =
    !sessionComplete && !!loadSession() &&
    loadSession()?.courseName === (courseName ?? "all") &&
    (loadSession()?.queue?.length ?? 0) > 0;

  return {
    currentCard,
    remainingCount,
    originalTotal: session.originalTotal,
    sessionTotal: session.sessionTotal,
    requeuedCount: session.requeuedCount,
    showAnswer,
    sessionComplete,
    hasUnfinishedSession,
    isActive: session.active,
    revealAnswer,
    startSession,
    gradeCard,
    resetSession,
  };
};

export default useSRS;
