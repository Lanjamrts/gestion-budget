/** PWA update prompt shown only when a genuinely new service worker is waiting. */
import { useEffect, useRef, useState } from "react"
import { useRegisterSW } from "virtual:pwa-register/react"
import { useT } from "../store/I18nContext.jsx"
import { Button } from "../ui/Button.jsx"
import { IconButton } from "../ui/IconButton.jsx"

const DISMISS_KEY = "marge:update-dismissed"

function readDismissed() {
  try {
    return globalThis.sessionStorage?.getItem(DISMISS_KEY) === "1"
  } catch {
    return false
  }
}

function writeDismissed(dismissed) {
  try {
    if (dismissed) globalThis.sessionStorage?.setItem(DISMISS_KEY, "1")
    else globalThis.sessionStorage?.removeItem(DISMISS_KEY)
  } catch {
    // Session storage can be unavailable; dismissal still lives in component state.
  }
}

export function UpdatePrompt() {
  const t = useT()
  const { needRefresh: needTuple, updateServiceWorker } = useRegisterSW()
  const needRefresh = Array.isArray(needTuple) ? needTuple[0] : Boolean(needTuple)
  const setNeedRefresh = Array.isArray(needTuple) ? needTuple[1] : null
  const [dismissed, setDismissed] = useState(readDismissed)
  const initialNeed = useRef(needRefresh)

  useEffect(() => {
    if (!initialNeed.current) {
      writeDismissed(false)
      setDismissed(false)
    }
  }, [])

  if (!needRefresh || dismissed) return null
  const hasController = Boolean(globalThis.navigator?.serviceWorker?.controller)
  if (!hasController) return null

  const dismiss = () => {
    setDismissed(true)
    writeDismissed(true)
    setNeedRefresh?.(false)
  }

  const reload = () => {
    setNeedRefresh?.(false)
    updateServiceWorker?.(true)
  }

  return (
    <div className="update-prompt" role="status">
      <span>{t("toast.updateAvailable")}</span>
      <Button size="sm" variant="primary" onClick={reload}>{t("toast.reload")}</Button>
      <IconButton name="x" label={t("common.close")} onClick={dismiss} size={15} />
    </div>
  )
}

export default UpdatePrompt
