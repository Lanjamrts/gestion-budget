/** Explicit light / dark / system theme control with radiogroup semantics. */
import { useRef } from "react"
import { Icon } from "../ui/Icon.jsx"
import { useT } from "../store/I18nContext.jsx"
import { THEME_OPTIONS } from "../lib/theme.js"

/**
 * @param {{value: "light"|"dark"|"system", onChange: (next: "light"|"dark"|"system") => void, compact?: boolean, label?: string}} props
 */
export function ThemeControl({ value, onChange, compact = false, label }) {
  const t = useT()
  const refs = useRef({})
  const activeIndex = Math.max(0, THEME_OPTIONS.findIndex((option) => option.value === value))

  const selectByIndex = (index) => {
    const option = THEME_OPTIONS[index]
    if (!option) return
    onChange(option.value)
    refs.current[option.value]?.focus()
  }

  const onKeyDown = (event, index) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault()
      selectByIndex((index + 1) % THEME_OPTIONS.length)
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault()
      selectByIndex((index - 1 + THEME_OPTIONS.length) % THEME_OPTIONS.length)
    } else if (event.key === "Home") {
      event.preventDefault()
      selectByIndex(0)
    } else if (event.key === "End") {
      event.preventDefault()
      selectByIndex(THEME_OPTIONS.length - 1)
    }
  }

  return (
    <div
      className={`theme-control ${compact ? "theme-control--compact" : ""}`}
      role="radiogroup"
      aria-label={label || t("settings.theme")}
    >
      {THEME_OPTIONS.map((option, index) => {
        const checked = value === option.value
        const text = t(option.labelKey)
        return (
          <button
            key={option.value}
            ref={(node) => { refs.current[option.value] = node }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={text}
            title={text}
            tabIndex={index === activeIndex ? 0 : -1}
            className={`theme-control__option ${checked ? "is-active" : ""}`}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            <Icon name={option.icon} size={15} />
            <span className="theme-control__label">{text}</span>
          </button>
        )
      })}
    </div>
  )
}

export default ThemeControl
