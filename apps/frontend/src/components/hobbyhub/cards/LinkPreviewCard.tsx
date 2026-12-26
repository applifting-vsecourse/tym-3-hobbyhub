import type { ReactNode } from "react"

import { ActivityIcon, isActivityKey } from "@/components/hobbyhub/activity/ActivityIcon"
import { PromotedMark } from "@/components/hobbyhub/premium/PromotedMark"

type LinkPreviewCardProps = {
  /** What the link leads to: "Akce", "Skupina". */
  kind: string
  title: string
  /** Under the title, one line each: when, what and where. */
  details: string[]
  photo?: { src: string; alt: string }
  /** Icon key of the activity (`ACTIVITIES`), shown without a photo; unknown keys leave the square empty. */
  activity?: string
  /** The gold crown after the title of a promoted or topped event. */
  isPromoted?: boolean
  /** The last line: free seats, how a group takes people in, or a state. */
  foot?: ReactNode
}

/**
 * Náhled odkazu — an event or a group a link in a message leads to. A photo
 * across the top, or the activity's icon on a square beside the texts. The
 * caller wraps it in the link (`group/preview` for the hover).
 */
export function LinkPreviewCard({
  kind,
  title,
  details,
  photo,
  activity,
  isPromoted = false,
  foot,
}: LinkPreviewCardProps) {
  return (
    <article className="w-full overflow-hidden rounded-lg border border-border bg-card transition-colors group-hover/preview:bg-muted">
      {photo ? (
        <img
          src={photo.src}
          alt={photo.alt}
          className="h-24 w-full object-cover"
        />
      ) : null}
      <div className="flex items-start gap-3 p-3">
        {photo ? null : (
          <div
            aria-hidden
            className="flex size-14 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground"
          >
            {activity && isActivityKey(activity) ? (
              <ActivityIcon
                activity={activity}
                className="size-6"
              />
            ) : null}
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="typo-caption text-muted-foreground">{kind}</p>
          <p className="line-clamp-2 typo-title text-foreground">
            {title}
            {isPromoted ? <PromotedMark /> : null}
          </p>
          {details.map((detail) => (
            <p
              key={detail}
              className="truncate typo-small text-muted-foreground"
            >
              {detail}
            </p>
          ))}
          {foot ? <div className="mt-1 typo-caption text-foreground">{foot}</div> : null}
        </div>
      </div>
    </article>
  )
}
