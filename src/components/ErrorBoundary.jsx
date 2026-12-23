/** Friendly recovery screen that can export data before resetting. */
import { Component } from "react"
import { t } from "../lib/i18n.js"
import { STORAGE_KEY } from "../lib/schema.js"

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  exportData = () => {
    const content = globalThis.localStorage?.getItem(STORAGE_KEY) || "{}"
    const url = URL.createObjectURL(new Blob([content], { type: "application/json" }))
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = "marge-recovery.json"
    anchor.click()
    URL.revokeObjectURL(url)
  }

  reset = () => {
    try {
      globalThis.localStorage?.removeItem(STORAGE_KEY)
    } catch (error) {
      void error
    }
    globalThis.location?.reload()
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="error-screen" role="alert">
        <div className="error-screen__panel">
          <h1>{t("error.title")}</h1>
          <p>{t("error.message")}</p>
          <div className="error-screen__actions">
            <button type="button" className="button button--ghost" onClick={this.exportData}>{t("error.exportFirst")}</button>
            <button type="button" className="button button--primary" onClick={this.reset}>{t("error.reset")}</button>
          </div>
        </div>
      </div>
    )
  }
}
