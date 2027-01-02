import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

type ChoiceLoadErrorProps = {
  message: string
  /** Asked again and not answered yet: the message stays until it is known how it went. */
  isRetrying: boolean
  onRetry: () => void
}

/** One of the choices did not load; the other one can still be used. */
export function ChoiceLoadError({ message, isRetrying, onRetry }: ChoiceLoadErrorProps) {
  const { t } = useTranslation()

  return (
    <Alert variant="destructive">
      <AlertDescription className="flex items-center justify-between gap-3">
        {message}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="max-md:h-11"
          disabled={isRetrying}
          onClick={onRetry}
        >
          {isRetrying ? <Loader2 className="size-4 animate-spin" /> : null}
          {t("eventPromotion.retry")}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
