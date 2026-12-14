import { OverCover } from "@/components/hobbyhub/profile/OverCover"

/** A card-shaped outline, blurred: no one's data stands behind it. */
export function BlurredCard() {
  return (
    <div
      aria-hidden
      className="overflow-hidden rounded-xl border border-border bg-card blur-sm"
    >
      <div className="h-32 bg-muted md:h-36" />
      <div className="flex flex-col gap-4 px-4 pb-4">
        <OverCover
          avatarSize="xl"
          className="flex items-end gap-3"
        >
          <div className="size-14 rounded-full bg-muted ring-4 ring-card" />
          <div className="flex flex-col gap-2 pb-1">
            <div className="h-4 w-32 rounded-full bg-muted" />
            <div className="h-3 w-24 rounded-full bg-muted" />
          </div>
        </OverCover>
        <div className="h-3 w-full rounded-full bg-muted" />
        <div className="h-3 w-4/5 rounded-full bg-muted" />
        <div className="flex gap-3">
          <div className="size-11 rounded-full bg-muted" />
          <div className="size-11 rounded-full bg-muted" />
        </div>
      </div>
    </div>
  )
}
