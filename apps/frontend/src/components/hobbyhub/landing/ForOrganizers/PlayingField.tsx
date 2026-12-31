import { useTranslation } from "react-i18next"

import PlusIcon from "@/assets/ui-icons/plus.svg?react"
import { ActivityAvatar, type AvatarKind } from "@/components/hobbyhub/profile/ActivityAvatar"
import { cn } from "@/lib/utils"

// Where each player stands, as the centre of their avatar on the field.
const PLAYERS: { avatar: AvatarKind; place: string }[] = [
  { avatar: "florbalista", place: "top-[24%] left-[29.5%]" },
  { avatar: "volejbalistka", place: "top-[26%] left-[64%]" },
  { avatar: "basketbalista", place: "top-[39%] left-[44%]" },
  { avatar: "bezec", place: "top-1/2 left-[14.5%]" },
  { avatar: "fotbalista", place: "top-1/2 left-[83%]" },
  { avatar: "tenistka", place: "top-[76%] left-[29.5%]" },
  { avatar: "hrac-her", place: "top-[72%] left-[79%]" },
]

const LINE = "absolute border-3 border-foreground"

/**
 * A playing field from above with seven players on it and one place free,
 * marked the way the app marks a seat to take: dashed, in `primary`. One
 * picture for a screen reader, which hears its name only.
 */
export function PlayingField({ className }: { className?: string }) {
  const { t } = useTranslation()

  return (
    <div
      role="img"
      aria-label={t("landing.organizer.field.label")}
      className={cn(
        "@container relative aspect-[840/582] overflow-hidden rounded-4xl border-3 border-foreground bg-accent",
        className,
      )}
    >
      <span className="absolute inset-y-0 left-1/2 w-0.75 -translate-x-1/2 bg-foreground" />
      <span
        className={cn(LINE, "top-1/2 left-1/2 aspect-square w-[17%] -translate-1/2 rounded-full")}
      />
      <span className="absolute top-1/2 left-1/2 size-3 -translate-1/2 rounded-full bg-foreground" />
      {/* The goal areas share the field's own line at the edge. */}
      <span className={cn(LINE, "top-[30%] -left-0.75 h-[40%] w-[13%]")} />
      <span className={cn(LINE, "top-[30%] -right-0.75 h-[40%] w-[13%]")} />
      {PLAYERS.map(({ avatar, place }) => (
        <ActivityAvatar
          key={place}
          avatar={avatar}
          isFluid
          className={cn("absolute w-[10%] -translate-1/2", place)}
        />
      ))}
      <span className="absolute top-[77%] left-1/2 flex aspect-square w-[10%] -translate-1/2 items-center justify-center rounded-full border-2 border-dashed border-primary bg-background text-highlight">
        <PlusIcon className="size-[45%]" />
      </span>
      <span className="absolute top-[59%] left-1/2 flex -translate-1/2 flex-col gap-0.5 rounded-md bg-primary px-3 py-1.5 text-center whitespace-nowrap text-primary-foreground @lg:px-4 @lg:py-2">
        <span className="typo-label @lg:typo-label-lg">{t("landing.organizer.field.seat")}</span>
        {/* On a smaller field the second line would reach the players beside
            it, so there the bubble keeps the name of the place only. */}
        <span className="typo-small @max-lg:hidden">{t("landing.organizer.field.note")}</span>
      </span>
    </div>
  )
}
