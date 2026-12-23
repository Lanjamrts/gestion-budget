/**
 * Identifier generation. The reducer stays pure: ids are created by action
 * creators, never inside a reducer.
 */

let fallbackCounter = 0

/**
 * Create a unique id, preferring `crypto.randomUUID`.
 * @param {string} [prefix="id"]
 * @returns {string}
 */
export function createId(prefix = "id") {
  const random =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : `${Date.now().toString(36)}${(fallbackCounter++).toString(36)}`
  return `${prefix}-${random}`
}
