/** Tiny accent-insensitive fuzzy matcher used by the command palette. */

/** @param {string} value */
export function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
}

/**
 * Score how well `query` matches `text`. Higher is better, -1 means no match.
 * @param {string} query
 * @param {string} text
 * @returns {number}
 */
export function fuzzyScore(query, text) {
  const q = normalizeText(query).trim()
  const t = normalizeText(text)
  if (!q) return 0
  if (!t) return -1
  const direct = t.indexOf(q)
  if (direct >= 0) return 100 - direct + (direct === 0 ? 20 : 0)
  let qi = 0
  let last = -2
  let score = 0
  for (let i = 0; i < t.length && qi < q.length; i += 1) {
    if (t[i] !== q[qi]) continue
    score += 2
    if (i === last + 1) score += 4
    if (i === 0 || /[\s\-_/.,]/.test(t[i - 1])) score += 3
    last = i
    qi += 1
  }
  return qi === q.length ? score : -1
}

/**
 * Filter and sort items by fuzzy score on their searchable text.
 * @template T
 * @param {string} query
 * @param {T[]} items
 * @param {(item: T) => string} getText
 * @returns {T[]}
 */
export function fuzzyFilter(query, items, getText) {
  return items
    .map((item) => ({ item, score: fuzzyScore(query, getText(item)) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item)
}
