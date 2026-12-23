import { StrictMode, Suspense, lazy, useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { flushSync } from "react-dom"
import "./styles/fonts.css"
import "./styles/tokens.css"
import "./styles/base.css"
import "./styles/layout.css"
import "./styles/components.css"
import "./styles/pages.css"
import "./styles/quiet.css"
import "./styles/charts.css"
import "./styles/modern.css"
import "./styles/landing.css"
import "./styles/premium.css"

import Landing from "./pages/Landing.jsx"

const loadApp = () => import("./App.jsx")
const App = lazy(loadApp)

let prefetched = false
function prefetchApp() {
  if (prefetched) return
  prefetched = true
  void loadApp()
}

function isAppRoute() {
  return window.location.hash.startsWith("#/") || window.matchMedia?.("(display-mode: standalone)").matches || Boolean(window.navigator?.standalone)
}

function AppSkeleton() {
  return (
    <div className="app-skeleton" aria-hidden="true">
      <div className="app-skeleton__rail" />
      <div className="app-skeleton__main">
        <div className="app-skeleton__bar" />
        <div className="app-skeleton__numeral" />
        <div className="app-skeleton__line" />
      </div>
    </div>
  )
}

function Router() {
  const [mode, setMode] = useState(() => (isAppRoute() ? "app" : "landing"))
  useEffect(() => {
    if (mode === "app") {
      if (!prefetched) prefetchApp()
      return undefined
    }
    let idle = 0
    let timer = 0
    const startPrefetch = () => {
      if (window.requestIdleCallback) idle = window.requestIdleCallback(prefetchApp, { timeout: 2000 })
      else prefetchApp()
    }
    timer = window.setTimeout(startPrefetch, 5000)
    const onHash = () => { if (isAppRoute()) setMode("app") }
    window.addEventListener("hashchange", onHash)
    return () => {
      window.clearTimeout(timer)
      if (idle && window.cancelIdleCallback) window.cancelIdleCallback(idle)
      window.removeEventListener("hashchange", onHash)
    }
  }, [mode])

  const enterApp = () => {
    prefetchApp()
    const commit = () => {
      flushSync(() => {
        setMode("app")
        if (!window.location.hash.startsWith("#/")) window.location.hash = "#/overview"
      })
    }
    const doc = globalThis.document
    const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    void loadApp().then(() => {
      if (doc?.startViewTransition && !reduced) doc.startViewTransition(commit)
      else commit()
    })
  }

  if (mode === "app") {
    return <Suspense fallback={<AppSkeleton />}><App /></Suspense>
  }
  return <Landing onEnterApp={enterApp} onPrefetch={prefetchApp} />
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Router />
  </StrictMode>
)
