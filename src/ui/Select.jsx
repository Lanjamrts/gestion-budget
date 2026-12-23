/** Labelled select. */
import { useId } from "react"

export function Select({ label, options, error, id, className = "", ...rest }) {
  const generated = useId()
  const selectId = id || generated
  return (
    <div className={`field ${error ? "field--error" : ""}`}>
      {label && <label className="field__label" htmlFor={selectId}>{label}</label>}
      <select
        id={selectId}
        className={`field__input field__select ${className}`}
        aria-invalid={Boolean(error)}
        {...rest}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
      {error && <span className="field__error" role="alert">{error}</span>}
    </div>
  )
}
