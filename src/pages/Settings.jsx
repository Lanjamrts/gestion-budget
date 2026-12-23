/** Settings: preferences, data management, storage usage. */
import { useEffect, useMemo, useRef, useState } from "react"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { getCurrencyOptions } from "../lib/i18n.js"
import { serializeState, parseBackup } from "../lib/schema.js"
import { exportTransactionsCSV, parseTransactionsCSV, splitDuplicates } from "../lib/portability.js"
import { createId } from "../lib/id.js"
import { todayLocal } from "../lib/dates.js"
import { downloadFile } from "../lib/download.js"
import { useNav } from "../store/navStore.jsx"
import { Button } from "../ui/Button.jsx"
import { Input } from "../ui/Input.jsx"
import { Select } from "../ui/Select.jsx"
import { Dialog } from "../ui/Dialog.jsx"
import { Badge } from "../ui/Badge.jsx"
import { ThemeControl } from "../components/ThemeControl.jsx"
import { useToast } from "../ui/Toast.jsx"

function download(filename, content, type) {
  downloadFile(filename, content, type)
}

function CurrencyPicker({ value, locale, onChange, t }) {
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const options = useMemo(() => getCurrencyOptions(locale).filter((option) =>
    `${option.code} ${option.label}`.toLowerCase().includes(query.toLowerCase())), [locale, query])
  const selected = getCurrencyOptions(locale).find((option) => option.code === value)
  return (
    <div className="combobox">
      <Input label={t("settings.currency")} value={open ? query : `${value} — ${selected?.label || value}`}
        placeholder={t("settings.searchCurrency")}
        onFocus={() => { setOpen(true); setQuery("") }}
        onChange={(e) => setQuery(e.target.value)}
        onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {open && (
        <ul className="combobox__list" role="listbox">
          {options.slice(0, 60).map((option) => (
            <li key={option.code}>
              <button type="button" role="option" aria-selected={option.code === value}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onChange(option.code); setOpen(false) }}>
                <strong>{option.code}</strong> {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ImportPanel({ data, actions, t }) {
  const [csv, setCsv] = useState(null)
  const [csvText, setCsvText] = useState("")
  const [mapping, setMapping] = useState({})
  const [backup, setBackup] = useState(null)
  const [error, setError] = useState("")
  const fileRef = useRef(null)
  const { notify } = useToast()
  useEffect(() => {
    const openImport = () => fileRef.current?.click()
    window.addEventListener("marge:open-import", openImport)
    return () => window.removeEventListener("marge:open-import", openImport)
  }, [])

  const parseCsvText = (text, nextMapping) => {
    const result = parseTransactionsCSV(text, {
      categories: data.categories, accounts: data.accounts,
      separator: data.settings.csvSeparator, currency: data.settings.currency,
      mapping: nextMapping,
    })
    if (result.errors.length && !result.drafts.length) { setError(t("import.invalid")); return }
    setError("")
    const split = splitDuplicates(result.drafts, data.transactions)
    setCsv({ ...result, ...split })
  }

  const readFile = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setError("")
    const text = await file.text()
    if (file.name.toLowerCase().endsWith(".json")) {
      const result = parseBackup(text)
      if (!result.state) { setError(t("import.invalid")); return }
      setBackup(result.state)
      setCsv(null)
      setCsvText("")
    } else {
      setCsvText(text)
      setMapping({})
      parseCsvText(text, {})
      setBackup(null)
    }
    event.target.value = ""
  }

  const fields = ["date", "type", "category", "account", "note", "amount"]

  const updateMapping = (header, value) => {
    const next = { ...mapping, [header]: value }
    setMapping(next)
    parseCsvText(csvText, next)
  }

  const applyCsv = () => {
    if (!csv) return
    const timestamp = new Date().toISOString()
    const drafts = csv.fresh.map((draft) => ({ ...draft, id: createId("tx"), transferDirection: undefined, createdAt: timestamp, updatedAt: timestamp }))
    actions.importState({ ...data, transactions: drafts, categories: data.categories, accounts: data.accounts, goals: [], recurring: [] }, "merge")
    notify(t("import.imported", { count: drafts.length }), { actionLabel: t("common.undo"), onAction: actions.restoreSnapshot, duration: 8000 })
    setCsv(null)
  }

  return (
    <div className="import-panel">
      <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json" onChange={readFile} className="sr-only" aria-label={t("import.chooseFile")} />
      <Button variant="ghost" onClick={() => fileRef.current?.click()}>{t("import.chooseFile")}</Button>
      {error && <p className="field__error" role="alert">{error}</p>}
      {csv && (
        <div className="import-preview">
          <p>{t("import.rowsFound", { count: csv.drafts.length })}</p>
          <p>{t("import.duplicates", { count: csv.duplicates.length })}</p>
          <p className="panel__hint">{t("import.mapping")}</p>
          <div className="import-mapping">
            {csv.headers.map((header) => (
              <label key={header} className="field">
                <span className="field__label">{header}</span>
                <select className="field__input field__input--compact" value={mapping[header] || ""}
                  onChange={(event) => updateMapping(header, event.target.value)}>
                  <option value="">{t("import.mapping")}</option>
                  {fields.map((field) => (
                    <option key={field} value={field}>{t(`import.${field}`)}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <table className="data-table data-table--compact">
            <thead><tr><th>{t("import.date")}</th><th>{t("import.type")}</th><th>{t("import.note")}</th><th>{t("import.amount")}</th></tr></thead>
            <tbody>{csv.fresh.slice(0, 5).map((draft, index) => (
              <tr key={index}><td>{draft.date}</td><td>{draft.type}</td><td>{draft.note}</td><td className="numeric">{draft.amount}</td></tr>
            ))}</tbody>
          </table>
          <Button variant="primary" size="sm" onClick={applyCsv}>{t("common.import")}</Button>
        </div>
      )}
      {backup && (
        <div className="import-preview">
          <p>{t("import.summary")}: {t("import.imported", { count: backup.transactions.length })}</p>
          <div className="import-panel__actions">
            <Button variant="ghost" size="sm" onClick={() => {
              actions.importState(backup, "merge")
              notify(t("import.imported", { count: backup.transactions.length }), { actionLabel: t("common.undo"), onAction: actions.restoreSnapshot, duration: 8000 })
              setBackup(null)
            }}>{t("import.merge")}</Button>
            <Button variant="danger" size="sm" onClick={() => {
              actions.importState(backup, "replace")
              notify(t("import.imported", { count: backup.transactions.length }), { actionLabel: t("common.undo"), onAction: actions.restoreSnapshot, duration: 8000 })
              setBackup(null)
            }}>{t("import.replace")}</Button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function Settings() {
  const { data, actions, state } = useBudgetStore()
  const t = useT()
  const { notify } = useToast()
  const settings = data.settings
  const { navigate } = useNav()
  const [resetConfirm, setResetConfirm] = useState(false)
  const bytes = useMemo(() => new Blob([serializeState(data)]).size, [data])

  const set = (patch) => actions.updateSettings(patch)

  return (
    <section className="page-stack settings-page">
      <h1 className="page-title">{t("settings.title")}</h1>
      <div className="settings-grid">
        <section className="panel">
          <h2 className="panel__title">{t("settings.preferences")}</h2>
          <Select label={t("settings.language")} value={settings.locale}
            onChange={(e) => set({ locale: e.target.value })}
            options={[{ value: "fr", label: "Français" }, { value: "en", label: "English" }]} />
          <CurrencyPicker value={settings.currency} locale={settings.locale} onChange={(currency) => set({ currency })} t={t} />
          <p className="panel__hint">{t("settings.currencyWarning")}</p>
          <Select label={t("settings.firstDayOfWeek")} value={String(settings.firstDayOfWeek)}
            onChange={(e) => set({ firstDayOfWeek: Number(e.target.value) })}
            options={[{ value: "0", label: t("settings.sunday") }, { value: "1", label: t("settings.monday") }]} />
          <Select label={t("settings.csvSeparator")} value={settings.csvSeparator}
            onChange={(e) => set({ csvSeparator: e.target.value })}
            options={[{ value: ";", label: t("settings.semicolon") }, { value: ",", label: t("settings.comma") }]} />
          <div className="field">
            <span className="field__label">{t("settings.theme")}</span>
            <ThemeControl value={settings.theme} onChange={(theme) => set({ theme })} />
          </div>
          <div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                actions.updateSettings({ tourDone: false })
                navigate("overview")
              }}
            >
              {t("tour.replay")}
            </Button>
          </div>
        </section>
        <section className="panel">
          <h2 className="panel__title">{t("settings.data")}</h2>
          <p className="panel__hint">{t("settings.storage")}: {(bytes / 1024).toFixed(1)} kB</p>
          {state.storageError && <Badge tone="expense">{t("toast.storageError", { message: state.storageError })}</Badge>}
          {!state.storageAvailable && <Badge tone="warning">{t("toast.storageError", { message: "unavailable" })}</Badge>}
          <div className="settings-actions">
            <Button variant="ghost" onClick={() => download(`budget-${todayLocal()}.csv`, exportTransactionsCSV(data.transactions, data.categories, settings.csvSeparator, settings.currency), "text/csv;charset=utf-8")}>
              {t("settings.exportCsv")}
            </Button>
            <Button variant="ghost" onClick={() => download(`marge-backup-${todayLocal()}.json`, serializeState(data), "application/json")}>
              {t("settings.exportJson")}
            </Button>
            <Button variant="danger" onClick={() => setResetConfirm(true)}>{t("settings.clearAll")}</Button>
          </div>
          <ImportPanel data={data} actions={actions} t={t} />
        </section>
      </div>
      <Dialog open={resetConfirm} title={t("settings.clearAll")} message={t("settings.clearConfirm")} danger
        onCancel={() => setResetConfirm(false)}
        onConfirm={() => {
          download(`marge-backup-${todayLocal()}.json`, serializeState(data), "application/json")
          actions.clearAll()
          setResetConfirm(false)
          notify(t("settings.clearAll"), { actionLabel: t("common.undo"), onAction: actions.restoreSnapshot, duration: 8000 })
        }} />
    </section>
  )
}
