/**
 * Simple markdown parser for converting markdown to HTML
 * Supports: bold, lists, line breaks
 */

export const parseMarkdown = (text) => {
  if (text == null) return "";

  const safeText = typeof text === "string" ? text : String(text);
  let html = safeText;

  // Convert bold (**text** or __text__)
  html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/__(.*?)__/g, "<strong>$1</strong>");

  // Split by newlines to process line-by-line
  const lines = html.split("\n");
  let inList = false;
  let processedLines = [];

  for (const line of lines) {
    const trimmed = line.trim();

    // Check if line is a list item (- or *)
    if (trimmed.match(/^[-*]\s+/)) {
      if (!inList) {
        processedLines.push("<ul>");
        inList = true;
      }
      const listItem = trimmed.replace(/^[-*]\s+/, "");
      processedLines.push(`<li>${listItem}</li>`);
    } else {
      if (inList && trimmed !== "") {
        processedLines.push("</ul>");
        inList = false;
      }
      if (trimmed !== "") {
        processedLines.push(`<p>${trimmed}</p>`);
      }
    }
  }

  // Close any open list
  if (inList) {
    processedLines.push("</ul>");
  }

  return processedLines.join("");
};
