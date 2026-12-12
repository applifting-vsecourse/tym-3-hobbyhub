import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { RatingStars } from "@/components/hobbyhub/rating/RatingStars"
import { RATING_STARS_MAX } from "@/lib/ratingScore"

import type { RatingTarget } from "@/features/rating/api/ratingSchemas"

export function TargetRow({
  target,
  isCommentShown = false,
}: {
  target: RatingTarget
  /** Show what the person wrote too (the participants; the organizer's has its own place). */
  isCommentShown?: boolean
}) {
  const { t } = useTranslation()
  const { user, rating } = target

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center gap-3">
        <PersonAvatar
          name={user.name}
          size="md"
        />
        <Link
          to="/profile/$userId"
          params={{ userId: user.id }}
          className="min-w-0 flex-1 truncate typo-label-lg text-foreground underline-offset-4 hover:underline"
        >
          {user.name}
        </Link>
        {rating ? (
          <span className="flex items-center gap-2">
            <RatingStars stars={rating.stars} />
            <span className="sr-only">
              {t("rating.starsOf", { count: rating.stars, max: RATING_STARS_MAX })}
            </span>
          </span>
        ) : (
          <span className="typo-small text-muted-foreground">{t("rating.page.notRated")}</span>
        )}
      </div>
      {isCommentShown && rating?.comment ? (
        <p className="max-w-prose typo-body break-words whitespace-pre-line text-muted-foreground">
          {rating.comment}
        </p>
      ) : null}
    </li>
  )
}
