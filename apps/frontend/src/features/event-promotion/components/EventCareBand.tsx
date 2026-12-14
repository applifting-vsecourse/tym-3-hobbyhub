import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import {
  PremiumCareBand,
  type PremiumCareFact,
} from "@/components/hobbyhub/premium/PremiumCareBand"

import { eventPromotionQueryOptions } from "@/features/event-promotion/api/eventPromotionRequests"

type EventCareBandProps = {
  event: { id: string; startAt: Date; isPromoted: boolean; isTopped: boolean }
  userId: string
  /** The count of people reached is read from the promotion, a premium endpoint. */
  hasPremium: boolean
}

/**
 * #334: the main organizer comes back to their promoted or topped event and
 * sees, under its time and place, that it gets extra care: whom the promotion
 * reached (from 5 exactly, below that only "< 5") and that it is first in the
 * lists until it starts. The page renders it for the main organizer only.
 */
export function EventCareBand({ event, userId, hasPremium }: EventCareBandProps) {
  const { t, i18n } = useTranslation()
  const promotion = useQuery({
    ...eventPromotionQueryOptions(event.id, userId),
    enabled: event.isPromoted && hasPremium,
  })
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, options).format(date)

  const facts: PremiumCareFact[] = []
  const state = promotion.data
  if (event.isPromoted && state?.promotedAt) {
    const { recipients } = state
    facts.push(
      recipients.size === "COUNTED"
        ? {
            figure: String(recipients.count),
            text: t("eventPromotion.care.reached", { count: recipients.count }),
            detail: t("eventPromotion.care.promotedOn", {
              date: format(state.promotedAt, { dateStyle: "medium" }),
            }),
          }
        : {
            figure: t("eventPromotion.care.fewFigure"),
            text: t("eventPromotion.care.reached", { count: 5 }),
            detail: t("eventPromotion.care.promotedOn", {
              date: format(state.promotedAt, { dateStyle: "medium" }),
            }),
          },
    )
  }
  if (event.isTopped) {
    facts.push({
      figure: t("eventPromotion.care.firstFigure"),
      text: t("eventPromotion.care.first"),
      detail: t("eventPromotion.care.toppedUntil", {
        date: format(event.startAt, { dateStyle: "medium", timeStyle: "short" }),
      }),
    })
  }
  if (facts.length === 0) return null

  return (
    <PremiumCareBand
      title={t("eventPromotion.care.title")}
      note={t("eventPromotion.care.note")}
      facts={facts}
    />
  )
}
