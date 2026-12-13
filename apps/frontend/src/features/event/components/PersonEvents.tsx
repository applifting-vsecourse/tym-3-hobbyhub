import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { toggleVariants } from "@/components/ui/toggle"
import { cn } from "@/lib/utils"

import { personEventPageSchema } from "@/features/event/api/eventSchemas"
import { PersonEventList } from "@/features/event/components/PersonEvents/PersonEventList"
import type { PersonEventsProps } from "@/features/event/components/PersonEvents/personEventsProps"

/**
 * Akce (#226) on a friend's profile: their upcoming events and the past ones,
 * each part only when they let friends see it. Two tabs when both are there;
 * 10 at a time with "Načíst další".
 */
export function PersonEvents({
  userId,
  pages,
  loadedAt,
  period,
  activityLabel,
  now = new Date(),
}: PersonEventsProps) {
  const { t } = useTranslation()
  const read = {
    upcoming: personEventPageSchema.safeParse(pages.upcoming).data,
    past: personEventPageSchema.safeParse(pages.past).data,
  }
  const periods = (["upcoming", "past"] as const).filter((each) => read[each])
  const shown = read[period] ? period : periods[0]
  const firstPage = shown ? read[shown] : undefined
  if (!shown || !firstPage) return null

  return (
    <section
      aria-labelledby="person-events-heading"
      className="flex flex-col gap-3 border-t border-border pt-6"
    >
      <h2
        id="person-events-heading"
        className="typo-h3 text-foreground"
      >
        {periods.length > 1
          ? t("events.personEvents.title")
          : t(`events.personEvents.only.${shown}`)}
      </h2>
      {periods.length > 1 ? (
        <nav
          aria-label={t("events.personEvents.periodsLabel")}
          className="flex gap-2"
        >
          {periods.map((each) => {
            const isActive = each === shown
            return (
              <Link
                key={each}
                to="/profile/$userId"
                params={{ userId }}
                search={each === "upcoming" ? {} : { events: each }}
                // The list changes, the page does not move.
                resetScroll={false}
                replace
                aria-current={isActive ? "page" : undefined}
                data-state={isActive ? "on" : "off"}
                className={cn(toggleVariants({ variant: "chip" }), "h-11 px-3 md:h-9")}
              >
                {t(`events.personEvents.periods.${each}`)}
              </Link>
            )
          })}
        </nav>
      ) : null}
      <PersonEventList
        // A part of its own: switching does not carry the other's pages.
        key={shown}
        userId={userId}
        period={shown}
        firstPage={firstPage}
        loadedAt={loadedAt}
        activityLabel={activityLabel}
        now={now}
      />
    </section>
  )
}
