/** Savings goals with contributions and pace-based completion estimates. */
import { useEffect, useState } from "react"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { money, date } from "../lib/i18n.js"
import { estimatedCompletionDate } from "../lib/goals.js"
import { Button } from "../ui/Button.jsx"
import { Modal } from "../ui/Modal.jsx"
import { Dialog } from "../ui/Dialog.jsx"
import { Input } from "../ui/Input.jsx"
import { MoneyInput } from "../ui/MoneyInput.jsx"
import { ProgressBar } from "../ui/ProgressBar.jsx"
import { Badge } from "../ui/Badge.jsx"
import { EmptyState } from "../ui/EmptyState.jsx"
import { Icon } from "../ui/Icon.jsx"

function GoalEditor({ goal, onClose }) {
  const { data, actions } = useBudgetStore()
  const t = useT()
  const [name, setName] = useState(goal?.name || "")
  const [target, setTarget] = useState(goal?.target || 0)
  const [deadline, setDeadline] = useState(goal?.deadline || "")
  const [error, setError] = useState("")
  const save = (event) => {
    event.preventDefault()
    if (!name.trim()) { setError(t("validation.nameRequired")); return }
    if (!Number.isSafeInteger(target) || target <= 0) { setError(t("validation.targetPositive")); return }
    const payload = { name: name.trim(), target, ...(deadline ? { deadline } : {}) }
    if (goal) actions.updateGoal(goal.id, payload)
    else actions.addGoal({ ...payload, color: "#4F7A6A" })
    onClose()
  }
  return (
    <form className="tx-form" onSubmit={save}>
      <Input label={t("goal.name")} value={name} error={error} onChange={(e) => setName(e.target.value)} />
      <MoneyInput label={t("goal.target")} value={target} onChange={setTarget} currency={data.settings.currency} />
      <Input label={t("goal.deadline")} type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
      <div className="form-actions">
        <Button variant="ghost" type="button" onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="primary" type="submit">{t("common.save")}</Button>
      </div>
    </form>
  )
}

function Contribution({ goal, direction, onClose }) {
  const { data, actions } = useBudgetStore()
  const t = useT()
  const [amount, setAmount] = useState(0)
  return (
    <form className="tx-form" onSubmit={(e) => { e.preventDefault(); if (amount > 0) { actions.contributeGoal(goal.id, amount, direction); onClose() } }}>
      <MoneyInput label={direction === "withdraw" ? t("goal.withdraw") : t("goal.contribute")} value={amount} onChange={setAmount} currency={data.settings.currency} />
      <div className="form-actions">
        <Button variant="ghost" type="button" onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="primary" type="submit">{t("common.save")}</Button>
      </div>
    </form>
  )
}

export default function Goals() {
  const { data, actions } = useBudgetStore()
  const t = useT()
  const currency = data.settings.currency
  const [editing, setEditing] = useState(null)
  const [creating, setCreating] = useState(false)
  const [contributing, setContributing] = useState(null)
  const [deleting, setDeleting] = useState(null)

  useEffect(() => {
    const onOpen = () => setCreating(true)
    window.addEventListener("marge:open-goal", onOpen)
    return () => window.removeEventListener("marge:open-goal", onOpen)
  }, [])

  return (
    <section className="page-stack">
      <div className="quiet-page__head quiet-page__head--row">
        <h1 className="page-title">{t("goal.title")}</h1>
        <Button variant="primary" size="sm" onClick={() => setCreating(true)}><Icon name="plus" size={14} /> {t("goal.add")}</Button>
      </div>
      {data.goals.length === 0 ? (
        <EmptyState title={t("goal.empty")} hint={t("goal.emptyHint")} actionLabel={t("goal.add")} onAction={() => setCreating(true)} />
      ) : (
        <div className="goal-grid">
          {data.goals.map((goal) => {
            const percent = Math.min(100, Math.round((goal.saved / goal.target) * 100))
            const completion = estimatedCompletionDate(goal)
            const complete = goal.saved >= goal.target
            return (
              <article key={goal.id} className={`goal-card ${complete ? "goal-card--complete" : ""}`}>
                <div className="goal-card__head">
                  <h3>{goal.name}</h3>
                  <div className="goal-card__badges">
                    {complete && <Badge tone="income">{t("goal.completed")}</Badge>}
                    <button type="button" className="icon-button" onClick={() => setEditing(goal)} aria-label={t("common.edit")}><Icon name="pencil" size={14} /></button>
                    <button type="button" className="icon-button" onClick={() => setDeleting(goal)} aria-label={t("common.delete")}><Icon name="trash" size={14} /></button>
                  </div>
                </div>
                <div className="goal-card__ring" role="img" aria-label={`${percent} %`}>
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    <circle className="goal-card__ring-bg" cx="50" cy="50" r="42" />
                    <circle className="goal-card__ring-fill" cx="50" cy="50" r="42" strokeDasharray={`${(percent / 100) * 264} 264`} />
                  </svg>
                  <span>{percent} %</span>
                </div>
                <ProgressBar value={goal.saved} max={goal.target} state={complete ? "under" : "neutral"} label={goal.name} />
                <div className="goal-card__figures">
                  <span>{money(goal.saved, currency)}</span>
                  <span>{money(goal.target, currency)}</span>
                </div>
                <p className="goal-card__pace">
                  {completion ? t("goal.estimated", { date: date(completion) }) : t("goal.noPace")}
                </p>
                <div className="goal-card__actions">
                  <Button size="sm" onClick={() => setContributing({ goal, direction: "contribute" })}>{t("goal.contribute")}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setContributing({ goal, direction: "withdraw" })}>{t("goal.withdraw")}</Button>
                </div>
              </article>
            )
          })}
        </div>
      )}
      <Modal open={creating} onClose={() => setCreating(false)} title={t("goal.add")}>
        {creating && <GoalEditor onClose={() => setCreating(false)} />}
      </Modal>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={t("goal.edit")}>
        {editing && <GoalEditor goal={editing} onClose={() => setEditing(null)} />}
      </Modal>
      <Modal open={Boolean(contributing)} onClose={() => setContributing(null)} title={contributing ? t(`goal.${contributing.direction}`) : ""}>
        {contributing && <Contribution goal={contributing.goal} direction={contributing.direction} onClose={() => setContributing(null)} />}
      </Modal>
      <Dialog open={Boolean(deleting)} title={t("common.delete")} message={deleting?.name || ""} danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => { actions.deleteGoal(deleting.id); setDeleting(null) }} />
    </section>
  )
}
