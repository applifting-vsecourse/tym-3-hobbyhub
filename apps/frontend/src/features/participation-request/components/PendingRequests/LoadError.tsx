import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

/** The waiting requests, or a later page of them, did not load. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()

  return (
    <Alert variant="destructive">
      <AlertTitle>{t("participationRequests.manage.loadError")}</AlertTitle>
      <AlertDescription className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
        >
          {t("participationRequests.manage.retry")}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
