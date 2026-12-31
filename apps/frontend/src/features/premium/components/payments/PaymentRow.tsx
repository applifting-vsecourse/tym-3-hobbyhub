import { ChevronRight, Crown, Megaphone, TrendingUp, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { formatMoney } from "@/lib/formatMoney"

import type { Payment } from "@/features/premium/api/premiumSchemas"
import { paymentStatus, paymentTitle } from "@/features/premium/lib/payments"

const ICONS: Record<Payment["type"], LucideIcon> = {
  INITIAL: Crown,
  RENEWAL: Crown,
  EVENT_TOPPING: TrendingUp,
  EVENT_PROMOTION: Megaphone,
}

type PaymentRowProps = {
  payment: Payment
  /** With the row itself, which gets the focus back once the detail closes. */
  onOpen: (row: HTMLElement) => void
}

/** One payment; only what went wrong or came back has a badge. Opens its detail. */
export function PaymentRow({ payment, onOpen }: PaymentRowProps) {
  const { t, i18n } = useTranslation()
  const Icon = ICONS[payment.type]
  const status = paymentStatus(t, payment)
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" }).format(
    payment.decidedAt,
  )

  return (
    <li className="border-b border-border last:border-b-0">
      <button
        type="button"
        onClick={(event) => onOpen(event.currentTarget)}
        className="-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-foreground"
        >
          <Icon className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="typo-label-lg text-foreground">{paymentTitle(t, payment)}</span>
          <span className="typo-small text-muted-foreground">
            {payment.cardLast4
              ? t("premium.payments.dateAndCard", { date, last4: payment.cardLast4 })
              : date}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="typo-label-lg text-foreground">
            {formatMoney(payment.amount, payment.currency, i18n.resolvedLanguage)}
          </span>
          {payment.status === "SUCCEEDED" ? null : (
            <StatusBadge status={status.badge}>{status.label}</StatusBadge>
          )}
        </span>
        <ChevronRight
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground"
        />
      </button>
    </li>
  )
}
