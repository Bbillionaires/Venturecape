/**
 * Counts meaningful body words in Markdown: strips code, URLs inside links,
 * Markdown syntax and table pipes. Navigation/footer/boilerplate are never part
 * of the Markdown body, so they are excluded by construction.
 */
export function countBodyWords(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^\s*[-*+]\s+/gm, " ")
    .replace(/^\s*\d+\.\s+/gm, " ")
    .replace(/^#{1,6}\s+/gm, " ")
    .replace(/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/gm, " ")
    .replace(/[|*_>#~]/g, " ");
  const words = text.match(/[A-Za-z0-9À-ɏ][A-Za-z0-9À-ɏ'’$%.,-]*/g);
  return words ? words.length : 0;
}
