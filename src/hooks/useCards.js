import { useState, useEffect } from "react";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  onSnapshot,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { generateCards } from "../lib/gemini";
import { calculateCDA, getInitialEaseFactor, getCDABreakdown } from "../lib/cda";
import { getInitialSRSFields } from "./useSRS";

const useCards = (userId) => {
  const [cards, setCards] = useState([]);
  const [dueCards, setDueCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);

  // ─── Real-time listener for all user cards ──────────────────────────────────
  useEffect(() => {
    if (!userId) return;

    const q = query(
      collection(db, "cards"),
      where("user_id", "==", userId),
      orderBy("created_at", "desc"),
    );

    // ── TIMING: Firestore initial read ── (remove before final submission)
    const _firestoreReadT0 = performance.now();

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const _firestoreReadT1 = performance.now();
        console.log(`⏱️ [TABLE 4.4] Firestore initial card load: ${(_firestoreReadT1 - _firestoreReadT0).toFixed(0)}ms`);
        // ── END TIMING ──

        const allCards = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        setCards(allCards);

        // Filter due cards (next_review_date <= now)
        const now = new Date().toISOString();
        const due = allCards
          .filter((card) => card.next_review_date <= now)
          .sort((a, b) => {
            if (!a.last_reviewed) return -1;
            if (!b.last_reviewed) return 1;
            return a.last_reviewed > b.last_reviewed ? 1 : -1;
          });
        setDueCards(due);
      },
      (err) => {
        console.error("Firestore error:", err);
        setError(err?.message || String(err));
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, [userId]);

  const normalizeGeneratedCard = (card) => {
    if (!card || typeof card !== "object") return null;

    const front = typeof card.front === "string" ? card.front.trim() : "";
    const back = typeof card.back === "string" ? card.back.trim() : "";
    const topic_tag =
      typeof card.topic_tag === "string" ? card.topic_tag.trim() : "";
    const semantic_difficulty = Number.isFinite(card.semantic_difficulty)
      ? Math.min(5, Math.max(1, Math.round(card.semantic_difficulty)))
      : 3;

    if (!front || !back || !topic_tag) return null;

    return { front, back, topic_tag, semantic_difficulty };
  };

  const normalizeGeneratedCards = (generated) => {
    if (!Array.isArray(generated)) {
      throw new Error("Generated cards must be an array.");
    }

    const normalized = generated.map(normalizeGeneratedCard).filter(Boolean);

    if (normalized.length === 0) {
      throw new Error("No valid cards were generated.");
    }

    return normalized;
  };

  const buildCardPayload = (card, courseName) => {
    // ── TIMING: CDA computation ── (remove before final submission)
    const _cdaT0 = performance.now();
    const cdaScore = calculateCDA(
      card.front,
      card.back,
      card.semantic_difficulty,
    );
    const _cdaT1 = performance.now();
    console.log(`⏱️ [TABLE 4.4] CDA compute time: ${(_cdaT1 - _cdaT0).toFixed(3)}ms`);
    // ── END TIMING ──

    const easeFactor = getInitialEaseFactor(cdaScore);
    const srsFields = getInitialSRSFields(easeFactor);

    return {
      user_id: userId,
      course_name: courseName,
      front: card.front,
      back: card.back,
      topic_tag: card.topic_tag,
      semantic_difficulty: card.semantic_difficulty,
      cda_score: cdaScore,
      created_at: serverTimestamp(),
      ...srsFields,
    };
  };

  // ─── Generate and save cards from text ─────────────────────────────────────
  const generateAndSaveCards = async (text, courseName) => {
    setGenerating(true);
    setError(null);
    try {
      const generated = normalizeGeneratedCards(
        await generateCards(text, courseName),
      );

      const savedCards = await Promise.all(
        generated.map(async (card) => {
          const cardData = buildCardPayload(card, courseName);
          const docRef = await addDoc(collection(db, "cards"), cardData);
          return { id: docRef.id, ...cardData };
        }),
      );

      return savedCards;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setGenerating(false);
    }
  };

  const previewGeneratedCards = async (text, courseName) => {
    setGenerating(true);
    setError(null);
    try {
      const generated = normalizeGeneratedCards(
        await generateCards(text, courseName),
      );

      const preview = generated.map((card, idx) => {
        const payload = buildCardPayload(card, courseName);

        // Log objective metrics breakdown
        const breakdown = getCDABreakdown(
          card.front,
          card.back,
          card.semantic_difficulty,
        );
        console.log(`📈 Card ${idx + 1} Metrics:`, {
          front: card.front.substring(0, 60) + "...",
          semanticDifficulty: card.semantic_difficulty,
          objectiveMetrics: breakdown.metrics,
          objectiveScore: breakdown.objectiveScore,
          cdaScore: breakdown.cdaScore,
          easeFactor: breakdown.initialEaseFactor,
        });

        return {
          ...payload,
          saved: false,
        };
      });

      return preview;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setGenerating(false);
    }
  };

  const saveGeneratedCards = async (cardsToSave) => {
    setGenerating(true);
    setError(null);
    try {
      const savedCards = await Promise.all(
        cardsToSave.map(async (card) => {
          // eslint-disable-next-line no-unused-vars
          const { saved, id, ...payload } = card;
          // ── TIMING: Firestore write ── (remove before final submission)
          const _writeT0 = performance.now();
          const docRef = await addDoc(collection(db, "cards"), payload);
          const _writeT1 = performance.now();
          console.log(`⏱️ [TABLE 4.4] Firestore write time: ${(_writeT1 - _writeT0).toFixed(0)}ms`);
          // ── END TIMING ──
          return { id: docRef.id, ...payload };
        }),
      );
      return savedCards;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setGenerating(false);
    }
  };

  // ─── Manually add a single card ────────────────────────────────────────────
  const addCard = async (
    front,
    back,
    courseName,
    topicTag,
    semanticDifficulty = 3,
  ) => {
    setError(null);
    try {
      const cdaScore = calculateCDA(front, back, semanticDifficulty);
      const easeFactor = getInitialEaseFactor(cdaScore);
      const srsFields = getInitialSRSFields(easeFactor);

      const cardData = {
        user_id: userId,
        course_name: courseName,
        front,
        back,
        topic_tag: topicTag,
        semantic_difficulty: semanticDifficulty,
        cda_score: cdaScore,
        created_at: serverTimestamp(),
        ...srsFields,
      };

      const docRef = await addDoc(collection(db, "cards"), cardData);
      return { id: docRef.id, ...cardData };
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  // ─── Update card SRS fields after review ───────────────────────────────────
  const updateCardSRS = async (cardId, updatedFields) => {
    setError(null);
    try {
      const cardRef = doc(db, "cards", cardId);
      await updateDoc(cardRef, updatedFields);
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  // ─── Delete a card ──────────────────────────────────────────────────────────
  const deleteCard = async (cardId) => {
    setError(null);
    try {
      await deleteDoc(doc(db, "cards", cardId));
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  // ─── Delete all cards in a course ───────────────────────────────────────────
  const deleteCourse = async (courseName) => {
    setError(null);
    try {
      const cardsToDelete = cards.filter((c) => c.course_name === courseName);
      await Promise.all(
        cardsToDelete.map((card) => deleteDoc(doc(db, "cards", card.id))),
      );
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };
  // ─── show the last studied card ─────────────────────────────────
  const getLastStudiedCardByCourse = (courseName) =>
    cards
      .filter((c) => c.course_name === courseName && c.last_reviewed)
      .sort((a, b) => (b.last_reviewed > a.last_reviewed ? 1 : -1))[0] || null;

  // ─── Filter helpers ─────────────────────────────────────────────────────────
  const getCardsByCourse = (courseName) =>
    cards.filter((c) => c.course_name === courseName);

  const getDueCardsByCourse = (courseName) =>
    dueCards.filter((c) => c.course_name === courseName);

  const getCourseNames = () => [...new Set(cards.map((c) => c.course_name))];

  const getLastStudiedCard = () =>
    cards
      .filter((c) => c.last_reviewed)
      .sort((a, b) => (b.last_reviewed > a.last_reviewed ? 1 : -1))[0] || null;

  return {
    cards,
    dueCards,
    loading,
    generating,
    error,
    generateAndSaveCards,
    previewGeneratedCards,
    saveGeneratedCards,
    addCard,
    updateCardSRS,
    deleteCard,
    deleteCourse,
    getCardsByCourse,
    getDueCardsByCourse,
    getCourseNames,
    getLastStudiedCardByCourse,
    getLastStudiedCard,
  };
};

export default useCards;
