import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export function PaymentsLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()

  return (
    <Alert variant="destructive">
      <AlertDescription className="flex items-center justify-between gap-3">
        <span>{t("premium.payments.loadError")}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="max-md:h-11"
          onClick={onRetry}
        >
          <RefreshCw className="size-4" />
          {t("premium.retry")}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
