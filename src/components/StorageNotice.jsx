/** Dismissible banner shown when saved data could not be read. */
import { useBudgetStore } from "../store/budgetStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { Button } from "../ui/Button.jsx"
import { todayLocal } from "../lib/dates.js"

function downloadRaw(raw) {
  const url = URL.createObjectURL(new Blob([raw || ""], { type: "application/json" }))
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = `marge-raw-backup-${todayLocal()}.json`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function StorageNotice() {
  const { state, actions } = useBudgetStore()
  const t = useT()
  if (state.notice?.kind !== "corrupted") return null
  return (
    <div className="storage-notice storage-notice--banner" role="alert">
      <div>
        <strong>{t("workspace.corruptedTitle")}</strong>
        <p>{t("workspace.corruptedMessage")}</p>
      </div>
      <div className="row">
        <Button size="sm" onClick={() => downloadRaw(state.notice.raw)}>{t("workspace.exportRaw")}</Button>
        <Button size="sm" variant="ghost" onClick={actions.dismissNotice}>{t("workspace.dismiss")}</Button>
      </div>
    </div>
  )
}
