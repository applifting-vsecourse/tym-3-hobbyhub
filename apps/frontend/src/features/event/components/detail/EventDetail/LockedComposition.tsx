import type { ReactNode } from "react"
import { Lock } from "lucide-react"
import { useTranslation } from "react-i18next"

// Made up, the same for every event: the server sends no numbers without
// premium, so nothing real hides behind the blur.
const SAMPLE = [
  { key: "gender", figure: "5 : 4" },
  { key: "age", figure: "33" },
] as const

type LockedCompositionProps = {
  /** People with a seat; how many go is no secret. */
  readonly takenCount: number
  /** The way to the composition, brought by the page. */
  readonly unlockAction?: ReactNode
}

/**
 * In place of the composition for whoever has no premium: how many people go,
 * and what premium would add about them, blurred. A screen reader hears that a
 * row is locked instead of its made-up number.
 */
export function LockedComposition({ takenCount, unlockAction }: LockedCompositionProps) {
  const { t } = useTranslation()

  return (
    <section
      aria-labelledby="locked-composition-heading"
      // `relative` keeps the words for screen readers inside the section.
      className="relative flex flex-col items-start gap-4 border-t border-border pt-4"
    >
      <div className="flex flex-col gap-1">
        <h2
          id="locked-composition-heading"
          className="typo-h3 text-foreground"
        >
          {t("events.detail.stats.locked.title")}
        </h2>
        <p className="typo-body text-muted-foreground">
          {t("events.detail.stats.locked.taken", { count: takenCount })}
        </p>
      </div>
      <ul className="flex w-full max-w-sm flex-col divide-y divide-border border-y border-border">
        {SAMPLE.map(({ key, figure }) => (
          <li
            key={key}
            className="flex items-center gap-3 py-3 typo-body text-foreground"
          >
            <Lock
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground"
            />
            {t(`events.detail.stats.locked.${key}`)}
            <span className="sr-only">{t("events.detail.stats.locked.hint")}</span>
            <span
              aria-hidden
              // Shows that a number is there, not which one: it is made up. Less
              // blur than the big figures of the statistics have: these are small
              // and `blur-sm` leaves only a smudge.
              className="ml-auto typo-label-lg blur-[5px] select-none"
            >
              {figure}
            </span>
          </li>
        ))}
      </ul>
      {unlockAction}
    </section>
  )
}
