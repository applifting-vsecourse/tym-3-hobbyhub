import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

/** The past event did not load: try again, or start with an empty form. */
export function RepeatLoadError({ onRetry }: { readonly onRetry: () => void }) {
  const { t } = useTranslation()

  return (
    <Alert variant="destructive">
      <AlertTitle>{t("events.repeat.loadError")}</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center justify-end gap-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
        >
          <Link
            to="/events/new"
            search={{}}
          >
            {t("events.repeat.blank")}
          </Link>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
        >
          {t("events.list.reload")}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
