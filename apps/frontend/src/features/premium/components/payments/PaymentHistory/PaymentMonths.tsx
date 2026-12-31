import { useTranslation } from "react-i18next"

import type { Payment } from "@/features/premium/api/premiumSchemas"
import { PaymentMonth } from "@/features/premium/components/payments/PaymentHistory/PaymentMonth"
import { byMonth } from "@/features/premium/lib/payments"

/** The payments under the month they were paid in. */
export function PaymentMonths({ payments }: { payments: Payment[] }) {
  const { i18n } = useTranslation()

  return (
    <div className="flex flex-col gap-8">
      {byMonth(payments, i18n.resolvedLanguage).map((month) => (
        <PaymentMonth
          key={month.key}
          month={month}
        />
      ))}
    </div>
  )
}
