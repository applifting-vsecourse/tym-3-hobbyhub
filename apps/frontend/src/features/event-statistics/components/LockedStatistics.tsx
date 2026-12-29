import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"

// Made up, the same for every event: the server sends no numbers without
// premium, so nothing real hides behind the blur.
const SAMPLE = [
  { key: "views", figure: "240" },
  { key: "requested", figure: "20" },
  { key: "approved", figure: "15" },
] as const

/**
 * In place of the statistics for a main organizer without premium: what they
 * would see, blurred, and the way to it. A screen reader hears what the
 * statistics say instead of the made-up numbers.
 */
export function LockedStatistics({ onUnlock }: { readonly onUnlock: () => void }) {
  const { t } = useTranslation()

  return (
    <section
      aria-labelledby="event-statistics-heading"
      className="relative flex flex-col items-start gap-4 border-t border-border pt-4"
    >
      <h2
        id="event-statistics-heading"
        className="typo-h3 text-foreground"
      >
        {t("eventStatistics.title")}
      </h2>
      <p className="sr-only">{t("eventStatistics.locked.text")}</p>
      <ul
        aria-hidden
        className="flex flex-wrap gap-x-8 gap-y-3"
      >
        {SAMPLE.map(({ key, figure }) => (
          <li
            key={key}
            className="flex flex-col"
          >
            <span className="typo-numeral text-foreground blur-sm select-none">{figure}</span>
            <span className="typo-small text-muted-foreground">
              {t(`eventStatistics.locked.${key}`)}
            </span>
          </li>
        ))}
      </ul>
      <PremiumButton
        size="sm"
        onClick={onUnlock}
      >
        {t("eventStatistics.locked.unlock")}
      </PremiumButton>
    </section>
  )
}
