/** App shell: grouped rail, quiet top bar, lazy pages and global modals. */
import { lazy, Suspense, useEffect, useState } from "react"
import { BudgetProvider, useBudgetStore } from "./store/budgetStore.jsx"
import { PeriodProvider, usePeriod } from "./store/periodStore.jsx"
import { NavProvider, useNav } from "./store/navStore.jsx"
import { useT } from "./store/I18nContext.jsx"
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts.js"
import ErrorBoundary from "./components/ErrorBoundary.jsx"
import { UpdatePrompt } from "./components/UpdatePrompt.jsx"
import { MobileNav } from "./components/MobileNav.jsx"
import { BrandMark } from "./components/BrandMark.jsx"
import { StorageNotice } from "./components/StorageNotice.jsx"
import GuidedTour from "./components/GuidedTour.jsx"
import CurrencySwitch from "./components/CurrencySwitch.jsx"
import ChatBot from "./components/ChatBot.jsx"
import PeriodSwitcher from "./components/PeriodSwitcher.jsx"
import TransactionForm from "./components/TransactionForm.jsx"
import Overview from "./pages/Overview.jsx"
import Transactions from "./pages/Transactions.jsx"
import Budgets from "./pages/Budgets.jsx"
import Goals from "./pages/Goals.jsx"
import Accounts from "./pages/Accounts.jsx"
import Categories from "./pages/Categories.jsx"
import Recurring from "./pages/Recurring.jsx"
import Settings from "./pages/Settings.jsx"
import { Modal } from "./ui/Modal.jsx"
import { todayLocal, monthKey } from "./lib/dates.js"
import { IconButton } from "./ui/IconButton.jsx"
import { Icon } from "./ui/Icon.jsx"
import { Skeleton } from "./ui/Skeleton.jsx"
import { ToastProvider } from "./ui/Toast.jsx"
import { ThemeControl } from "./components/ThemeControl.jsx"
import { LanguageControl } from "./components/LanguageControl.jsx"
import { useAppliedTheme } from "./hooks/useTheme.js"
import { NAV_GROUPS } from "./lib/navigation.js"

const Reports = lazy(() => import("./pages/Reports.jsx"))
const YearReview = lazy(() => import("./pages/YearReview.jsx"))
const CommandPalette = lazy(() => import("./components/CommandPalette.jsx"))

