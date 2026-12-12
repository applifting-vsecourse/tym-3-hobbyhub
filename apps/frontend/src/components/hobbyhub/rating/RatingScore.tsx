import { useTranslation } from "react-i18next"

import { RatingStars } from "@/components/hobbyhub/rating/RatingStars"
import { RATING_STARS_MAX } from "@/lib/ratingScore"
import { cn } from "@/lib/utils"

type RatingScoreProps = {
  /** Unrounded average, or null when there is none to show. */
  average: number | null
  /** Revealed ratings, or null when the viewer may not see it. */
  count: number | null
  className?: string
}

/**
 * A score (#236): stars, the average to tenths and how many ratings, e.g.
 * "4,8 (23)". One graphic carrying numbers, so `role="img"` with the numbers
 * in its name. Without an average, "Zatím málo hodnocení".
 */
export function RatingScore({ average, count, className }: RatingScoreProps) {
  const { t, i18n } = useTranslation()

  if (average === null) {
    return (
      <p className={cn("typo-small text-muted-foreground", className)}>{t("rating.notEnough")}</p>
    )
  }

  const value = new Intl.NumberFormat(i18n.resolvedLanguage, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(average)

  return (
    <span
      role="img"
      aria-label={
        count === null
          ? t("rating.scoreLabel", { value, max: RATING_STARS_MAX })
          : t("rating.scoreWithCountLabel", { value, max: RATING_STARS_MAX, count })
      }
      className={cn("flex items-center gap-2", className)}
    >
      <RatingStars stars={average} />
      <span className="typo-numeral text-foreground">{value}</span>
      {count === null ? null : <span className="typo-small text-muted-foreground">({count})</span>}
    </span>
  )
}
