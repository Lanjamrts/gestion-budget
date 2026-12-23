/** Minimal toast system with optional undo action and polite live region. */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react"
import { createId } from "../lib/id.js"
import { IconButton } from "./IconButton.jsx"

const ToastContext = createContext(null)

/**
 * @param {{children: import("react").ReactNode}} props
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())

  const remove = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
  }, [])

  const notify = useCallback((message, { actionLabel, onAction, duration = 8000 } = {}) => {
    const id = createId("toast")
    setToasts((current) => [...current, { id, message, actionLabel, onAction }])
    timers.current.set(id, setTimeout(() => remove(id), duration))
    return id
  }, [remove])

  const value = useMemo(() => ({ notify, remove }), [notify, remove])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div className="toast" key={toast.id}>
            <span className="toast__message">{toast.message}</span>
            {toast.actionLabel && (
              <button
                type="button"
                className="toast__action"
                onClick={() => {
                  toast.onAction?.()
                  remove(toast.id)
                }}
              >
                {toast.actionLabel}
              </button>
            )}
            <IconButton label="Fermer" onClick={() => remove(toast.id)} name="x" />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

/** @returns {{notify: Function, remove: Function}} */
export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error("useToast must be used inside ToastProvider")
  return context
}
