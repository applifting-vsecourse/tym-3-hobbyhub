import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { saveFile } from "@/lib/saveFile"

import { downloadReceipt } from "@/features/premium/api/paymentRequests"
import type { Payment } from "@/features/premium/api/premiumSchemas"

/** Downloads the confirmation of a payment, named after the payment's number. */
export function useDownloadReceipt() {
  const { t } = useTranslation()

  return useMutation({
    mutationFn: async ({ id, number }: Pick<Payment, "id" | "number">) =>
      saveFile(await downloadReceipt(id), t("premium.payments.receipt.fileName", { number })),
  })
}
