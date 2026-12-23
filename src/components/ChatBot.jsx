import { useEffect, useRef, useState } from "react"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { askAI, summarize } from "../lib/ai.js"
import { answer } from "../lib/bot.js"
import { t } from "../lib/i18n.js"
import { todayLocal } from "../lib/dates.js"
import { Icon } from "../ui/Icon.jsx"

export default function ChatBot() {
  const { data, actions } = useBudgetStore()
  const fr = data.settings.locale === "fr"
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [log, setLog] = useState([])
  const end = useRef(null)
  const [ai, setAi] = useState(() => localStorage.getItem("marge-ai") === "on")
  const [busy, setBusy] = useState(false)
  const toggleAi = () => {
    localStorage.setItem("marge-ai", ai ? "off" : "on")
    setAi(!ai)
  }
  const field = useRef(null)
  useEffect(() => { if (open) field.current?.focus() }, [open])
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "nearest" })
  }, [log, open])

  const send = async (value) => {
    const q = value.trim()
    if (!q || busy) return
    const categories = data.categories.filter((c) => !c.archived).map((c) => ({ id: c.id, name: (c.nameKey ? t(c.nameKey, {}, data.settings.locale) : c.name) || "", type: c.type }))
    const reply = answer(q, { data, categories, today: todayLocal() })
    // Only the latest proposal stays confirmable.
    const history = [...log.map((m) => ({ ...m, draft: null })), { me: true, text: q }]
    setText("")
    // Entries are always parsed locally and confirmed by the person.
    if (!ai || reply.draft) return setLog([...history, reply])
    setLog(history)
    setBusy(true)
    let result
    try {
      result = { text: await askAI(history, summarize(data, categories, todayLocal())) }
    } catch (error) {
      const reasons = {
        "no-key": ["clé Gemini absente", "Gemini key missing"],
        "gemini-400": ["requête ou clé refusée", "request or key rejected"],
        "gemini-401": ["clé non valide", "invalid key"],
        "gemini-403": ["accès refusé pour cette clé", "access denied for this key"],
        "gemini-404": ["modèle indisponible", "model unavailable"],
        "gemini-429": ["quota atteint", "quota exceeded"],
        network: ["connexion à Google impossible", "cannot reach Google"],
      }
      const why = (reasons[error.message] || [`IA indisponible ${error.message}`, `AI unavailable ${error.message}`])[fr ? 0 : 1]
      result = { text: `(${why}) ${reply.text}` }
    }
    setLog((old) => [...old, result])
    setBusy(false)
  }
  const save = (index) => {
    actions.addTransaction(log[index].draft)
    setLog((old) => old.map((m, i) => (i === index ? { text: fr ? "Enregistré." : "Saved." } : m)))
  }
  const hints = fr ? ["Combien me reste-t-il ?", "Combien ai-je dépensé ?"] : ["How much is left?", "How much did I spend?"]
  const title = fr ? "Assistant budget" : "Budget assistant"

  return (
    <div className="bot">
      {open && (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <section className="bot__panel" role="dialog" aria-label={title} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") setOpen(false) }}>
          <h2>{title}</h2>
          <label className="bot__ai">
            <input type="checkbox" checked={ai} onChange={toggleAi} />
            {fr ? "IA Gemini : envoie vos messages et totaux à Google" : "Gemini AI: sends your messages and totals to Google"}
          </label>
          <div className="bot__log" aria-live="polite">
            {!log.length && hints.map((h) => <button key={h} type="button" className="bot__hint" onClick={() => send(h)}>{h}</button>)}
            {log.map((m, i) => (
              <div key={i} className={m.me ? "bot__msg bot__msg--me" : "bot__msg"}>
                {m.text}
                {m.draft && <button type="button" className="button button--primary" onClick={() => save(i)}><Icon name="check" size={14} />{fr ? "Enregistrer" : "Save"}</button>}
              </div>
            ))}
            {busy && <div className="bot__msg">...</div>}
            <span ref={end} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(text) }}>
            <input ref={field} value={text} onChange={(e) => setText(e.target.value)} aria-label="Message" placeholder={fr ? "Posez une question" : "Ask a question"} />
            <button type="submit" className="button button--primary" aria-label={fr ? "Envoyer" : "Send"}><Icon name="arrowRight" size={16} /></button>
          </form>
        </section>
      )}
      <button type="button" className="bot__toggle" aria-expanded={open} aria-label={title} onClick={() => setOpen(!open)}>
        <Icon name={open ? "x" : "sparkles"} size={24} />
      </button>
    </div>
  )
}
