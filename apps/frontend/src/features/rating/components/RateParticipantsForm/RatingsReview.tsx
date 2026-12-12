import { useTranslation } from "react-i18next"

import { RatingStars } from "@/components/hobbyhub/rating/RatingStars"
import { RATING_STARS_MAX } from "@/lib/ratingScore"

import { reviewOf, type ReadyRating } from "@/features/rating/lib/participantDrafts"

/**
 * What is about to go out: the usual number of stars in one line, everything
 * else one by one with the lowest first, and who stays for later.
 */
export function RatingsReview({
  ready,
  leftCount,
  deadline,
}: {
  ready: ReadyRating[]
  leftCount: number
  deadline: string
}) {
  const { t, i18n } = useTranslation()
  const { group, singles } = reviewOf(ready)
  const names = new Intl.ListFormat(i18n.resolvedLanguage, { type: "conjunction" })

  return (
    <div className="flex flex-col gap-4">
      {group ? (
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-2 typo-label-lg text-foreground">
            <span>{t("rating.participants.groupCount", { count: group.ratings.length })}</span>
            <RatingStars stars={group.stars} />
            <span className="sr-only">
              {t("rating.starsOf", { count: group.stars, max: RATING_STARS_MAX })}
            </span>
          </p>
          <p className="typo-small text-muted-foreground">
            {names.format(group.ratings.map(({ target }) => target.user.name))}
          </p>
        </div>
      ) : null}

      {singles.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border">
          {singles.map(({ target, stars, comment }) => (
            <li
              key={target.user.id}
              className="flex flex-col gap-1 py-3"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate typo-label-lg text-foreground">
                  {target.user.name}
                </span>
                <RatingStars stars={stars} />
                <span className="sr-only">
                  {t("rating.starsOf", { count: stars, max: RATING_STARS_MAX })}
                </span>
              </div>
              {comment ? (
                <p className="typo-small break-words whitespace-pre-line text-muted-foreground">
                  {comment}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {leftCount > 0 ? (
        <p className="typo-small text-muted-foreground">
          {t("rating.participants.leftForLater", { count: leftCount, deadline })}
        </p>
      ) : null}
    </div>
  )
}
