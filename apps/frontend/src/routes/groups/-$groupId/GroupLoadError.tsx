import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

/** The group could not be loaded, and can be tried again. */
export function GroupLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()

  return (
    <Alert variant="destructive">
      <AlertTitle>{t("groups.detail.loadError")}</AlertTitle>
      <AlertDescription className="flex items-center justify-end gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
        >
          {t("groups.form.retry")}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
