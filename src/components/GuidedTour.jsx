/** First-visit three-step coachmark tour, keyboard accessible and skippable. */
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useT } from "../store/I18nContext.jsx"
import { Icon } from "../ui/Icon.jsx"
import { Button } from "../ui/Button.jsx"

const STEPS = [
  { key: "command", title: "tour.commandTitle", body: "tour.commandBody", icon: "search" },
  { key: "period", title: "tour.periodTitle", body: "tour.periodBody", icon: "calendar" },
  { key: "safe", title: "tour.safeTitle", body: "tour.safeBody", icon: "wallet" },
]

/**
 * @param {{onDone: () => void}} props
 */
export default function GuidedTour({ onDone }) {
  const t = useT()
  const [index, setIndex] = useState(0)
  const cardRef = useRef(null)
  const step = STEPS[index]
  const last = index === STEPS.length - 1

  useEffect(() => {
    cardRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault()
        onDone()
        return
      }
      if (event.key !== "Tab" || !cardRef.current) return
      const focusable = [...cardRef.current.querySelectorAll("button:not([disabled])")]
      if (!focusable.length) return
      const first = focusable[0]
      const lastItem = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", onKey, true)
    return () => document.removeEventListener("keydown", onKey, true)
  }, [onDone])

  return createPortal(
    <aside
      ref={cardRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-labelledby="tour-title"
      aria-describedby="tour-body"
      className={`tour-card tour-card--${step.key}`}
    >
      <div className="tour-card__head">
        <span className="tour-card__icon" aria-hidden="true"><Icon name={step.icon} size={18} /></span>
        <span className="micro-label">{t("tour.title")} · {index + 1} / {STEPS.length}</span>
      </div>
      <h2 id="tour-title" className="tour-card__title">{t(step.title)}</h2>
      <p id="tour-body" className="tour-card__body">{t(step.body)}</p>
      <div className="tour-card__dots" aria-hidden="true">
        {STEPS.map((item, position) => (
          <span key={item.key} className={position === index ? "is-active" : ""} />
        ))}
      </div>
      <div className="tour-card__actions">
        <button type="button" className="text-action" onClick={onDone}>{t("tour.skip")}</button>
        <div className="row">
          {index > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setIndex((value) => value - 1)}>{t("tour.prev")}</Button>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={() => (last ? onDone() : setIndex((value) => value + 1))}
          >
            {last ? t("tour.done") : t("tour.next")}
          </Button>
        </div>
      </div>
    </aside>,
    document.body
  )
}
