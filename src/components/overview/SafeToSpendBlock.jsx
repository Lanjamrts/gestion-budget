/** Hero "Safe to spend today" numeral with formula popover. */
import { useState } from "react"
import { Icon } from "../../ui/Icon.jsx"
import { money, t } from "../../lib/i18n.js"
import HeroNumeral from "../HeroNumeral.jsx"

/**
 * @param {{safe: object, currency: string, locale: "fr"|"en"}} props
 */
export default function SafeToSpendBlock({ safe, currency, locale }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="safe-block">
      <div className="safe-block__label">
        <span className="micro-label">{t("safe.label", {}, locale)}</span>
        <button
          type="button"
          className="safe-block__info"
          aria-label={t("safe.infoTitle", {}, locale)}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <Icon name="info" size={15} />
        </button>
        {open && (
          <div className="safe-block__popover" role="dialog" aria-label={t("safe.infoTitle", {}, locale)}>
            <strong>{t("safe.infoTitle", {}, locale)}</strong>
            <p>{t("safe.infoBody", {}, locale)}</p>
            <button type="button" className="text-action" onClick={() => setOpen(false)}>{t("common.close", {}, locale)}</button>
          </div>
        )}
      </div>
      <HeroNumeral minor={safe.daily} currency={currency} locale={locale} countUp label={t("safe.label", {}, locale)} />
      <p className="safe-block__sub">
        {t("safe.subline", {
          left: money(safe.left, currency, locale),
          days: safe.remainingDays,
          count: safe.remainingDays,
        }, locale)}
      </p>
    </div>
  )
}