function Shell() {
  const { data, actions, state } = useBudgetStore()
  const { section, navigate } = useNav()
  const { shiftMonth } = usePeriod()
  const t = useT()
  const [formOpen, setFormOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  const tourOpen = !data.settings.tourDone && data.transactions.length > 0
  const { showHelp, setShowHelp } = useKeyboardShortcuts({
    openForm: () => setFormOpen(true),
    openCommand: () => setCommandOpen(true),
    navigate,
    shiftMonth,
  })
  useAppliedTheme(data.settings.theme)

  const currentMonth = monthKey(todayLocal())
  useEffect(() => {
    if (!data.settings.onboardingDone || data.recurring.length === 0) return
    actions.generateRecurring(new Date(), { recurring: data.recurring, transactions: data.transactions })
  }, [data.settings.onboardingDone, data.recurring, data.transactions, actions, currentMonth])

  useEffect(() => {
    const onOpenCommand = () => setCommandOpen(true)
    const onOpenForm = () => setFormOpen(true)
    window.addEventListener("marge:open-command", onOpenCommand)
    window.addEventListener("marge:open-form", onOpenForm)
    return () => {
      window.removeEventListener("marge:open-command", onOpenCommand)
      window.removeEventListener("marge:open-form", onOpenForm)
    }
  }, [])

  const openForm = () => setFormOpen(true)
  const renderPage = () => {
    switch (section) {
      case "transactions": return <Transactions openForm={openForm} />
      case "budgets": return <Budgets />
      case "goals": return <Goals />
      case "accounts": return <Accounts />
      case "categories": return <Categories />
      case "recurring": return <Recurring />
      case "reports": return <Suspense fallback={<Skeleton lines={6} />}><Reports /></Suspense>
      case "review": return <Suspense fallback={<Skeleton lines={6} />}><YearReview onClose={() => navigate("overview")} /></Suspense>
      case "settings": return <Settings />
      default: return <Overview openForm={openForm} />
    }
  }

  return (
    <div className="shell shell--quiet">
      <a className="skip-link" href="#main">{t("common.skipToContent")}</a>
      <aside className="rail">
        <div className="rail__brand">
          <BrandMark />
          <span className="brand-wordmark">{t("app.name")}</span>
        </div>
        <nav className="rail__nav" aria-label={t("nav.sections")}>
          {NAV_GROUPS.map((group, index) => (
            <div className="rail__group" key={group.label || `group-${index}`}>
              {group.label && <p className="rail__group-label micro-label">{t(group.label)}</p>}
              <ul>
                {group.items.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      className={`rail__item ${section === item.key ? "is-active" : ""}`}
                      aria-current={section === item.key ? "page" : undefined}
                      title={t(item.label)}
                      onClick={() => navigate(item.key)}
                    >
                      <Icon name={item.icon} size={17} />
                      <span>{t(item.label)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="rail__footer">
          <button type="button" className="rail__command" onClick={() => setCommandOpen(true)}>
            <Icon name="search" size={14} />
            <span>{t("shell.searchHint")}</span>
          </button>
          <div className="rail__controls">
            <ThemeControl compact value={data.settings.theme} onChange={(theme) => actions.updateSettings({ theme })} />
            <LanguageControl value={data.settings.locale} onChange={(locale) => actions.updateSettings({ locale })} />
          </div>
        </div>
      </aside>

      <header className="topbar">
        <div className="topbar__brand">
          <BrandMark />
          <span className="brand-wordmark">{t("app.name")}</span>
        </div>
        <div className="topbar__period"><PeriodSwitcher /></div>
        <div className="topbar__actions">
          <CurrencySwitch />
          <button type="button" className="command-pill" onClick={() => setCommandOpen(true)} aria-label={t("shell.search")}>
            <Icon name="search" size={15} />
            <span>{t("shell.search")}</span>
            <kbd>Ctrl K</kbd>
          </button>
          <IconButton name="search" label={t("shell.search")} onClick={() => setCommandOpen(true)} size={18} className="topbar__search-mobile" />
          <button type="button" className="button button--primary" onClick={openForm}>
            <Icon name="plus" size={16} /> <span>{t("common.add")}</span>
          </button>
        </div>
      </header>

      <ChatBot />

      <main id="main" className="main-content"><div className="page">{renderPage()}</div></main>

      <MobileNav section={section} onNavigate={navigate} />
      <button type="button" className="fab" onClick={openForm} aria-label={t("a11y.fab")}><Icon name="plus" size={22} /></button>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={t("transaction.add")}>
        <TransactionForm onClose={() => setFormOpen(false)} />
      </Modal>
      <Modal open={showHelp} onClose={() => setShowHelp(false)} title={t("shortcuts.title")}>
        <ul className="shortcut-list">
          {[
            ["N", t("shortcuts.new")], ["⌘K / /", t("shortcuts.command")],
            ["← / →", t("shortcuts.prevMonth")], ["G then R/T/B/S", t("shortcuts.go")],
            ["?", t("shortcuts.help")],
          ].map(([key, label]) => <li key={key}><kbd>{key}</kbd><span>{label}</span></li>)}
        </ul>
      </Modal>
      {commandOpen && (
        <Suspense fallback={null}>
          <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
        </Suspense>
      )}
      <UpdatePrompt />
      <StorageNotice />
      {tourOpen && (
        <GuidedTour
          onDone={() => actions.updateSettings({ tourDone: true })}
        />
      )}
      {state.storageError && (
        <div className="storage-notice" role="status">{t("toast.storageError", { message: state.storageError })}</div>
      )}
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <BudgetProvider>
        <ToastProvider>
          <NavProvider>
            <PeriodProvider>
              <Shell />
            </PeriodProvider>
          </NavProvider>
        </ToastProvider>
      </BudgetProvider>
    </ErrorBoundary>
  )
}
