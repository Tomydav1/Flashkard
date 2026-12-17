const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;

const simplifyGeminiError = (message = "", status = 0) => {
  const lower = String(message).toLowerCase();

  if (
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes(
      "limit: generativelanguage.googleapis.com/generate_content_free_tier_requests",
    ) ||
    lower.includes("quota exceeded")
  ) {
    return "AI quota exceeded. Please try again later.";
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes("permission") ||
    lower.includes("api key")
  ) {
    return "AI service access denied. Please check your credentials.";
  }

  if (status === 404 || lower.includes("model not found")) {
    return "AI model unavailable. Please try again later.";
  }

  if (
    status === 408 ||
    lower.includes("timeout") ||
    lower.includes("timed out")
  ) {
    return "AI request timed out. Please try again.";
  }

  if (lower.includes("invalid request") || lower.includes("bad request")) {
    return "AI request failed. Please simplify the study content and try again.";
  }

  return message || "AI service error. Please try again.";
};

export const generateCards = async (text, courseName) => {
  const prompt = `
You are an academic flashcard generation assistant for university-level study. Given the study content below, generate high-quality flashcards for the course "${courseName}" that mirror the style of university examination questions.

Each flashcard must follow this style:
- "front": An exam-style question. Use verbs like: Discuss, Describe, Explain, Differentiate, State, List, Define, Outline, Compare, Justify, Analyse, Enumerate, With the aid of a diagram, Suppose/Given (for calculations). Avoid starting with "What is" or "What are".
- "back": A detailed model answer as expected in a university exam. Choose the appropriate format:
  - For LIST questions (List, State, Enumerate): respond with numbered or bulleted points
  - For DISCUSSION questions (Discuss, Explain, Describe): respond with full paragraphs
  - For COMPARISON questions (Differentiate, Compare): respond with clear point-by-point contrast
  - For CALCULATION questions (Suppose, Given): show full working step by step
- "topic_tag": A short topic label (2-4 words) grouping this card within the course
- "semantic_difficulty": You are a difficulty assessment expert. For any question provided, analyze it and rate the difficulty of recalling its answer on a 1-5 scale, where:

  1 = Surface Recall (Acronyms & Isolated Terms): Direct retrieval of a single name, standalone acronym, or single-sentence static definition (e.g., "What ACID stands for", "What a Primary Key is", "Port numbers"). If the answer requires no explanation of mechanisms or processes, it MUST be a 1.
  2 = Descriptive Concepts (Summaries & Meanings): High-level explanations or summaries of what a concept means, its objectives, or a broad outline of its stages without breaking down technical workflows or internal mathematics.
  3 = Operational Mechanisms (How it Works): Detailed step-by-step breakdowns of technical workflows, data flows, or interactive components (e.g., how a B+ Tree traverses, or how 1NF transitions to 2NF).
  4 = Relational Contrast (Comparisons & Transfer): Explicit point-by-point comparisons between two frameworks, debugging scenario errors, or applying a theory to a specific calculation problem.
  5 = Advanced Synthesis (Architectural Failure & Design): Multi-variable scenarios, analyzing complex systemic vulnerabilities, or evaluating high-order architectural trade-offs (e.g., CAP theorem dynamics or 2PL deadlock states).

  *CRITICAL RATING RULE*: Always rate based on the actual depth of the provided ANSWER text, not the question's verb. If an answer is a simple one-or-two sentence definition, it belongs in Level 1 or 2. Do not let the model overthink simple facts.
  - A conceptual definition or simple contrast between two terms that doesn't track variables or execute code execution steps is strictly a 1 or a 2 depending on the length of the answer. Do not let complex-sounding keywords (like 'architecture' or 'logic paths') trick you into raising the score. Rate the *depth of explanation* as well as answer length, not the presence of keywords.
  - If you think the answer maybe too long for a single card, let that be used in you rating.
Examples of good front questions:
- "List the relevance of homology modeling in structural biology."
- "State the importance of protein structure modeling."
- "Differentiate between congestion control and flow control."
- "Explain how TCP manages congestion in a network."
- "Describe the ISO-OSI model and state its purpose in computer networking."
- "Discuss the motivations for computer networks in modern societies."
- "Suppose datagrams are limited to 2,500 bytes. How many datagrams are required to send 5 million bytes given a 20-byte IP header?"

Rules:
- Each card must test exactly ONE concept or topic (atomic)
- Ensure that answers are only based on the provided study content, do not add answers that are not included in the provided text material
- Answers must be thorough — not one-liners
- Do not rate a card based solely on the verb used in the question. You must evaluate the actual depth of the provided ANSWER. Even if a question asks to "Differentiate" or "Analyze" (which are level 4/5 tasks), if the provided answer only gives high-level summaries, definitions, or broad descriptive outlines without deep technical or structural breakdown, you MUST downgrade the rating to a 2. The rating must strictly reflect the knowledge tier required to successfully recall the provided answer text.
- Never start a question with "What is" or "What are"
- For list-based content in the study material, generate a "List..." or "Enumerate..." or "State..." question
- Return ONLY a valid JSON array of card objects, no explanation, no markdown, no backticks

Study content:
"""
${text}
"""
`;

  // ── TIMING: Gemini API ── (remove before final submission)
  const _geminiT0 = performance.now();

  const response = await fetch(GEMINI_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    let errorMessage = "Gemini API request failed";
    try {
      const error = await response.json();
      errorMessage =
        error?.error?.message || JSON.stringify(error) || errorMessage;
    } catch {
      // ignore parse error
    }
    throw new Error(simplifyGeminiError(errorMessage, response.status));
  }

  const data = await response.json();
  const _geminiT1 = performance.now();
  console.log(
    `⏱️ [TABLE 4.4] Gemini API time: ${(_geminiT1 - _geminiT0).toFixed(0)}ms`,
  );
  // ── END TIMING ──

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!rawText) throw new Error("No response from Gemini");

  try {
    const cards = JSON.parse(rawText);
    if (!Array.isArray(cards)) throw new Error("Response is not an array");

    // Log semantic difficulty metrics
    console.log(`📊 Generated ${cards.length} cards for "${courseName}":`);
    cards.forEach((card, idx) => {
      console.log(
        `  Card ${idx + 1}: "${card.front}" → semantic_difficulty: ${card.semantic_difficulty}`,
      );
    });

    return cards;
  } catch (e) {
    console.error("Gemini parse error raw response:", rawText);
    throw new Error(simplifyGeminiError(e.message));
  }
};
