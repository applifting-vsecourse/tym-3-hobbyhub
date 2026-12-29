import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumLimitRow } from "@/components/hobbyhub/premium/PremiumLimitRow"

import { limitEventTime, type LimitEvent } from "@/features/premium/lib/limitEvent"

/** Someone whose premium ended may have many; the window has to fit a phone. */
const SHOWN_MAX = 3

type LimitEventsProps = {
  icon: LucideIcon
  /** What makes up the limit, soonest first. */
  events: LimitEvent[]
  /** The row of the event that is being added, under them. */
  children?: ReactNode
}

/** The person's own events in the window of a limit, so they see what fills it. */
export function LimitEvents({ icon, events, children }: LimitEventsProps) {
  const { t, i18n } = useTranslation()
  const moreCount = events.length - SHOWN_MAX

  return (
    <ul className="flex flex-col gap-2">
      {events.slice(0, SHOWN_MAX).map(({ id, title, startAt }) => (
        <PremiumLimitRow
          key={id}
          icon={icon}
          title={title}
          detail={limitEventTime(t, startAt, i18n.language)}
        />
      ))}
      {moreCount > 0 ? (
        <li className="px-4 typo-small text-muted-foreground">
          {t("premium.limits.more", { count: moreCount })}
        </li>
      ) : null}
      {children}
    </ul>
  )
}
