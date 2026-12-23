/** Segmented control for a small set of mutually exclusive options. */
/** @param {{options: Array<{value: string, label: string, ariaLabel?: string}>, value: string, onChange: (value: string) => void, label?: string, className?: string}} props */
export function SegmentedControl({ options, value, onChange, label, className = "" }) {
  return (
    <div className={`segmented ${className}`.trim()} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          type="button"
          key={option.value}
          className={`segmented__item ${value === option.value ? "is-active" : ""}`}
          aria-pressed={value === option.value}
          aria-label={option.ariaLabel}
          title={option.ariaLabel}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
