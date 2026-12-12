import { useTranslation } from "react-i18next"

import type { EventRatingState, RatingInput } from "@/features/rating/api/ratingSchemas"
import { OrganizerSection } from "@/features/rating/components/EventRatingsView/OrganizerSection"
import { ParticipantsSection } from "@/features/rating/components/EventRatingsView/ParticipantsSection"

type EventRatingsViewProps = {
  state: EventRatingState
  /** Sends the rating of the organizer (#234). Throws when it is not saved. */
  onRateOrganizer: (input: RatingInput) => Promise<void>
  isRatingOrganizer?: boolean
  /** Why the last try was not saved, in the person's language. */
  organizerRatingError?: string | null
  /** The main organizer rates one participant (#235). Throws when it is not saved. */
  onRateParticipant?: (participantId: string, input: RatingInput) => Promise<void>
  /** After the organizer sent ratings: the page reads again what is saved. */
  onParticipantsRated?: () => Promise<unknown>
}

type Phase = "open" | "notYet" | "closed" | "unavailable"

// Where the rating period stands, read from why the targets may not be rated.
const phaseOf = (state: EventRatingState): Phase => {
  const violations = [state.organizer, ...state.participants].flatMap((target) =>
    target ? target.violations : [],
  )
  if (violations.includes("RATING_CLOSED")) return "closed"
  if (violations.includes("EVENT_NOT_OVER")) return "notYet"
  if (
    violations.some((violation) =>
      ["EVENT_CANCELLED", "EVENT_NOT_HELD", "EVENT_HIDDEN", "EVENT_PRIVATE"].includes(violation),
    )
  ) {
    return "unavailable"
  }
  return "open"
}

/**
 * #236: the ratings of one event, as the signed-in person sees them: until
 * when, and whom they may rate, with what they gave. A participant rates the
 * organizer right here (#234), the main organizer the participants (#235).
 */
export function EventRatingsView({
  state,
  onRateOrganizer,
  isRatingOrganizer = false,
  organizerRatingError = null,
  onRateParticipant = () => Promise.resolve(),
  onParticipantsRated = () => Promise.resolve(),
}: EventRatingsViewProps) {
  const { t, i18n } = useTranslation()
  const deadline = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: "long",
    timeStyle: "short",
  }).format(state.deadline)
  const phase = phaseOf(state)
  const hasTargets = state.organizer !== null || state.participants.length > 0

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="typo-label text-muted-foreground">{t("rating.page.eyebrow")}</p>
        <h1 className="typo-h1 text-balance break-words text-foreground">{state.event.title}</h1>
        <p className="typo-body text-foreground">{t(`rating.page.phase.${phase}`, { deadline })}</p>
        {hasTargets && phase === "open" ? (
          <p className="typo-small text-muted-foreground">{t("rating.page.revealNote")}</p>
        ) : null}
      </div>

      {hasTargets ? null : (
        <p className="typo-body text-muted-foreground">{t("rating.page.empty")}</p>
      )}

      {state.organizer ? (
        <OrganizerSection
          organizer={state.organizer}
          isOpen={phase === "open"}
          onRate={onRateOrganizer}
          isRating={isRatingOrganizer}
          error={organizerRatingError}
        />
      ) : null}

      {state.participants.length > 0 ? (
        <ParticipantsSection
          participants={state.participants}
          isOpen={phase === "open"}
          deadline={deadline}
          onRate={onRateParticipant}
          onSent={onParticipantsRated}
        />
      ) : null}
    </div>
  )
}
