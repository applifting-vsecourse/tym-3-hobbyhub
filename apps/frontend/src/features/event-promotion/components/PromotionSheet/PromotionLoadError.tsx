import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export function PromotionLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()

  return (
    <Alert variant="destructive">
      <AlertDescription className="flex items-center justify-between gap-3">
        {t("eventPromotion.loadError")}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="max-md:h-11"
          onClick={onRetry}
        >
          {t("eventPromotion.retry")}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
