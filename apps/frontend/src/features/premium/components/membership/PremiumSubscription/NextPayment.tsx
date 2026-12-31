import { CalendarClock } from "lucide-react"
import { useTranslation } from "react-i18next"

type NextPaymentProps = {
  /** In words: "30. ledna 2027". */
  date: string
  price: string
  cardLast4: string | null
}

/** When the subscription renews, for how much and from which card. */
export function NextPayment({ date, price, cardLast4 }: NextPaymentProps) {
  const { t } = useTranslation()

  return (
    <div className="flex w-full gap-3 rounded-lg bg-muted px-4 py-3">
      <CalendarClock
        aria-hidden
        className="size-5 shrink-0 text-foreground"
      />
      <div className="flex min-w-0 flex-col">
        <p className="typo-label-lg text-foreground">{t("premium.active.next", { date })}</p>
        <p className="typo-small text-muted-foreground">
          {cardLast4
            ? t("premium.active.fromCard", { price, last4: cardLast4 })
            : t("premium.active.charged", { price })}
        </p>
      </div>
    </div>
  )
}
