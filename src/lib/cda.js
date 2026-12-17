// ─── Install dependency ───────────────────────────────────────────────────────
// npm install compromise
// ─────────────────────────────────────────────────────────────────────────────

import nlp from "compromise";

// ─── Shared Helpers ───────────────────────────────────────────────────────────

/**
 * Count syllables in a single word (English approximation).
 */
const countSyllables = (word) => {
  word = word.toLowerCase().replace(/[^a-z]/g, "");
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  word = word.replace(/^y/, "");
  const matches = word.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
};

/**
 * Lowercase, strip punctuation, split into word tokens.
 */
const tokenize = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);

/**
 * Split text into sentences.
 */
const getSentences = (text) =>
  text.split(/[.!?]+/).filter((s) => s.trim().length > 0);

// ─── Metric 1: Flesch-Kincaid Grade Level ───────────────────────────────────
const fleschKincaidGradeScore = (text) => {
  const sentences = getSentences(text);
  const words = tokenize(text);
  if (words.length === 0 || sentences.length === 0) return 1;

  const totalSyllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const avgWordsPerSentence = words.length / sentences.length;
  const avgSyllablesPerWord = totalSyllables / words.length;

  const gradeLevel =
    0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;

  // Normalize grade level (0–16) → 1–5
  return Math.min(5, Math.max(1, 1 + (gradeLevel / 16) * 4));
};

// ─── Metric 2: Flesch Reading Ease ───────────────────────────────────────────
const fleschReadingEaseScore = (text) => {
  const sentences = getSentences(text);
  const words = tokenize(text);
  if (words.length === 0 || sentences.length === 0) return 1;

  const totalSyllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const avgWordsPerSentence = words.length / sentences.length;
  const avgSyllablesPerWord = totalSyllables / words.length;

  const fre =
    206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord;

  // Clamp FRE to 0–100, then invert and normalize to 1–5
  const clampedFRE = Math.min(100, Math.max(0, fre));
  return Math.min(5, Math.max(1, 1 + ((100 - clampedFRE) / 100) * 4));
};

// ─── Metric 3: Gunning Fog Index ─────────────────────────────────────────────
const gunningFogScore = (text) => {
  const sentences = getSentences(text);
  const words = tokenize(text);
  if (words.length === 0 || sentences.length === 0) return 1;

  const complexWords = words.filter((w) => countSyllables(w) >= 3);
  const avgWordsPerSentence = words.length / sentences.length;
  const complexWordRatio = complexWords.length / words.length;

  const fogIndex = 0.4 * (avgWordsPerSentence + 100 * complexWordRatio);

  // Normalize fog index (0–20) → 1–5
  return Math.min(5, Math.max(1, 1 + (fogIndex / 20) * 4));
};

// ─── Metric 4: Lexical Density via POS Tagging (compromise.js) ───────────────

const lexicalDensityPOSScore = (text) => {
  const doc = nlp(text);

  // Extract content word counts using POS-tagged terms
  const nouns = doc.nouns().out("array").length;
  const verbs = doc.verbs().out("array").length;
  const adjectives = doc.adjectives().out("array").length;
  const adverbs = doc.adverbs().out("array").length;

  const contentWordCount = nouns + verbs + adjectives + adverbs;
  const totalWordCount = tokenize(text).length;

  if (totalWordCount === 0) return 1;

  const lexicalDensity = contentWordCount / totalWordCount;

  // Normalize density (0–1) → 1–5
  return Math.min(5, Math.max(1, 1 + lexicalDensity * 4));
};

// ─── Metric 5: Term Density (TF-IDF proxy, unchanged) ────────────────────────

const termDensityScore = (text) => {
  const words = tokenize(text);
  if (words.length === 0) return 1;

  const stopWords = new Set([
    "the",
    "a",
    "an",
    "is",
    "it",
    "in",
    "on",
    "at",
    "to",
    "for",
    "of",
    "and",
    "or",
    "but",
    "with",
    "this",
    "that",
    "are",
    "was",
    "were",
    "be",
    "been",
    "being",
    "have",
    "has",
    "had",
    "do",
    "does",
    "did",
    "will",
    "would",
    "could",
    "should",
    "may",
    "might",
    "by",
    "from",
    "as",
    "into",
    "through",
    "during",
    "its",
    "their",
    "which",
  ]);

  const contentWords = words.filter((w) => !stopWords.has(w));
  const uniqueTerms = new Set(contentWords);
  const density = uniqueTerms.size / words.length;

  // Normalize density (0–1) → 1–5
  return Math.min(5, Math.max(1, 1 + density * 4));
};

// ─── Objective Score Aggregator ───────────────────────────────────────────────

// Combines all five objective metrics into a single score (1–5).

