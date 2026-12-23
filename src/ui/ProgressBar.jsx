/** Progress bar with an accessible role and a textual state label. */
/** @param {{value: number, max: number, state?: "under"|"warning"|"reached"|"over"|"neutral"|"no-limit", label?: string}} props */
export function ProgressBar({ value, max, state = "under", label }) {
  const percent = max > 0 ? Math.min(Math.round((value / max) * 100), 100) : 0
  return (
    <div
      className={`progress progress--${state}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={Math.max(1, max)}
      aria-valuenow={Math.max(0, Math.round(value))}
      aria-label={label}
    >
      <div className="progress__fill" style={{ width: `${percent}%` }} />
    </div>
  )
}
