/** Loading placeholder. */
export function Skeleton({ lines = 3, height = 16 }) {
  return (
    <div className="skeleton" aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} className="skeleton__line" style={{ width: `${100 - index * 12}%`, height }} />
      ))}
    </div>
  )
}
