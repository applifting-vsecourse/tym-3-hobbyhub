import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { notificationSettingsQueryOptions } from "@/features/notification/api/notificationSettings"
import { NotificationSwitch } from "@/features/notification/components/NotificationSettingsSection/NotificationSwitch"

/** ADR-0059: which notifications the user wants, in Nastavení. */
export function NotificationSettingsSection() {
  const { t } = useTranslation()
  const headingId = useId()
  const query = useQuery(notificationSettingsQueryOptions())

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 border-t border-border pt-8"
    >
      <div className="flex flex-col gap-1">
        <h2
          id={headingId}
          className="typo-h3 text-foreground"
        >
          {t("notifications.settings.title")}
        </h2>
        <p className="typo-small text-muted-foreground">
          {t("notifications.settings.description")}
        </p>
      </div>

      {query.isPending ? (
        <Loader
          variant="player"
          label={t("notifications.settings.loading")}
        />
      ) : query.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("notifications.settings.loadError")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void query.refetch()}
            >
              <RefreshCw className="size-4" />
              {t("notifications.settings.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        query.data.map((setting) => (
          <NotificationSwitch
            key={setting.type}
            setting={setting}
          />
        ))
      )}
    </section>
  )
}
