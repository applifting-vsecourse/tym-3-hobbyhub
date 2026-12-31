import { useId } from "react"

import { PaymentList } from "@/features/premium/components/payments/PaymentList"
import type { PaymentMonth as Month } from "@/features/premium/lib/payments"

export function PaymentMonth({ month }: { month: Month }) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-1"
    >
      <h2
        id={headingId}
        className="typo-label-lg text-muted-foreground"
      >
        {month.label}
      </h2>
      <PaymentList payments={month.payments} />
    </section>
  )
}
