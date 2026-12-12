import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { RatingScore } from "@/components/hobbyhub/rating/RatingScore"
import { RATING_MIN_COUNT_TO_SHOW, type RatingScore as Score } from "@/lib/ratingScore"

import type { ReceivedRating, ReceivedRatingPage } from "@/features/rating/api/ratingSchemas"
import { Comment } from "@/features/rating/components/Comment"
import { EventAndDay } from "@/features/rating/components/EventAndDay"
import { ListBody } from "@/features/rating/components/ListBody"
import type { RatingsList } from "@/features/rating/components/ratingsList"
import { Distribution } from "@/features/rating/components/ReceivedRatings/Distribution"
import { Stars } from "@/features/rating/components/Stars"

type ReceivedRatingsProps = {
  /** In which role the person was rated: it picks the words of the empty state. */
  ratedAs: "asOrganizer" | "asParticipant"
  list: RatingsList<ReceivedRating>
  /** The role's score and how the stars fell; null until the first page is here. */
  summary: { score: Score; distribution: ReceivedRatingPage["distribution"] } | null
}

/**
 * #234, ADR-0027: what others said of the person in one role, once the rating
 * period of each event is over: the score, how the stars fell, and every
 * rating with its author. Ratings still waiting are not here, nor is any sign
 * that they exist.
 */
export function ReceivedRatings({ ratedAs, list, summary }: ReceivedRatingsProps) {
  const { t } = useTranslation()
  const count = summary?.score.count ?? 0

  return (
    <div className="flex flex-col gap-6">
      {summary && count > 0 ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <RatingScore
              average={summary.score.average}
              count={summary.score.count}
            />
            {count < RATING_MIN_COUNT_TO_SHOW ? (
              <p className="typo-caption text-muted-foreground">
                {t("profile.ratings.ownBelowMinimum", { count, min: RATING_MIN_COUNT_TO_SHOW })}
              </p>
            ) : null}
          </div>
          <Distribution
            distribution={summary.distribution}
            count={count}
          />
        </div>
      ) : null}
      <ListBody
        list={list}
        empty={t(`rating.mine.empty.${ratedAs}`)}
      >
        {(rating) => (
          <li
            key={rating.id}
            className="flex flex-col gap-2 py-4"
          >
            <div className="flex items-center gap-3">
              {rating.author ? (
                <PersonAvatar
                  name={rating.author.name}
                  size="md"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="size-10 shrink-0 rounded-full bg-muted"
                />
              )}
              <div className="flex min-w-0 flex-1 flex-col">
                {rating.author ? (
                  <Link
                    to="/profile/$userId"
                    params={{ userId: rating.author.id }}
                    className="truncate typo-label-lg text-foreground underline-offset-4 hover:underline"
                  >
                    {rating.author.name}
                  </Link>
                ) : (
                  <span className="typo-label-lg text-muted-foreground">
                    {t("rating.mine.deletedAuthor")}
                  </span>
                )}
                <EventAndDay
                  event={rating.event}
                  createdAt={rating.createdAt}
                />
              </div>
              <Stars stars={rating.stars} />
            </div>
            <Comment text={rating.comment} />
          </li>
        )}
      </ListBody>
      <p className="typo-small text-muted-foreground">{t("rating.mine.receivedNote")}</p>
    </div>
  )
}
