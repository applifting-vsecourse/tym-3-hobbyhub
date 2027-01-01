import { useId, type ReactNode } from "react"
import { Check, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumAllowance } from "@/components/hobbyhub/premium/PremiumAllowance"

type PremiumChoiceProps = {
  /** Tells the choices apart at a glance; the crown is in the header of the sheet. */
  icon: LucideIcon
  title: string
  /** What it does, what came of it, or every reason why it cannot be used. */
  text: string | string[]
  /** Used for this event already: a check takes the place of the icon. */
  isDone?: boolean
  /** The uses of the paid month; `label` replaces the sentence said by default. */
  allowance?: { remaining: number; limit: number; renewsAt: Date; label?: string }
  /** The way on. Left out where there is nothing to choose any more. */
  action?: ReactNode
}

/**
 * Možnost premium — one of the features a premium sheet lets the person choose
 * from: its own icon, what it does, how many uses the paid month has left and a
 * button. Choices under one another are parted by a hairline, never by cards.
 */
export function PremiumChoice({
  icon,
  title,
  text,
  isDone = false,
  allowance,
  action,
}: PremiumChoiceProps) {
  const { t, i18n } = useTranslation()
  const headingId = useId()
  const Icon = isDone ? Check : icon

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 border-t border-border pt-6 first:border-t-0 first:pt-0"
    >
      <div className="flex items-start gap-3">
        <Icon
          aria-hidden
          className="size-6 shrink-0 text-premium"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h3
            id={headingId}
            className="typo-title text-foreground"
          >
            {title}
          </h3>
          {[text].flat().map((paragraph) => (
            <p
              key={paragraph}
              className="typo-body text-muted-foreground"
            >
              {paragraph}
            </p>
          ))}
        </div>
      </div>
      {allowance ? (
        <PremiumAllowance
          remaining={allowance.remaining}
          limit={allowance.limit}
          label={
            allowance.label ??
            t(
              allowance.remaining > 0
                ? "hobbyhub.premiumChoice.remaining"
                : "hobbyhub.premiumChoice.spent",
              {
                count: allowance.remaining,
                limit: allowance.limit,
                date: shortDate(allowance.renewsAt, i18n.resolvedLanguage),
              },
            )
          }
        />
      ) : null}
      {action}
    </section>
  )
}

/** "20. 1.": the paid month ends within a month, so the year would say nothing. */
const shortDate = (date: Date, language: string | undefined) =>
  new Intl.DateTimeFormat(language, { day: "numeric", month: "numeric" }).format(date)
