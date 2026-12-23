/** Rolling-digit money ticker: digits slide vertically when the value changes. */
import { useState } from "react"
import { money, moneyParts } from "../lib/i18n.js"

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
}

function unchanged(character) {
  return !/\d/.test(character)
}

/**
 * Render a rolling sequence of characters aligned on the right edge.
 * @param {string} previous
 * @param {string} next
 * @param {string} keyPrefix
 * @returns {import("react").ReactNode[]}
 */
function rollSequence(previous, next, keyPrefix) {
  if (previous === next) {
    return [...next].map((character, index) => (
      <span key={`${keyPrefix}-${index}`} className="ticker__cell">{character}</span>
    ))
  }
  const length = Math.max(previous.length, next.length)
  const before = previous.padStart(length, "\u2007")
  const after = next.padStart(length, "\u2007")
  let changed = 0
  return [...after].map((character, index) => {
    const previousCharacter = before[index] || "\u2007"
    if (character === "\u2007") return <span key={`${keyPrefix}-${index}`} className="ticker__cell" aria-hidden="true" />
    const rolling = previousCharacter !== character && !unchanged(character) && !unchanged(previousCharacter)
    if (!rolling) {
      return <span key={`${keyPrefix}-${index}`} className="ticker__cell">{character}</span>
    }
    const delay = changed * 20
    changed += 1
    return (
      <span
        key={`${keyPrefix}-${index}`}
        className="ticker__digit is-rolling"
        style={{ "--ticker-i": delay }}
      >
        <span className="ticker__track">
          <span className="ticker__cell">{previousCharacter}</span>
          <span className="ticker__cell">{character}</span>
        </span>
      </span>
    )
  })
}

/**
 * @param {{minor: number, currency: string, locale: "fr"|"en", className?: string, label?: string, animate?: boolean, decimalsClass?: string, currencyClass?: string}} props
 */
export default function Ticker({
  minor,
  currency,
  locale,
  className = "",
  label,
  animate = true,
  decimalsClass = "ticker__decimals",
  currencyClass = "ticker__currency",
}) {
  const parts = moneyParts(minor, currency, locale)
  const [history, setHistory] = useState({ previous: parts, current: parts })
  if (history.current.integer !== parts.integer || history.current.fraction !== parts.fraction) {
    setHistory({ previous: history.current, current: parts })
  }
  const previousParts = history.previous

  const prefix = locale === "en" && parts.currency ? parts.currency : ""
  const suffix = locale === "fr" && parts.currency ? ` ${parts.currency}` : ""
  const shouldAnimate = animate && !prefersReducedMotion()

  const integer = shouldAnimate
    ? rollSequence(previousParts.integer, parts.integer, "int")
    : [...parts.integer].map((character, index) => (
      <span key={`int-${index}`} className="ticker__cell">{character}</span>
    ))
  const fraction = shouldAnimate
    ? rollSequence(previousParts.fraction, parts.fraction, "frac")
    : [...parts.fraction].map((character, index) => (
      <span key={`frac-${index}`} className="ticker__cell">{character}</span>
    ))

  const spoken = label ? `${label}: ${money(minor, currency, locale)}` : money(minor, currency, locale)

  return (
    <span className={`ticker ${className}`.trim()}>
      <span className="sr-only">{spoken}</span>
      <span aria-hidden="true" className="ticker__value">
        {prefix && <span className={currencyClass}>{prefix}</span>}
        <span className="ticker__integer">{integer}</span>
        {parts.decimal && (
          <span className={decimalsClass}>
            {parts.decimal}
            <span className="ticker__fraction">{fraction}</span>
          </span>
        )}
        {suffix && <span className={currencyClass}>{suffix}</span>}
      </span>
    </span>
  )
}
