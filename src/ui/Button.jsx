/** Button with restrained variants. Always a real button with an explicit type. */
export function Button({
  children,
  variant = "secondary",
  size = "md",
  type = "button",
  className = "",
  ...rest
}) {
  return (
    <button type={type} className={`button button--${variant} button--${size} ${className}`} {...rest}>
      {children}
    </button>
  )
}

export default Button
