/** Accessible icon button with visible focus styles. */
import { Icon } from "./Icon.jsx"

/**
 * @param {{name: string, label: string, size?: number, onClick?: () => void, variant?: "ghost"|"primary", className?: string}} props
 */
export function IconButton({ name, label, size = 18, onClick, variant = "ghost", className }) {
  return (
    <button type="button" className={`icon-button icon-button--${variant} ${className || ""}`} onClick={onClick} aria-label={label}>
      <Icon name={name} size={size} />
    </button>
  )
}

export default IconButton
