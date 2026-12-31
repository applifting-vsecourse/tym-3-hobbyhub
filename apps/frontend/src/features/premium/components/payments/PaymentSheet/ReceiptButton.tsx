import { Download, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

type ReceiptButtonProps = {
  isDownloading: boolean
  onDownload: () => void
}

export function ReceiptButton({ isDownloading, onDownload }: ReceiptButtonProps) {
  const { t } = useTranslation()

  return (
    <Button
      type="button"
      className="w-full"
      disabled={isDownloading}
      onClick={onDownload}
    >
      {isDownloading ? (
        <Loader2
          aria-hidden
          className="size-4 animate-spin"
        />
      ) : (
        <Download aria-hidden />
      )}
      {t(
        isDownloading
          ? "premium.payments.receipt.downloading"
          : "premium.payments.receipt.download",
      )}
    </Button>
  )
}
