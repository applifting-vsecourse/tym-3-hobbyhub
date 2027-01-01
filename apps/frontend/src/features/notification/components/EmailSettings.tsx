import { useQuery } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { emailSettingsQueryOptions } from "@/features/notification/api/emailSettings"
import { EmailSettingsForm } from "@/features/notification/components/EmailSettings/EmailSettingsForm"

/**
 * ADR-0059: which e-mails come. The bell in the app keeps showing everything,
 * except promotions (ADR-0060).
 */
export function EmailSettings({ email }: { email: string }) {
  const { t } = useTranslation()
  const query = useQuery(emailSettingsQueryOptions())

  if (query.isPending) {
    return (
      <Loader
        variant="player"
        label={t("settings.loading")}
      />
    )
  }
  // A failed refetch keeps the loaded switches; only a first load fails here.
  if (!query.data) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex items-center justify-between gap-3">
          <span>{t("notifications.emailSettings.loadError")}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="max-md:h-11"
            onClick={() => void query.refetch()}
          >
            <RefreshCw className="size-4" />
            {t("notifications.emailSettings.retry")}
          </Button>
        </AlertDescription>
      </Alert>
    )
  }
  return (
    <EmailSettingsForm
      email={email}
      disabledTopics={query.data.disabledTopics}
    />
  )
}
