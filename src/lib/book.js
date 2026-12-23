/** One independent budget per currency. EUR keeps the original storage key. */
export const BOOKS = [["MGA", "Ar"], ["USD", "$"], ["EUR", "€"]]
const KEY = "marge-book"

export function activeBook() {
  try {
    const code = globalThis.localStorage?.getItem(KEY)
    return BOOKS.some(([c]) => c === code) ? code : "EUR"
  } catch {
    return "EUR"
  }
}

export function setBook(code) {
  try { globalThis.localStorage?.setItem(KEY, code) } catch { /* best effort */ }
}
