/** Large serif money numeral with de-emphasised decimals, count-up and rolling digits. */
import { useEffect, useRef, useState } from "react"
import Ticker from "./Ticker.jsx"

const SESSION_KEY = "marge:hero-counted"

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
}

function hasCounted(key) {
  try { return sessionStorage.getItem(key) === "1" } catch { return false }
}

/**
 * @param {{minor: number, currency: string, locale: "fr"|"en", countUp?: boolean, className?: string, label?: string}} props
 */
export default function HeroNumeral({ minor, currency, locale, countUp = false, className = "", label }) {
  const key = `${SESSION_KEY}:${locale}:${currency}`
  const [counting, setCounting] = useState(() => Boolean(countUp && !prefersReducedMotion() && !hasCounted(key)))
  const [animated, setAnimated] = useState(0)
  const target = useRef(minor)

  useEffect(() => { target.current = minor }, [minor])

  useEffect(() => {
    if (!counting) return undefined
    const start = performance.now()
    let frame = 0
    let lastPaint = 0
    const step = (now) => {
      const progress = Math.min(1, (now - start) / 900)
      if (progress < 1 && now - lastPaint < 80) {
        frame = requestAnimationFrame(step)
        return
      }
      lastPaint = now
      const eased = 1 - (1 - progress) ** 3
      setAnimated(Math.round(target.current * eased))
      if (progress < 1) {
        frame = requestAnimationFrame(step)
      } else {
        setCounting(false)
        try { sessionStorage.setItem(key, "1") } catch { /* ignore */ }
      }
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [counting, key])

  const value = counting ? animated : minor

  return (
    <Ticker
      minor={value}
      currency={currency}
      locale={locale}
      label={label}
      animate={!counting}
      className={`hero-numeral ${className}`.trim()}
      decimalsClass="hero-numeral__decimals"
      currencyClass="hero-numeral__currency"
    />
  )
}
