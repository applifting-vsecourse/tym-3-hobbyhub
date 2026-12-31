import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import type { Payment } from "@/features/premium/api/premiumSchemas"

/** When, what for, with which card, and the number to ask about. */
export function PaymentFacts({ payment }: { payment: Payment }) {
  const { t, i18n } = useTranslation()
  const { event, periodStart, periodEnd, cardLast4 } = payment
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, options).format(date)
  const day = (date: Date) => format(date, { dateStyle: "medium" })

  const facts: { label: string; value: ReactNode }[] = [
    {
      label: t("premium.payments.facts.paidAt"),
      value: format(payment.createdAt, { dateStyle: "medium", timeStyle: "short" }),
    },
    ...(periodStart && periodEnd
      ? [
          {
            label: t("premium.payments.facts.period"),
            value: t("premium.payments.period", { from: day(periodStart), to: day(periodEnd) }),
          },
        ]
      : []),
    ...(event
      ? [
          {
            label: t("premium.payments.facts.event"),
            value: (
              <Link
                to="/events/$eventId"
                params={{ eventId: event.id }}
                className="underline underline-offset-4"
              >
                {event.title}
              </Link>
            ),
          },
        ]
      : []),
    // An event stays on top until it starts.
    ...(event && payment.type === "EVENT_TOPPING" && payment.status === "SUCCEEDED"
      ? [
          {
            label: t("premium.payments.facts.toppedUntil"),
            value: format(event.startAt, { dateStyle: "medium", timeStyle: "short" }),
          },
        ]
      : []),
    ...(cardLast4
      ? [
          {
            label: t("premium.payments.facts.card"),
            value: t("premium.payments.facts.cardEnding", { last4: cardLast4 }),
          },
        ]
      : []),
    { label: t("premium.payments.facts.number"), value: payment.number },
  ]

  return (
    <dl className="flex flex-col divide-y divide-border">
      {facts.map(({ label, value }) => (
        <div
          key={label}
          className="flex items-baseline justify-between gap-4 py-3"
        >
          <dt className="shrink-0 typo-body text-muted-foreground">{label}</dt>
          <dd className="min-w-0 text-right typo-body break-words text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
