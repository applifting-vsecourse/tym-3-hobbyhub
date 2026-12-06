import type { ReactNode } from "react"
import { Crown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

const MEDAL_SIZES = {
  sm: { medal: "size-4.5", crown: "size-2.5", ring: "ring-2 ring-offset-2" },
  md: { medal: "size-5.5", crown: "size-3", ring: "ring-2 ring-offset-2" },
  // The profile's avatar keeps its own 4 px ring of the page's colour, so the
  // gold one starts outside it.
  lg: { medal: "size-8", crown: "size-4.5", ring: "ring-3 ring-offset-4" },
} as const

type MedalSize = keyof typeof MEDAL_SIZES

type PremiumMedalProps = {
  size?: MedalSize
  /** `dark` on the signal surface, whose colours are the page's turned around. */
  surface?: "light" | "dark"
  className?: string
}

/**
 * Medaile premium (#303, ADR-0041): a small gold coin with the crown. On an
 * avatar it is the corner of `PremiumAvatar`; where a name has no avatar (the
 * organizer on the roster card) it stands after the name. Screen readers hear
 * "HobbyHub Premium", a mouse sees it on hover.
 */
export function PremiumMedal({ size = "md", surface = "light", className }: PremiumMedalProps) {
  const { t } = useTranslation()
  const label = t("hobbyhub.premiumBadge")

  return (
    <span
      title={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full",
        MEDAL_SIZES[size].medal,
        surface === "dark"
          ? "bg-premium-inverse text-premium-inverse-foreground"
          : "bg-premium text-premium-foreground",
        className,
      )}
    >
      <Crown
        aria-hidden
        className={MEDAL_SIZES[size].crown}
        strokeWidth={2.5}
      />
      <span className="sr-only">{label}</span>
    </span>
  )
}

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
