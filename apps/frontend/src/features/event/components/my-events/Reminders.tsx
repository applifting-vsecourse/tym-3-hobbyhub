import { useId } from "react"
import { useTranslation } from "react-i18next"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

import type { Reminder } from "@/features/event/api/myEventsSchemas"
import { ReminderRow } from "@/features/event/components/my-events/Reminders/ReminderRow"
import { RemindersLoad } from "@/features/event/components/my-events/Reminders/RemindersLoad"

type RemindersProps = {
  reminders: Reminder[]
  /** The last load failed: said aloud, for a missing section would mean that nothing waits. */
  error?: Error | null
  /** Asked for again after a failure, and not answered yet. */
  isRetrying?: boolean
  onRetry?: () => void
  now: Date
  /** One line with their count that unfolds, where there is no room for a side column. */
  isFolded: boolean
  onInvite: (reminder: Reminder) => void
}

/** Everything that waits for the person, each with the way to deal with it. Nothing when nothing does. */
export function Reminders({
  reminders,
  error = null,
  isRetrying = false,
  onRetry,
  now,
  isFolded,
  onInvite,
}: RemindersProps) {
  const { t } = useTranslation()
  const headingId = useId()
  const load =
    error || isRetrying ? (
      <RemindersLoad
        error={error}
        onRetry={onRetry}
      />
    ) : null
  if (reminders.length === 0 && !load) return null

  const rows = (
    <ul>
      {reminders.map((reminder) => (
        <ReminderRow
          key={`${reminder.kind}-${reminder.event.id}`}
          reminder={reminder}
          now={now}
          onInvite={onInvite}
        />
      ))}
    </ul>
  )

  // A failure is never folded away: nobody would unfold a line that counts nothing.
  if (isFolded && reminders.length > 0) {
    return (
      <div className="flex flex-col gap-3">
        <Accordion
          type="single"
          collapsible
        >
          <AccordionItem value="reminders">
            <AccordionTrigger
              heading="h2"
              className="min-h-14 items-center justify-start gap-3 rounded-lg bg-accent px-3 py-2 typo-label-lg text-accent-foreground hover:no-underline"
            >
              <span
                aria-hidden
                className="flex size-8 items-center justify-center rounded-full bg-primary typo-label text-primary-foreground"
              >
                {reminders.length}
              </span>
              <span className="mr-auto">
                {t("myEvents.reminders.title")}{" "}
                <span className="sr-only">
                  {t("myEvents.reminders.count", { count: reminders.length })}
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="pt-2 pb-0">{rows}</AccordionContent>
          </AccordionItem>
        </Accordion>
        {load}
      </div>
    )
  }

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("myEvents.reminders.title")}
      </h2>
      {reminders.length > 0 ? rows : null}
      {load}
    </section>
  )
}
