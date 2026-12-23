import { useEffect, useRef, useState } from "react"

const GLYPHS = "ABCDEFGHKMNPRSTXZ#$%&*+=?"
const still = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/** Letters shuffle on hover, then settle back left to right. */
export function Scramble({ text }) {
  const [shown, setShown] = useState(null)
  const timer = useRef(0)
  useEffect(() => () => clearInterval(timer.current), [])
  const run = () => {
    if (still()) return
    clearInterval(timer.current)
    let done = 0
    timer.current = setInterval(() => {
      done += 0.7
      if (done >= text.length) {
        clearInterval(timer.current)
        setShown(null)
        return
      }
      setShown([...text].map((c, i) => (i < done || c === " " ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(""))
    }, 30)
  }
  return (
    <span onPointerEnter={run}>
      <span aria-hidden="true">{shown ?? text}</span>
      <span className="sr-only">{text}</span>
    </span>
  )
}

/** Headline whose letters rise one by one. */
export function Letters({ text }) {
  let n = 0
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, w) => (
          <span key={w}>
            <span className="word">
              {[...word].map((c, i) => <span key={i} className="letter" style={{ animationDelay: `${n++ * 28}ms` }}>{c}</span>)}
            </span>{" "}
          </span>
        ))}
      </span>
    </>
  )
}

/** Endless scrolling band. */
export function Marquee({ items }) {
  return (
    <div className="marquee" aria-hidden="true">
      <div>
        {[0, 1].map((copy) => (
          <ul key={copy}>{[...items, ...items].map((item, i) => <li key={i}>{item}</li>)}</ul>
        ))}
      </div>
    </div>
  )
}
