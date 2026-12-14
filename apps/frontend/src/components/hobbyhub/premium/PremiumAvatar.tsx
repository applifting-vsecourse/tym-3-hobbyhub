import type { ReactNode } from "react"

import { PremiumMedal } from "@/components/hobbyhub/premium/PremiumBadge"
import { MEDAL_SIZES, type MedalSize } from "@/lib/premiumMedalSizes"
import { cn } from "@/lib/utils"

type PremiumAvatarProps = {
  /** Without premium the avatar is shown as it is. */
  isPremium: boolean
  /** The person's avatar, usually `PersonAvatar`. */
  children: ReactNode
  /** The medal grows with the avatar: `sm` for 40 px, `md` for 56 px, `lg` for the profile. */
  size?: MedalSize
  className?: string
}

/**
 * Odznak premium (#303, ADR-0041): a gold ring around the avatar of someone
 * with HobbyHub Premium and the medal on its corner. It sits on the avatar,
 * not after the name, so it is never taken for `PromotedMark`, the crown of a
 * promoted event. Every signed-in viewer sees it (visibility matrix).
 */
export function PremiumAvatar({ isPremium, children, size = "md", className }: PremiumAvatarProps) {
  if (!isPremium) return children

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 rounded-full ring-premium ring-offset-background",
        MEDAL_SIZES[size].ring,
        className,
      )}
    >
      {children}
      <PremiumMedal
        size={size}
        className="absolute -right-1 -bottom-1 ring-2 ring-background"
      />
    </span>
  )
}
