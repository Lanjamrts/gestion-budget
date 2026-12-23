/** Labelled text input with an accessible error message. */
import { forwardRef, useId } from "react"

export const Input = forwardRef(function Input(
  { label, error, hint, id, className = "", ...rest },
  ref
) {
  const generated = useId()
  const inputId = id || generated
  const errorId = `${inputId}-error`
  const hintId = `${inputId}-hint`
  return (
    <div className={`field ${error ? "field--error" : ""}`}>
      {label && <label className="field__label" htmlFor={inputId}>{label}</label>}
      <input
        ref={ref}
        id={inputId}
        className={`field__input ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={[error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined}
        {...rest}
      />
      {hint && !error && <span className="field__hint" id={hintId}>{hint}</span>}
      {error && <span className="field__error" id={errorId} role="alert">{error}</span>}
    </div>
  )
})
