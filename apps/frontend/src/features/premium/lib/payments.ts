import type { TFunction } from "i18next"

import type { Status } from "@/components/hobbyhub/StatusBadge"

import type { Payment } from "@/features/premium/api/premiumSchemas"

/** "Předplatné na měsíc", "Topování akce Úterní florbal". */
export const paymentTitle = (t: TFunction, { type, event }: Payment) =>
  event && (type === "EVENT_TOPPING" || type === "EVENT_PROMOTION")
    ? t(type === "EVENT_TOPPING" ? "premium.payments.toppingOf" : "premium.payments.promotionOf", {
        title: event.title,
      })
    : t(`premium.payments.type.${type}`)

export const paymentStatus = (
  t: TFunction,
  { status }: Payment,
): { badge: Status; label: string } => {
  if (status === "SUCCEEDED") return { badge: "approved", label: t("premium.payments.paid") }
  if (status === "FAILED") return { badge: "rejected", label: t("premium.payments.failed") }
  // On its way back or back already: the same for whoever waits for the money.
  return { badge: "neutral", label: t("premium.payments.returned") }
}

export type PaymentMonth = { key: string; label: string; payments: Payment[] }

/** Newest first, as they come, under the month they were paid in: "Prosinec 2026". */
export const byMonth = (payments: Payment[], language: string | undefined): PaymentMonth[] => {
  const format = new Intl.DateTimeFormat(language, { month: "long", year: "numeric" })
  const months: PaymentMonth[] = []
  for (const payment of payments) {
    const key = `${payment.createdAt.getFullYear()}-${payment.createdAt.getMonth()}`
    const last = months.at(-1)
    if (last?.key === key) {
      last.payments.push(payment)
      continue
    }
    // Czech writes months small; as a heading the word starts the line.
    const label = format.format(payment.createdAt)
    months.push({
      key,
      label: label.charAt(0).toLocaleUpperCase(language) + label.slice(1),
      payments: [payment],
    })
  }
  return months
}
