import { Star } from "lucide-react"

import { RATING_STARS_MAX } from "@/lib/ratingScore"
import { cn } from "@/lib/utils"

const STARS = Array.from({ length: RATING_STARS_MAX }, (_, index) => index + 1)

type RatingStarsProps = {
  /** Whole or fractional stars; rounded to the nearest whole star. */
  stars: number
  className?: string
}

/**
 * Five stars, read-only, the first `stars` filled. Decorative: whoever shows
 * them says the number in words too.
 */
export function RatingStars({ stars, className }: RatingStarsProps) {
  const filled = Math.round(stars)
  return (
    <span
      aria-hidden="true"
      className={cn("flex", className)}
    >
      {STARS.map((star) => (
        <Star
          key={star}
          className={cn(
            "size-4",
            star <= filled ? "fill-current text-foreground" : "text-muted-foreground",
          )}
        />
      ))}
    </span>
  )
}
