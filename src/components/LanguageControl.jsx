/** Compact accessible language switch for the app header. */
import { useRef } from "react"
import { useT } from "../store/I18nContext.jsx"

const LANGUAGES = [
  { value: "fr", short: "FR", label: "Français" },
  { value: "en", short: "EN", label: "English" },
]

/**
 * @param {{value: "fr"|"en", onChange: (next: "fr"|"en") => void}} props
 */
export function LanguageControl({ value, onChange }) {
  const t = useT()
  const refs = useRef({})
  const activeIndex = Math.max(0, LANGUAGES.findIndex((language) => language.value === value))

  const selectByIndex = (index) => {
    const language = LANGUAGES[index]
    if (!language) return
    onChange(language.value)
    refs.current[language.value]?.focus()
  }

  const onKeyDown = (event, index) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault()
      selectByIndex((index + 1) % LANGUAGES.length)
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault()
      selectByIndex((index - 1 + LANGUAGES.length) % LANGUAGES.length)
    } else if (event.key === "Home") {
      event.preventDefault()
      selectByIndex(0)
    } else if (event.key === "End") {
      event.preventDefault()
      selectByIndex(LANGUAGES.length - 1)
    }
  }

  return (
    <div className="language-control" role="radiogroup" aria-label={t("settings.language")}>
      {LANGUAGES.map((language, index) => {
        const checked = value === language.value
        return (
          <button
            key={language.value}
            ref={(node) => { refs.current[language.value] = node }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={language.label}
            title={language.label}
            tabIndex={index === activeIndex ? 0 : -1}
            className={`language-control__option ${checked ? "is-active" : ""}`}
            onClick={() => onChange(language.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {language.short}
          </button>
        )
      })}
    </div>
  )
}

export default LanguageControl
