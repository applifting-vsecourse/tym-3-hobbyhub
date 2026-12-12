import { Star } from "lucide-react"
import { useTranslation } from "react-i18next"

import { RATING_STARS_MAX } from "@/lib/ratingScore"

import type { ReceivedRatingPage } from "@/features/rating/api/ratingSchemas"

const STAR_ROWS = [5, 4, 3, 2, 1] as const

/** How many times each number of stars came up, as five rows with a bar. */
export function Distribution({
  distribution,
  count,
}: {
  distribution: ReceivedRatingPage["distribution"]
  count: number
}) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-2">
      <h3 className="typo-label text-muted-foreground">{t("rating.mine.distribution")}</h3>
      <dl className="grid max-w-sm grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
        {STAR_ROWS.map((stars) => (
          <div
            key={stars}
            className="col-span-3 grid grid-cols-subgrid items-center"
          >
            <dt className="flex items-center gap-1 typo-small text-muted-foreground">
              <span aria-hidden="true">{stars}</span>
              <Star
                aria-hidden="true"
                className="size-3 fill-current"
              />
              <span className="sr-only">
                {t("rating.starsOf", { count: stars, max: RATING_STARS_MAX })}
              </span>
            </dt>
            <dd className="contents">
              <span
                aria-hidden="true"
                className="h-2 overflow-hidden rounded-full bg-muted"
              >
                <span
                  className="block h-full rounded-full bg-foreground"
                  style={{ width: `${(distribution[stars] / count) * 100}%` }}
                />
              </span>
              <span className="text-right typo-small text-foreground">{distribution[stars]}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
