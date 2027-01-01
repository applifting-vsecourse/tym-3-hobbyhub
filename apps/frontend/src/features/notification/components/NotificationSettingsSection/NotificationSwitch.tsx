import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

import type { NotificationSetting } from "@/features/notification/api/notificationSettings"
import { useChangeNotificationSetting } from "@/features/notification/hooks/useNotificationSettings"

/** One type of notification, saved as soon as it is switched. */
export function NotificationSwitch({ setting }: { setting: NotificationSetting }) {
  const { t } = useTranslation()
  const id = useId()
  const change = useChangeNotificationSetting()
  // While saving it shows what was picked; a failed save flips it back.
  const isEnabled = change.isPending ? change.variables.isEnabled : setting.isEnabled

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor={id}>{t(`notifications.settings.${setting.type}.label`)}</Label>
          <p
            id={`${id}-hint`}
            className="typo-small text-muted-foreground"
          >
            {t(`notifications.settings.${setting.type}.hint`)}
          </p>
        </div>
        <Switch
          id={id}
          aria-describedby={`${id}-hint`}
          checked={isEnabled}
          onCheckedChange={(isChecked) => {
            // Not `disabled` while saving: that would drop the keyboard focus.
            if (!change.isPending) change.mutate({ type: setting.type, isEnabled: isChecked })
          }}
          className="mt-1"
        />
      </div>
      {change.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{t("notifications.settings.saveFailed")}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
