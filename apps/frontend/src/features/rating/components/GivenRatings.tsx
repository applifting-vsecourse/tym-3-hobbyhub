import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

import type { GivenRating } from "@/features/rating/api/ratingSchemas"
import { Comment } from "@/features/rating/components/Comment"
import { EventAndDay } from "@/features/rating/components/EventAndDay"
import { ListBody } from "@/features/rating/components/ListBody"
import type { RatingsList } from "@/features/rating/components/ratingsList"
import { Stars } from "@/features/rating/components/Stars"

/**
 * #234: what the person rated, newest first, and whether the rated one sees
 * it yet. A sent rating is final, so the list only shows.
 */
export function GivenRatings({ list }: { list: RatingsList<GivenRating> }) {
  const { t } = useTranslation()

  return (
    <ListBody
      list={list}
      empty={t("rating.mine.empty.given")}
    >
      {(rating) => (
        <li
          key={rating.id}
          className="flex flex-col gap-2 py-4"
        >
          <div className="flex items-center gap-3">
            <PersonAvatar
              name={rating.ratedUser.name}
              size="md"
            />
            <div className="flex min-w-0 flex-1 flex-col">
              <Link
                to="/profile/$userId"
                params={{ userId: rating.ratedUser.id }}
                className="truncate typo-label-lg text-foreground underline-offset-4 hover:underline"
              >
                {rating.ratedUser.name}
              </Link>
              <EventAndDay
                event={rating.event}
                createdAt={rating.createdAt}
                prefix={t(
                  rating.direction === "TO_ORGANIZER"
                    ? "rating.mine.given.toOrganizer"
                    : "rating.mine.given.toParticipant",
                )}
              />
            </div>
            <Stars stars={rating.stars} />
          </div>
          <Comment text={rating.comment} />
          <StatusBadge
            status={rating.isRevealed ? "neutral" : "pending"}
            className="self-start"
          >
            {t(rating.isRevealed ? "rating.mine.given.revealed" : "rating.mine.given.hidden")}
          </StatusBadge>
        </li>
      )}
    </ListBody>
  )
}
