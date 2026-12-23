/** Landing page: a working budget calculator, then what the app does. */
import { useEffect, useState } from "react"
import { setLocale, t } from "../lib/i18n.js"
import { DEFAULT_THEME } from "../lib/theme.js"
import { readLandingPrefs, writeLandingPrefs, detectLocale } from "../lib/prefs.js"
import { savePlan } from "../lib/plan.js"
import { useAppliedTheme } from "../hooks/useTheme.js"
import CurrencySwitch from "../components/CurrencySwitch.jsx"
import { Icon } from "../ui/Icon.jsx"
import { BOOKS, activeBook, setBook } from "../lib/book.js"
import { Letters, Marquee, Scramble } from "../components/Motion.jsx"
import PlanCalculator from "../components/PlanCalculator.jsx"
import { BrandMark } from "../components/BrandMark.jsx"
import { AUTHOR } from "../config/author.js"

const FEATURES = [["quick", "plus"], ["budgets", "wallet"], ["goals", "target"], ["private", "check"]]
const COPY = {
  fr: { cta: "Calculer mon budget", h: "Trois devises, trois budgets bien séparés", p: "Ariary, dollar ou euro : chaque devise a ses comptes, ses dépenses et ses objectifs.", MGA: "Ariary malgache", USD: "Dollar américain", EUR: "Euro" },
  en: { cta: "Plan my budget", h: "Three currencies, three separate budgets", p: "Ariary, dollar or euro: each currency has its own accounts, spending and goals.", MGA: "Malagasy ariary", USD: "US dollar", EUR: "Euro" },
}

export default function Landing({ onEnterApp, onPrefetch }) {
  const [locale, setLocaleState] = useState(() => readLandingPrefs()?.locale || detectLocale())
  const [theme, setTheme] = useState(() => readLandingPrefs()?.theme || DEFAULT_THEME)
  useAppliedTheme(theme)
  const [currency, setCurrency] = useState(activeBook)
  const copy = COPY[locale] || COPY.fr
  useEffect(() => {
    setLocale(locale)
    document.documentElement.lang = locale
  }, [locale])

  const tr = (key, vars) => t(key, vars || {}, locale)
  const enter = () => {
    writeLandingPrefs({ locale, theme })
    onEnterApp()
  }
  const create = (input) => {
    savePlan(input)
    if (currency === activeBook()) return enter()
    setBook(currency)
    writeLandingPrefs({ locale, theme })
    window.location.hash = "#/overview"
    window.location.reload()
  }
  const nextLocale = locale === "fr" ? "en" : "fr"
  const nextTheme = theme === "dark" ? "light" : "dark"
  const links = [["GitHub", AUTHOR.github], ["Portfolio", AUTHOR.portfolio], ["LinkedIn", AUTHOR.linkedin]]
    .filter(([, url]) => url)

  return (
    <div className="lp" onPointerEnter={onPrefetch} onFocusCapture={onPrefetch}>
      <a className="skip-link" href="#landing-main">{tr("common.skipToContent")}</a>
      <header className="lp__header">
        <span className="lp__brand"><BrandMark /> Marge</span>
        <nav className="lp__nav">
          <button type="button" className="lp__toggle" onClick={() => {
            setLocaleState(nextLocale)
            writeLandingPrefs({ locale: nextLocale })
          }}>{nextLocale.toUpperCase()}</button>
          <button type="button" className="lp__toggle" onClick={() => {
            setTheme(nextTheme)
            writeLandingPrefs({ theme: nextTheme })
          }}>{tr(nextTheme === "dark" ? "lp.dark" : "lp.light")}</button>
          <button type="button" className="button button--ink" onClick={enter}>{tr("lp.open")}</button>
        </nav>
      </header>
      <main id="landing-main">
        <section className="lp__hero" aria-labelledby="landing-title">
          <div className="lp__intro">
            <h1 id="landing-title" className="lp__title"><Letters key={locale} text={`${tr("lp.title1")} ${tr("lp.title2")}`} /></h1>
            <p className="lp__lead">{tr("lp.lead")}</p>
            <a className="button button--primary button--lg" href="#plan" onClick={(event) => {
              event.preventDefault()
              document.getElementById("plan")?.scrollIntoView({ behavior: "smooth" })
            }}><Scramble key={locale} text={copy.cta} /> <Icon name="arrowRight" /></a>
            <ul className="lp__proofs">
              {["lp.proof1", "lp.proof2", "lp.proof3"].map((key) => <li key={key}><Icon name="check" size={16} />{tr(key)}</li>)}
            </ul>
          </div>
          <div className="lp__stage" id="plan">
            <CurrencySwitch value={currency} onChange={setCurrency} />
            <PlanCalculator key={currency} locale={locale} currency={currency} onSubmit={create} />
          </div>
        </section>
        <Marquee items={["Ariary", "Dollar", "Euro", ...["quick", "budgets", "goals", "private"].map((key) => tr(`lp.${key}.title`))]} />
        <section className="lp__money">
          <h2><Scramble key={locale} text={copy.h} /></h2>
          <p>{copy.p}</p>
          <ul>
            {BOOKS.map(([code, sign]) => <li key={code}><b>{sign}</b><span>{copy[code]}</span></li>)}
          </ul>
        </section>
        <section className="lp__features" aria-label={tr("lp.features")}>
          {FEATURES.map(([key, icon]) => (
            <article key={key} className={`lp__feature lp__feature--${key}`}>
              <span className="lp__icon"><Icon name={icon} size={22} /></span>
              <h2><Scramble key={locale} text={tr(`lp.${key}.title`)} /></h2>
              <Icon name="arrowUp" size={24} className="lp__go" />
              <p>{tr(`lp.${key}.body`)}</p>
              {key === "quick" && <p className="lp__command">{tr("lp.quick.example")}</p>}
            </article>
          ))}
        </section>
      </main>
      <footer className="lp__footer">
        <span>{tr("lp.by", { name: AUTHOR.name })}</span>
        <span className="lp__links">
          {links.map(([label, url]) => <a key={label} href={url} target="_blank" rel="noreferrer noopener">{label}</a>)}
        </span>
      </footer>
    </div>
  )
}