const calculateObjectiveScore = (front, back) => {
  const combinedText = `${front} ${back}`;
  const totalWords = tokenize(combinedText).length;

  let fkGrade = fleschKincaidGradeScore(combinedText); // 25%
  let fkEase = fleschReadingEaseScore(combinedText); // 20%
  let fogIndex = gunningFogScore(combinedText); // 25%
  const lexDens = lexicalDensityPOSScore(combinedText); // 20%
  const termDens = termDensityScore(combinedText); // 10%

  if (totalWords < 25) {
    // Using a quadratic curve makes the drop aggressive for ultra-short strings
    const structuralDampener = Math.pow(totalWords / 25, 2); // (22/25)^2 = 0.774

    fkGrade = Math.min(5, Math.max(1, 1 + (fkGrade - 1) * structuralDampener));
    fkEase = Math.min(5, Math.max(1, 1 + (fkEase - 1) * structuralDampener));
    fogIndex = Math.min(
      5,
      Math.max(1, 1 + (fogIndex - 1) * structuralDampener),
    );
  }

  const objectiveScore =
    fkGrade * 0.25 +
    fkEase * 0.2 +
    fogIndex * 0.25 +
    lexDens * 0.2 +
    termDens * 0.1;

  return Math.min(5, Math.max(1, objectiveScore));
};

// ─── Hybrid CDA Score ─────────────────────────────────────────────────────────

/**
 * Calculates the final Conceptual Difficulty Analysis (CDA) score.
 *
 * Hybrid weighting (unchanged from methodology):
 *   60% semantic score  — LLM-rated conceptual depth (Gemini API)
 *   40% objective score — five aggregated linguistic metrics
 *
 * @param {string} front             - Question side of the flashcard
 * @param {string} back              - Answer side of the flashcard
 * @param {number} semanticDifficulty - LLM-assigned difficulty (1–5)
 * @returns {number}                 - Final CDA score (1–5, 2 decimal places)
 */
export const calculateCDA = (front, back, semanticDifficulty) => {
  const objectiveScore = calculateObjectiveScore(front, back);
  const hybridScore = semanticDifficulty * 0.6 + objectiveScore * 0.4;
  return parseFloat(Math.min(5, Math.max(1, hybridScore)).toFixed(2));
};

export const getCdaLevel = (score = 1) => {
  if (score < 2.0) return 1;
  if (score < 3.0) return 2;
  if (score < 3.5) return 3;
  if (score < 4.5) return 4;
  return 5;
};

// ─── Ease Factor Bootstrap from CDA ──────────────────────────────────────────

/**
 * Maps a CDA score to an initial SM-2 Ease Factor.
 *
 *   CDA 1 (easy) → EF 2.70
 *   CDA 5 (hard) → EF 2.00
 *
 * Linear interpolation:  EF = 2.7 − (cdaScore − 1) × 0.175
 *
 * @param {number} cdaScore
 * @returns {number} Initial Ease Factor (clamped to 2.0–2.7)
 */
export const getInitialEaseFactor = (cdaScore) => {
  const ef = 2.7 - (cdaScore - 1) * 0.175;
  return parseFloat(Math.min(2.7, Math.max(2.0, ef)).toFixed(2));
};

// ─── Debug Helper (optional, remove in production) ───────────────────────────

/**
 * Returns a full breakdown of every metric for a given card.
 * Useful for testing and for the progress dashboard display.
 *
 * @param {string} front
 * @param {string} back
 * @param {number} semanticDifficulty
 * @returns {object} Breakdown of all scores
 */
export const getCDABreakdown = (front, back, semanticDifficulty) => {
  const text = `${front} ${back}`;
  const fkGrade = fleschKincaidGradeScore(text);
  const fkEase = fleschReadingEaseScore(text);
  const fogIndex = gunningFogScore(text);
  const lexDens = lexicalDensityPOSScore(text);
  const termDens = termDensityScore(text);

  const objectiveScore =
    fkGrade * 0.25 +
    fkEase * 0.2 +
    fogIndex * 0.25 +
    lexDens * 0.2 +
    termDens * 0.1;

  const cdaScore = parseFloat(
    Math.min(
      5,
      Math.max(1, semanticDifficulty * 0.6 + objectiveScore * 0.4),
    ).toFixed(2),
  );
  const easeFactor = getInitialEaseFactor(cdaScore);

  return {
    metrics: {
      fleschKincaidGradeLevel: parseFloat(fkGrade.toFixed(2)),
      fleschReadingEase: parseFloat(fkEase.toFixed(2)),
      gunningFogIndex: parseFloat(fogIndex.toFixed(2)),
      lexicalDensityPOS: parseFloat(lexDens.toFixed(2)),
      termDensity: parseFloat(termDens.toFixed(2)),
    },
    objectiveScore: parseFloat(objectiveScore.toFixed(2)),
    semanticScore: semanticDifficulty,
    cdaScore,
    initialEaseFactor: easeFactor,
  };
};
