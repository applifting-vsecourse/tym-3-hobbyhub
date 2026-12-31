import { useRef, useState } from "react"

import type { Payment } from "@/features/premium/api/premiumSchemas"
import { PaymentRow } from "@/features/premium/components/payments/PaymentRow"
import { PaymentSheet } from "@/features/premium/components/payments/PaymentSheet"

/** Payments in rows; each opens its detail in the same sheet. */
export function PaymentList({ payments }: { payments: Payment[] }) {
  const openedRow = useRef<HTMLElement | null>(null)
  // The payment stays while the sheet closes, so it does not empty on the way out.
  const [opened, setOpened] = useState<{ payment: Payment; isOpen: boolean } | null>(null)

  return (
    <>
      <ul className="flex flex-col">
        {payments.map((payment) => (
          <PaymentRow
            key={payment.id}
            payment={payment}
            onOpen={(row) => {
              openedRow.current = row
              setOpened({ payment, isOpen: true })
            }}
          />
        ))}
      </ul>
      {opened ? (
        <PaymentSheet
          payment={opened.payment}
          isOpen={opened.isOpen}
          onOpenChange={(isOpen) => setOpened({ ...opened, isOpen })}
          returnFocusRef={openedRow}
        />
      ) : null}
    </>
  )
}
