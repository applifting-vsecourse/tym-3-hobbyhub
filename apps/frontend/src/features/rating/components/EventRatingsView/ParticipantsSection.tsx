import { useId } from "react"
import { useTranslation } from "react-i18next"

import { ScrollToTopButton } from "@/components/hobbyhub/navigation/ScrollToTopButton"

import type { RatingInput, RatingTarget } from "@/features/rating/api/ratingSchemas"
import { TargetRow } from "@/features/rating/components/EventRatingsView/TargetRow"
import { RateParticipantsForm } from "@/features/rating/components/RateParticipantsForm"
import { isOpenTarget, progressOf } from "@/features/rating/lib/participantDrafts"

/**
 * #235: the main organizer and the participants. While the period is on and
 * someone is left, the list to rate them; otherwise what they gave. How far
 * along they are, and the way back up, stay in sight either way.
 */
export function ParticipantsSection({
  participants,
  isOpen,
  deadline,
  onRate,
  onSent,
}: {
  participants: RatingTarget[]
  /** The rating period is on. */
  isOpen: boolean
  deadline: string
  onRate: (participantId: string, input: RatingInput) => Promise<void>
  onSent: () => Promise<unknown>
}) {
  const { t } = useTranslation()
  const { rated, total } = progressOf(participants)
  const isLeft = participants.some(isOpenTarget)
  const sectionId = useId()

  return (
    // The way up from a long list brings the section back under the sticky
    // header (h-14, md:h-16), its heading first, and takes focus there.
    <section
      id={sectionId}
      tabIndex={-1}
      aria-labelledby={`${sectionId}-title`}
      className="flex scroll-mt-14 flex-col gap-3 border-t border-border pt-6 outline-none md:scroll-mt-16"
    >
      <h2
        id={`${sectionId}-title`}
        className="typo-h3 text-foreground"
      >
        {t("rating.page.participants")}
      </h2>
      {/* Under the sticky header (h-14, md:h-16), so it stays in sight, with
        the way back up from far down a long list. It stays once everyone is
        rated or the period is over, without the deadline, which no longer
        applies: the list is just as long then. */}
      <div className="sticky top-14 z-20 flex items-center justify-between gap-3 bg-background py-1 md:top-16">
        <p
          role="status"
          className="typo-label text-foreground"
        >
          {t("rating.participants.progress", { rated, total })}
          {isOpen && isLeft ? (
            <span className="text-muted-foreground">
              {" · "}
              {t("rating.participants.until", { deadline })}
            </span>
          ) : null}
        </p>
        <ScrollToTopButton
          targetId={sectionId}
          className="-mr-2 md:mr-0"
        />
      </div>
      {isOpen && isLeft ? (
        <RateParticipantsForm
          participants={participants}
          deadline={deadline}
          onRate={onRate}
          onSent={onSent}
        />
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {participants.map((target) => (
            <TargetRow
              key={target.user.id}
              target={target}
              isCommentShown
            />
          ))}
        </ul>
      )}
      {isOpen && !isLeft ? (
        <p
          role="status"
          className="typo-body text-foreground"
        >
          {t("rating.participants.done", { deadline })}
        </p>
      ) : null}
    </section>
  )
}
