import { CalendarCheck, Crown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumLimitRow } from "@/components/hobbyhub/premium/PremiumLimitRow"

import { LimitEvents } from "@/features/premium/components/limits/LimitEvents"
import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"
import { limitEventTime, type LimitEvent } from "@/features/premium/lib/limitEvent"

type EventLimitOfferProps = {
  isOpen: boolean
  onOpenChange: (isNextOpen: boolean) => void
  /** How many events may be on at once without premium, as the server says. */
  limit: number
  /** The ones that are: `limit` of them, or more for someone whose premium ended. */
  events: LimitEvent[]
  /** The event that was not published. */
  refused: Omit<LimitEvent, "id"> | undefined
  /** The typed event, given back after paying. */
  getDraft: () => unknown
  /** Right before leaving for the payment. */
  onLeave: () => void
}

/** What comes instead of publishing one event more than there may be without premium. */
export function EventLimitOffer({ limit, events, refused, ...sheet }: EventLimitOfferProps) {
  const { t, i18n } = useTranslation()
  const count = events.length
  const isOver = count > limit

  return (
    <PremiumOfferSheet
      {...sheet}
      feature="events"
      title={t("premium.limits.events.title", { count })}
      figure={t(isOver ? "premium.limits.events.figureOver" : "premium.limits.events.figure", {
        count,
      })}
      isFigureInTitle
      text={
        isOver ? t("premium.limits.events.textOver", { limit }) : t("premium.limits.events.text")
      }
      dismiss={{ label: t("premium.limits.notNow") }}
    >
      <div className="flex flex-col gap-3">
        <LimitEvents
          icon={CalendarCheck}
          events={events}
        >
          {refused ? (
            <PremiumLimitRow
              icon={Crown}
              title={refused.title}
              detail={t("premium.limits.events.publish", {
                when: limitEventTime(t, refused.startAt, i18n.language),
              })}
              isWaiting
            />
          ) : null}
        </LimitEvents>
        <p className="typo-small text-muted-foreground">{t("premium.limits.events.kept")}</p>
      </div>
    </PremiumOfferSheet>
  )
}
