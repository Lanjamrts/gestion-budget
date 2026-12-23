/** In-house command palette: fuzzy navigation, entity search and natural-language quick add. */
import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Icon } from "../ui/Icon.jsx"
import { Button } from "../ui/Button.jsx"
import { Input } from "../ui/Input.jsx"
import { Select } from "../ui/Select.jsx"
import { MoneyInput } from "../ui/MoneyInput.jsx"
import { useToast } from "../ui/Toast.jsx"
import { NAV } from "../lib/navigation.js"
import { parseQuickAdd, learnCategoryMap } from "../lib/quickAdd.js"
import { fuzzyScore } from "../lib/fuzzy.js"
import { todayLocal } from "../lib/dates.js"
import { serializeState } from "../lib/schema.js"
import { exportTransactionsCSV } from "../lib/portability.js"
import { downloadFile } from "../lib/download.js"
import { money, date as formatDate } from "../lib/i18n.js"
import { useNav } from "../store/navStore.jsx"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { useT } from "../store/I18nContext.jsx"

const ENTITY_LIMIT = 9

export default function CommandPalette({ open, onClose }) {
  const t = useT()
  const { navigate } = useNav()
  const { actions, data } = useBudgetStore()
  const { notify } = useToast()
  const locale = data.settings.locale
  const currency = data.settings.currency
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const [edit, setEdit] = useState(null)
  const inputRef = useRef(null)
  const panelRef = useRef(null)

  const categoryLabel = (category) => (category?.nameKey ? t(category.nameKey) : category?.name) || t("common.uncategorized")
  const accountLabel = (account) => (account?.nameKey ? t(account.nameKey) : account?.name) || ""

  const quickContext = useMemo(() => ({
    currency: data.settings.currency,
    categories: data.categories
      .filter((category) => !category.archived)
      .map((category) => ({ id: category.id, name: categoryLabel(category), type: category.type })),
    accounts: data.accounts
      .filter((account) => !account.archived)
      .map((account) => ({ id: account.id, name: accountLabel(account) })),
    learned: learnCategoryMap(data.transactions),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [data.categories, data.accounts, data.transactions, t])

  const parsed = useMemo(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) return null
    return parseQuickAdd(trimmed, { ...quickContext, today: todayLocal() })
  }, [query, quickContext])

  const commands = useMemo(() => [
    ...NAV.map((item) => ({
      id: `nav:${item.key}`,
      label: t(item.label),
      hint: t("command.navigate"),
      icon: item.icon,
      run: () => navigate(item.key),
    })),
    {
      id: "action:add",
      label: t("transaction.add"),
      hint: t("command.action"),
      icon: "plus",
      run: () => window.dispatchEvent(new CustomEvent("marge:open-form")),
    },
    {
      id: "action:theme",
      label: t("command.toggleTheme"),
      hint: t("command.action"),
      icon: "moon",
      run: () => actions.updateSettings({ theme: data.settings.theme === "dark" ? "light" : "dark" }),
    },
    {
      id: "action:language",
      label: t("command.toggleLanguage"),
      hint: t("command.action"),
      icon: "languages",
      run: () => actions.updateSettings({ locale: data.settings.locale === "fr" ? "en" : "fr" }),
    },
    {
      id: "action:goal",
      label: t("command.newGoal"),
      hint: t("command.action"),
      icon: "target",
      run: () => {
        navigate("goals")
        setTimeout(() => window.dispatchEvent(new CustomEvent("marge:open-goal")), 60)
      },
    },
    {
      id: "action:export-json",
      label: t("command.exportJson"),
      hint: t("command.action"),
      icon: "download",
      run: () => downloadFile(`marge-backup-${todayLocal()}.json`, serializeState(data), "application/json"),
    },
    {
      id: "action:export-csv",
      label: t("command.exportCsv"),
      hint: t("command.action"),
      icon: "fileDown",
      run: () => downloadFile(
        `budget-${todayLocal()}.csv`,
        exportTransactionsCSV(data.transactions, data.categories, data.settings.csvSeparator, currency),
        "text/csv;charset=utf-8"
      ),
    },
  ], [t, navigate, actions, data, currency])

  const entities = useMemo(() => {
    const categoryItems = data.categories.filter((category) => !category.archived).map((category) => ({
      id: `cat:${category.id}`,
      label: categoryLabel(category),
      hint: t("command.category"),
      icon: category.icon || "package",
      run: () => navigate("categories"),
    }))
    const accountItems = data.accounts.filter((account) => !account.archived).map((account) => ({
      id: `acc:${account.id}`,
      label: accountLabel(account),
      hint: t("command.account"),
      icon: "wallet",
      run: () => navigate("accounts"),
    }))
    const goalItems = data.goals.filter((goal) => !goal.archived).map((goal) => ({
      id: `goal:${goal.id}`,
      label: goal.name,
      hint: t("command.goal"),
      icon: "target",
      run: () => navigate("goals"),
    }))
    const transactionItems = [...data.transactions]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 200)
      .map((tx) => {
        const category = data.categories.find((item) => item.id === tx.categoryId)
        const label = tx.note || categoryLabel(category) || t("transaction.untitled")
        return {
          id: `tx:${tx.id}`,
          label,
          hint: `${money(tx.amount, currency, locale)} · ${formatDate(tx.date, undefined, locale)}`,
          icon: category?.icon || "creditCard",
          run: () => {
            navigate("transactions")
            window.dispatchEvent(new CustomEvent("marge:search-transactions", { detail: { query: tx.note || categoryLabel(category) || "" } }))
          },
        }
      })
    return [...categoryItems, ...accountItems, ...goalItems, ...transactionItems]
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.categories, data.accounts, data.goals, data.transactions, currency, locale, t, navigate])

  const commitQuick = (draft) => {
    if (!Number.isSafeInteger(draft.amount) || draft.amount <= 0) return
    const id = actions.addTransaction({
      type: draft.type,
      amount: draft.amount,
      categoryId: draft.categoryId,
      accountId: draft.accountId,
      date: draft.date,
      note: draft.note,
    })
    notify(t("quickAdd.added"), {
      actionLabel: t("common.undo"),
      onAction: () => actions.deleteTransaction(id),
    })
    onClose()
  }

  const quickItem = useMemo(() => {
    if (!parsed) return null
    const category = quickContext.categories.find((item) => item.id === parsed.categoryId)
    const account = quickContext.accounts.find((item) => item.id === parsed.accountId)
    const when = formatDate(parsed.date, { day: "numeric", month: "short" }, locale)
    return {
      id: "quick:add",
      quick: true,
      parsed,
      label: `${t("quickAdd.add")} · ${money(parsed.amount, currency, locale)}${parsed.note ? ` · ${parsed.note}` : ""}`,
      hint: [category?.name, when, account?.name].filter(Boolean).join(" · "),
      icon: "plus",
      run: () => commitQuick(parsed),
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsed, quickContext, currency, locale, t, onClose])

  const matches = useMemo(() => {
    const q = query.trim()
    if (!q) return commands
    const scored = [...commands, ...entities]
      .map((item) => ({ item, score: fuzzyScore(q, `${item.label} ${item.hint}`) }))
      .filter((entry) => entry.score >= 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, ENTITY_LIMIT)
      .map((entry) => entry.item)
    return quickItem ? [quickItem, ...scored] : scored
  }, [query, commands, entities, quickItem])

  const startEdit = (draft) => {
    setEdit({
      type: draft.type,
      amount: draft.amount,
      categoryId: draft.categoryId,
      accountId: draft.accountId,
      date: draft.date,
      note: draft.note,
    })
    setActive(0)
  }

  const editCategories = useMemo(
    () => quickContext.categories.filter((category) => category.type === (edit?.type || "expense")),
    [quickContext.categories, edit?.type]
  )

  useEffect(() => {
    if (!open) return undefined
    const previous = document.activeElement
    inputRef.current?.focus()
    return () => { previous?.focus?.() }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault()
        if (edit) {
          setEdit(null)
          inputRef.current?.focus()
        } else {
          onClose()
        }
        return
      }
      if (edit) return
      if (event.key === "ArrowDown") {
        event.preventDefault()
        setActive((i) => Math.min(matches.length - 1, i + 1))
      }
      if (event.key === "ArrowUp") {
        event.preventDefault()
        setActive((i) => Math.max(0, i - 1))
      }
      if (event.key === "Enter" && matches[active]) {
        event.preventDefault()
        matches[active].run()
        onClose()
      }
      if (event.key === "Tab" && !event.shiftKey && matches[active]?.quick) {
        event.preventDefault()
        startEdit(matches[active].parsed)
        return
      }
      if (event.key === "Tab" && panelRef.current) {
        const items = [...panelRef.current.querySelectorAll("input, button")]
        if (!items.length) return
        if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus() }
        else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus() }
      }
    }
    document.addEventListener("keydown", onKey, true)
    return () => document.removeEventListener("keydown", onKey, true)
  }, [open, onClose, matches, active, edit])

  if (!open) return null
  return createPortal(
    <div role="presentation" className="command-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="command-panel" ref={panelRef} role="dialog" aria-modal="true" aria-label={t("shell.search")}>
        <div className="command-input">
          <Icon name="search" size={18} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActive(0); if (edit) setEdit(null) }}
            placeholder={t("command.placeholder")}
            aria-label={t("shell.search")}
          />
          <kbd>Esc</kbd>
        </div>
        {edit ? (
          <form className="command-edit" onSubmit={(event) => { event.preventDefault(); commitQuick(edit) }}>
            <div className="segmented segmented--wide" role="group" aria-label={t("common.type")}>
              {["expense", "income"].map((type) => (
                <button
                  type="button"
                  key={type}
                  className={`segmented__item ${edit.type === type ? "is-active" : ""}`}
                  aria-pressed={edit.type === type}
                  onClick={() => {
                    const nextCategories = quickContext.categories.filter((category) => category.type === type)
                    const keep = nextCategories.some((category) => category.id === edit.categoryId)
                    setEdit({ ...edit, type, categoryId: keep ? edit.categoryId : nextCategories[0]?.id || "" })
                  }}
                >
                  {t(`transaction.${type}`)}
                </button>
              ))}
            </div>
            <div className="command-edit__grid">
              <MoneyInput
                label={t("common.amount")}
                value={Number.isSafeInteger(edit.amount) ? edit.amount : 0}
                onChange={(amount) => setEdit({ ...edit, amount })}
                currency={currency}
                error={!Number.isSafeInteger(edit.amount) || edit.amount <= 0 ? t("validation.amountPositive") : undefined}
              />
              <Input label={t("common.date")} type="date" value={edit.date} onChange={(event) => setEdit({ ...edit, date: event.target.value })} />
              <Select
                label={t("common.category")}
                value={edit.categoryId}
                onChange={(event) => setEdit({ ...edit, categoryId: event.target.value })}
                options={editCategories.map((category) => ({ value: category.id, label: category.name }))}
              />
              <Select
                label={t("common.account")}
                value={edit.accountId}
                onChange={(event) => setEdit({ ...edit, accountId: event.target.value })}
                options={quickContext.accounts.map((account) => ({ value: account.id, label: account.name }))}
              />
              <div className="command-edit__note">
                <Input
                  label={t("common.note")}
                  value={edit.note}
                  placeholder={t("common.optional")}
                  onChange={(event) => setEdit({ ...edit, note: event.target.value })}
                />
              </div>
            </div>
            <div className="command-edit__actions">
              <Button variant="ghost" type="button" onClick={() => { setEdit(null); inputRef.current?.focus() }}>
                {t("common.cancel")}
              </Button>
              <Button variant="primary" type="submit">{t("quickAdd.add")}</Button>
            </div>
          </form>
        ) : (
          <ul className="command-list" role="listbox" aria-label={t("shell.search")}>
            {matches.map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  className={index === active ? "is-active" : ""}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => { item.run(); onClose() }}
                >
                  <Icon name={item.icon} size={16} />
                  <span>{item.label}</span>
                  {item.quick ? <kbd>Tab</kbd> : null}
                  <span className="muted">{item.hint}</span>
                </button>
              </li>
            ))}
            {!matches.length && <li className="command-empty">{t("command.empty")}</li>}
          </ul>
        )}
      </div>
    </div>,
    document.body
  )
}
