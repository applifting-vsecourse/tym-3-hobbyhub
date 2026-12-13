import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"

import type { RatingInput, RatingTarget } from "@/features/rating/api/ratingSchemas"
import { TargetRow } from "@/features/rating/components/EventRatingsView/TargetRow"
import { RatingForm } from "@/features/rating/components/RatingForm"

/**
 * #234: the organizer as a participant rates them. The form while they may,
 * then what they sent: a rating is final, so there is nothing to edit.
 */
export function OrganizerSection({
  organizer,
  isOpen,
  onRate,
  isRating,
  error,
}: {
  organizer: RatingTarget
  /** The rating period is on. */
  isOpen: boolean
  onRate: (input: RatingInput) => Promise<void>
  isRating: boolean
  error: string | null
}) {
  const { t } = useTranslation()
  const { rating } = organizer
  const canRate = rating === null && organizer.violations.length === 0

  return (
    <section className="flex flex-col gap-3 border-t border-border pt-6">
      <h2 className="typo-h3 text-foreground">{t("rating.page.organizer")}</h2>
      <ul className="flex flex-col">
        <TargetRow target={organizer} />
      </ul>
      {/* A refusal changes what the page shows (the period ended, the rating
        is there already), so the form may be gone: the reason stays. */}
      {error && !canRate ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {rating?.comment ? (
        <div className="flex flex-col gap-1">
          <p className="typo-label text-muted-foreground">{t("rating.page.yourComment")}</p>
          <p className="max-w-prose typo-body break-words whitespace-pre-line text-foreground">
            {rating.comment}
          </p>
        </div>
      ) : null}
      {rating && isOpen ? (
        <p
          role="status"
          className="typo-small text-muted-foreground"
        >
          {t("rating.page.sent")}
        </p>
      ) : null}
      {canRate ? (
        <RatingForm
          starsLabel={t("rating.page.organizerStarsLabel")}
          isPending={isRating}
          errorMessage={error}
          onSubmit={onRate}
          className="pt-3"
        />
      ) : null}
    </section>
  )
}
