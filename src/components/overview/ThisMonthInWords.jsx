/** "This month in words": deterministic sentences with highlighted figures. */
import { t } from "../../lib/i18n.js"

export default function ThisMonthInWords({ sentences }) {
  if (!sentences.length) return null
  return (
    <section className="in-words" aria-label={t("card.words")}>
      <h2 className="panel-title">{t("card.words")}</h2>
      <div className="in-words__text">
        {sentences.map((sentence, index) => (
          <p key={index}>
            {sentence.segments.map((segment, position) => segment.emphasis
              ? <strong key={position}>{segment.text}</strong>
              : <span key={position}>{segment.text}</span>
            )}
          </p>
        ))}
      </div>
    </section>
  )
}
