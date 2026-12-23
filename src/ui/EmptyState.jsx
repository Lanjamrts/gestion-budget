/** Empty state with simple geometric line art and one clear action. */
export function EmptyState({ title, hint, actionLabel, onAction }) {
  return (
    <div className="empty">
      <svg className="empty__art" viewBox="0 0 80 56" fill="none" aria-hidden="true">
        <rect x="6" y="8" width="68" height="40" rx="4" />
        <path d="M6 20h68M20 32h18M20 40h28" />
        <circle cx="60" cy="36" r="6" />
      </svg>
      <p className="empty__title">{title}</p>
      {hint && <p className="empty__hint">{hint}</p>}
      {actionLabel && onAction && (
        <button type="button" className="button button--primary button--sm" onClick={onAction}>{actionLabel}</button>
      )}
    </div>
  )
}
