import { Crown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { MEDAL_SIZES, type MedalSize } from "@/lib/premiumMedalSizes"
import { cn } from "@/lib/utils"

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
