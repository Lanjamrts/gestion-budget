/** Localized month-picker popover with a year stepper and keyboard grid. */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useLocale, useT } from "../store/I18nContext.jsx"
import { intlLocale, monthLabel } from "../lib/i18n.js"
import { monthKey, parseMonthKey, todayLocal } from "../lib/dates.js"
import { Icon } from "../ui/Icon.jsx"
import { IconButton } from "../ui/IconButton.jsx"

const COLS = 3

export function MonthPicker({ month, onSelect }) {
  const t = useT()
  const locale = useLocale()
  const parsed = parseMonthKey(month) || parseMonthKey(monthKey(todayLocal()))
  const [open, setOpen] = useState(false)
  const [year, setYear] = useState(parsed.year)
  const [focusIndex, setFocusIndex] = useState(parsed.month - 1)
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 320 })
  const triggerRef = useRef(null)
  const panelRef = useRef(null)
  const monthRefs = useRef([])
  const panelId = useId()
  const intl = intlLocale(locale)

  const monthNames = useMemo(
    () => Array.from({ length: 12 }, (_, index) =>
      new Intl.DateTimeFormat(intl, { month: "long" }).format(new Date(2024, index, 1))),
    [intl]
  )

  const closeAndFocusTrigger = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  const openPicker = () => {
    setYear(parsed.year)
    setFocusIndex(parsed.month - 1)
    setOpen(true)
  }

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return
    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (!rect) return
      const viewport = globalThis.innerWidth || 1024
      const width = Math.min(320, viewport - 16)
      const left = Math.max(8, Math.min(rect.left, viewport - width - 8))
      const panelHeight = panelRef.current?.offsetHeight || 260
      let top = rect.bottom + 8
      if (top + panelHeight > (globalThis.innerHeight || 768) - 8) {
        top = Math.max(8, rect.top - panelHeight - 8)
      }
      setCoords({ top, left, width })
    }
    updatePosition()
    globalThis.addEventListener?.("resize", updatePosition)
    globalThis.addEventListener?.("scroll", updatePosition, true)
    return () => {
      globalThis.removeEventListener?.("resize", updatePosition)
      globalThis.removeEventListener?.("scroll", updatePosition, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const selected = monthRefs.current[parsed.month - 1]
    selected?.focus()
    const onDocMouseDown = (event) => {
      if (panelRef.current?.contains(event.target) || triggerRef.current?.contains(event.target)) return
      setOpen(false)
    }
    const onDocKeyDown = (event) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      closeAndFocusTrigger()
    }
    document.addEventListener("mousedown", onDocMouseDown)
    document.addEventListener("keydown", onDocKeyDown)
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown)
      document.removeEventListener("keydown", onDocKeyDown)
    }
  }, [open, parsed.month])

  const choose = (index) => {
    onSelect(`${year}-${String(index + 1).padStart(2, "0")}`)
    closeAndFocusTrigger()
  }

  const moveFocus = (next) => {
    const index = Math.max(0, Math.min(11, next))
    setFocusIndex(index)
    monthRefs.current[index]?.focus()
  }

  const onMonthKeyDown = (event, index) => {
    let next = null
    if (event.key === "ArrowLeft") next = index - 1
    else if (event.key === "ArrowRight") next = index + 1
    else if (event.key === "ArrowUp") next = index - COLS
    else if (event.key === "ArrowDown") next = index + COLS
    else if (event.key === "Home") next = 0
    else if (event.key === "End") next = 11
    if (next === null) return
    event.preventDefault()
    moveFocus(next)
  }

  const panel = open ? createPortal(
    <div
      ref={panelRef}
      id={panelId}
      className="month-picker__panel"
      role="dialog"
      aria-label={t("period.pickMonth")}
      style={{ top: coords.top, left: coords.left, width: coords.width }}
    >
      <div className="month-picker__head">
        <IconButton name="chevronLeft" label={t("period.previousYear")} onClick={() => setYear((value) => value - 1)} />
        <span className="month-picker__year" aria-live="polite">{year}</span>
        <IconButton name="chevronRight" label={t("period.nextYear")} onClick={() => setYear((value) => value + 1)} />
      </div>
      <div className="month-picker__grid" role="group" aria-label={`${t("period.pickMonth")} ${year}`}>
        {monthNames.map((name, index) => {
          const selected = year === parsed.year && index === parsed.month - 1
          return (
            <button
              type="button"
              key={index}
              ref={(node) => { monthRefs.current[index] = node }}
              className={`month-picker__month ${selected ? "is-selected" : ""}`}
              aria-pressed={selected}
              tabIndex={index === focusIndex ? 0 : -1}
              onFocus={() => setFocusIndex(index)}
              onKeyDown={(event) => onMonthKeyDown(event, index)}
              onClick={() => choose(index)}
            >
              {name}
            </button>
          )
        })}
      </div>
    </div>,
    document.body
  ) : null

  return (
    <div className="month-picker">
      <button
        ref={triggerRef}
        type="button"
        className="month-picker__trigger"
        aria-label={t("period.pickMonth")}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => (open ? setOpen(false) : openPicker())}
      >
        <Icon name="calendar" size={15} />
        <span>{monthLabel(month)}</span>
        <Icon name="chevronDown" size={13} />
      </button>
      {panel}
    </div>
  )
}

export default MonthPicker
