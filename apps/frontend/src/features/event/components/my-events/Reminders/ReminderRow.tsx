import { Link } from "@tanstack/react-router"
import { Bell, Star, UserPlus, Users, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { Reminder } from "@/features/event/api/myEventsSchemas"
import { eventWhen } from "@/features/event/lib/eventLabels"

const ICONS: Record<Reminder["kind"], LucideIcon> = {
  JOIN_REQUESTS: UserPlus,
  MISSING_PEOPLE: Users,
  FREED_SEAT: Bell,
  RATE_ORGANIZER: Star,
  RATE_PARTICIPANTS: Star,
}

/** One thing that waits for the person, with the button that leads to where it is dealt with. */
export function ReminderRow({
  reminder,
  now,
  onInvite,
}: {
  reminder: Reminder
  now: Date
  onInvite: (reminder: Reminder) => void
}) {
  const { t, i18n } = useTranslation()
  const { kind, count, event, isPrivate } = reminder
  const Icon = ICONS[kind]
  const action = t(`myEvents.reminders.action.${kind}`)
  // The button alone does not say which event it is about.
  const label = t("myEvents.reminders.actionLabel", { action, title: event.title })
  const params = { eventId: event.id }

  const button = () => {
    // A link to a private event lets nobody in; its detail has the invite link.
    if (kind === "MISSING_PEOPLE" && !isPrivate) {
      return (
        <button
          type="button"
          onClick={() => onInvite(reminder)}
        >
          {action}
        </button>
      )
    }
    if (kind === "JOIN_REQUESTS") {
      return (
        <Link
          to="/events/$eventId/participants"
          params={params}
          search={{ tab: "requests" }}
        >
          {action}
        </Link>
      )
    }
    return (
      <Link
        to={
          kind === "RATE_ORGANIZER" || kind === "RATE_PARTICIPANTS"
            ? "/events/$eventId/ratings"
            : "/events/$eventId"
        }
        params={params}
      >
        {action}
      </Link>
    )
  }

  return (
    <li className="flex items-center gap-3 border-t border-border py-3">
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="typo-label-lg text-foreground">
          {t(`myEvents.reminders.kind.${kind}`, { count })}
        </p>
        <p className="typo-small break-words text-muted-foreground">
          {event.title} · {eventWhen(t, event.startAt, now, i18n.language)}
        </p>
      </div>
      <Button
        asChild
        variant="outline"
        size="sm"
        className="max-md:h-11"
        aria-label={label}
      >
        {button()}
      </Button>
    </li>
  )
}
