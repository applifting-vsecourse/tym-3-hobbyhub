import type { RefObject } from "react"
import { useTranslation } from "react-i18next"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/formatMoney"

import type { Payment } from "@/features/premium/api/premiumSchemas"
import { PayAgain } from "@/features/premium/components/payments/PaymentSheet/PayAgain"
import { PaymentFacts } from "@/features/premium/components/payments/PaymentSheet/PaymentFacts"
import { ReceiptButton } from "@/features/premium/components/payments/PaymentSheet/ReceiptButton"
import { useDownloadReceipt } from "@/features/premium/hooks/useDownloadReceipt"
import { paymentStatus, paymentTitle } from "@/features/premium/lib/payments"

type PaymentSheetProps = {
  payment: Payment
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** The row the detail was opened from. */
  returnFocusRef: RefObject<HTMLElement | null>
}

/** The detail of a payment, with the confirmation to download when it was paid. */
export function PaymentSheet({ payment, isOpen, onOpenChange, returnFocusRef }: PaymentSheetProps) {
  const { t, i18n } = useTranslation()
  const receipt = useDownloadReceipt()
  const status = paymentStatus(t, payment)
  const explanation =
    payment.status === "SUCCEEDED"
      ? null
      : payment.status === "FAILED"
        ? t("premium.payments.failedExplained")
        : t("premium.payments.returnedExplained")

  // Every way out goes through here: the list has one sheet, and a download
  // that failed must not be told of the payment opened next.
  const changeOpen = (isNowOpen: boolean) => {
    if (!isNowOpen) receipt.reset()
    onOpenChange(isNowOpen)
  }

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={changeOpen}
      returnFocusRef={returnFocusRef}
      title={paymentTitle(t, payment)}
      hasCloseButton
      footer={
        <>
          {payment.status === "SUCCEEDED" ? (
            <ReceiptButton
              isDownloading={receipt.isPending}
              onDownload={() => receipt.mutate(payment)}
            />
          ) : null}
          {payment.status === "FAILED" ? <PayAgain type={payment.type} /> : null}
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => changeOpen(false)}
          >
            {t("common.close")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="flex flex-wrap items-center gap-3">
          <span className="typo-h1 text-foreground">
            {formatMoney(payment.amount, payment.currency, i18n.resolvedLanguage)}
          </span>
          <StatusBadge status={status.badge}>{status.label}</StatusBadge>
        </p>
        {explanation ? <p className="typo-body text-foreground">{explanation}</p> : null}
        <PaymentFacts payment={payment} />
        {receipt.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{t("premium.payments.receipt.failed")}</AlertDescription>
          </Alert>
        ) : null}
      </div>
    </ResponsiveSheet>
  )
}
