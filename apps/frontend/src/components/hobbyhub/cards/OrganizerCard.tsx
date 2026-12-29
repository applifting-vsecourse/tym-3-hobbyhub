import { ActivityIcon, isActivityKey } from "@/components/hobbyhub/activity/ActivityIcon"
import { CardFoot } from "@/components/hobbyhub/cards/CardFoot"
import type { LandingCardBase } from "@/components/hobbyhub/cards/landingCard"
import { NameMedal } from "@/components/hobbyhub/premium/NameMedal"
import { PromotedMark } from "@/components/hobbyhub/premium/PromotedMark"
import { cn } from "@/lib/utils"

export type OrganizerCardProps = LandingCardBase & {
  /** Day and time, e.g. "so 21. 11. · 9:00". */
  when: string
  organizerName: string
  /** The premium medal after the organizer's name; never for a visitor. */
  isOrganizerPremium?: boolean
  /** Without a photo the card shows the activity's icon on a muted band. */
  photo?: { src: string; alt: string }
}

/** Organizátor — the card of "Top akce": the photo, who runs the event, and when. */
export function OrganizerCard({
  title,
  when,
  organizerName,
  isOrganizerPremium,
  photo,
  activity,
  taken,
  min,
  max,
  viewerState = null,
  isPromoted = false,
  className,
}: OrganizerCardProps) {
  return (
    <article
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-tile border border-hairline bg-card",
        className,
      )}
    >
      {photo ? (
        <img
          src={photo.src}
          alt={photo.alt}
          className="h-32.5 w-full object-cover"
        />
      ) : (
        <div
          aria-hidden
          className="flex h-32.5 w-full items-center justify-center bg-muted text-muted-foreground"
        >
          {activity && isActivityKey(activity) ? (
            <ActivityIcon
              activity={activity}
              className="size-8"
            />
          ) : null}
        </div>
      )}
      <div className="flex flex-1 flex-col gap-1.5 p-4.5">
        {/* A long name shortens itself, never the medal after it. */}
        <p className="flex typo-note text-muted-foreground">
          <span className="truncate">{organizerName}</span>
          <span className="shrink-0 pl-1.5">
            <NameMedal isPremium={isOrganizerPremium} />
          </span>
        </p>
        <h3 className="line-clamp-2 typo-card-title text-foreground">
          {title}
          {isPromoted ? <PromotedMark /> : null}
        </h3>
        <p className="typo-note text-muted-foreground">{when}</p>
        <CardFoot
          taken={taken}
          min={min}
          max={max}
          viewerState={viewerState}
        />
      </div>
    </article>
  )
}
