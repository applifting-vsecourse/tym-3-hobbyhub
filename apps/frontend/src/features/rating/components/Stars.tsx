import { useTranslation } from "react-i18next"

import { RatingStars } from "@/components/hobbyhub/rating/RatingStars"
import { RATING_STARS_MAX } from "@/lib/ratingScore"

/** Stars with their number in words for a screen reader. */
export function Stars({ stars }: { stars: number }) {
  const { t } = useTranslation()
  return (
    <span className="flex shrink-0 items-center">
      <RatingStars stars={stars} />
      <span className="sr-only">
        {t("rating.starsOf", { count: stars, max: RATING_STARS_MAX })}
      </span>
    </span>
  )
}
