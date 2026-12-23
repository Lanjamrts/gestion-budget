/** Mobile bottom navigation with four primary destinations plus a More sheet. */
import { useState } from "react"
import { PRIMARY_NAV, MORE_NAV } from "../lib/navigation.js"
import { useT } from "../store/I18nContext.jsx"
import { Icon } from "../ui/Icon.jsx"
import { Modal } from "../ui/Modal.jsx"

export function MobileNav({ section, onNavigate }) {
  const t = useT()
  const [moreOpen, setMoreOpen] = useState(false)
  const inMore = MORE_NAV.some((item) => item.key === section)
  const go = (key) => {
    onNavigate(key)
    setMoreOpen(false)
  }

  return (
    <>
      <nav className="mobile-tabs" aria-label={t("nav.sections")}>
        {PRIMARY_NAV.map((item) => (
          <button
            type="button"
            key={item.key}
            className={section === item.key ? "is-active" : ""}
            onClick={() => onNavigate(item.key)}
            aria-current={section === item.key ? "page" : undefined}
          >
            <Icon name={item.icon} size={18} />
            <span>{t(item.key === "overview" ? "nav.overviewShort" : item.label)}</span>
          </button>
        ))}
        <button
          type="button"
          className={inMore ? "is-active" : ""}
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          aria-label={t("nav.more")}
        >
          <Icon name="dots" size={18} />
          <span>{t("nav.more")}</span>
        </button>
      </nav>
      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title={t("nav.more")}>
        <ul className="more-nav">
          {MORE_NAV.map((item) => (
            <li key={item.key}>
              <button
                type="button"
                className={`more-nav__item ${section === item.key ? "is-active" : ""}`}
                aria-current={section === item.key ? "page" : undefined}
                onClick={() => go(item.key)}
              >
                <Icon name={item.icon} size={18} />
                <span>{t(item.label)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  )
}

export default MobileNav
