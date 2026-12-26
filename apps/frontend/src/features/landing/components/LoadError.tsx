import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

/** A failed load: what happened and a way to try again (DESIGN.md: every list has an error state). */
export function LoadError({
  title,
  message,
  onRetry,
}: {
  title: string
  message?: string
  onRetry: () => void
}) {
  const { t } = useTranslation()
  return (
    <Alert variant="destructive">
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="flex items-center justify-between gap-3">
        <span>{message}</span>
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
        >
          <RefreshCw className="size-4" />
          {t("events.list.reload")}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
