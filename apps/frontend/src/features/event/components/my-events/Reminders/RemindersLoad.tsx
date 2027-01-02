import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"

import { EventsLoadError } from "@/features/event/components/EventsLoadError"

type RemindersLoadProps = {
  error: Error | null
  onRetry?: () => void
}

/** In place of the reminders, or under those from before: they did not load, or are asked for again. */
export function RemindersLoad({ error, onRetry }: RemindersLoadProps) {
  const { t } = useTranslation()

  if (!error) {
    return (
      <div className="flex justify-center py-4">
        <Loader
          variant="player"
          label={t("myEvents.reminders.loading")}
        />
      </div>
    )
  }
  return (
    <EventsLoadError
      error={error}
      title={t("myEvents.reminders.loadError")}
      onRetry={onRetry}
    />
  )
}
