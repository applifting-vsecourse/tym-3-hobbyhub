import { useId, useState } from "react"
import { Link } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { RatingStars } from "@/components/hobbyhub/rating/RatingStars"
import { StarRatingInput } from "@/components/hobbyhub/rating/StarRatingInput"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField, FormItem, FormMessage } from "@/components/ui/form"
import { DESKTOP_QUERY } from "@/hooks/useMediaQuery"
import { RATING_STARS_MAX } from "@/lib/ratingScore"
import { cn } from "@/lib/utils"

import type { RatingTarget } from "@/features/rating/api/ratingSchemas"
import type { FormValues } from "@/features/rating/components/RateParticipantsForm/formValues"
import { RatingCommentField } from "@/features/rating/components/RatingCommentField"
import {
  draftKey,
  EMPTY_DRAFT,
  isOpenTarget,
  LOW_STARS,
} from "@/features/rating/lib/participantDrafts"

/**
 * Phones only: once the on-screen keyboard is up, scrolls the comment so that
 * its `scroll-margin` keeps it clear of the bars fixed to the bottom. iOS
 * scrolls a focused field only just above the keyboard, where those bars sit.
 */
function keepAboveBottomBar(element: HTMLElement) {
  if (window.matchMedia(DESKTOP_QUERY).matches) return
  const scroll = () => element.scrollIntoView({ block: "nearest" })
  window.visualViewport?.addEventListener("resize", scroll, { once: true })
  window.setTimeout(scroll, 400)
}

export function ParticipantRow({
  target,
  isPrefilled,
  onStarsChosen,
  error,
  isDisabled,
  isRetrying,
  onRetry,
}: {
  target: RatingTarget
  /** The stars came from the prefill, not from the organizer. */
  isPrefilled: boolean
  /** The organizer chose the stars of this row. */
  onStarsChosen: () => void
  error: string | null
  isDisabled: boolean
  isRetrying: boolean
  onRetry: () => void
}) {
  const { t } = useTranslation()
  const labelId = useId()
  const name = `drafts.${draftKey(target.user.id)}` as const
  const draft = useWatch<FormValues, typeof name>({ name }) ?? EMPTY_DRAFT
  const [isCommentOpen, setIsCommentOpen] = useState(false)
  const { user, rating } = target
  const isOpen = isOpenTarget(target)
  const isLow = draft.stars !== null && draft.stars <= LOW_STARS
  const isCommentShown = isOpen && (isCommentOpen || isLow || draft.comment !== "")

  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 md:grid-cols-[auto_minmax(0,1fr)_auto]">
        <PersonAvatar
          name={user.name}
          size="md"
        />
        {/* What may come and go sits under the name, so the stars never move. */}
        <div className="flex min-w-0 flex-col">
          <Link
            to="/profile/$userId"
            params={{ userId: user.id }}
            className="truncate typo-label-lg text-foreground underline-offset-4 hover:underline"
          >
            {user.name}
          </Link>
          {isPrefilled ? (
            <span className="typo-caption text-muted-foreground">
              {t("rating.participants.prefilled")}
            </span>
          ) : null}
        </div>

        <div className="col-start-2 flex flex-wrap items-center gap-x-2 gap-y-1 md:col-start-3 md:row-start-1">
          {rating ? (
            <>
              <RatingStars stars={rating.stars} />
              <span className="sr-only">
                {t("rating.starsOf", { count: rating.stars, max: RATING_STARS_MAX })}
              </span>
            </>
          ) : isOpen ? (
            <>
              <span
                id={labelId}
                className="sr-only"
              >
                {t("rating.participants.starsLabel", { name: user.name })}
              </span>
              <FormField
                name={`${name}.stars`}
                render={({ field, fieldState }) => (
                  <FormItem className="gap-1">
                    <StarRatingInput
                      value={field.value as number | null}
                      onValueChange={(stars) => {
                        field.onChange(stars)
                        onStarsChosen()
                      }}
                      aria-labelledby={labelId}
                      aria-invalid={fieldState.invalid}
                      isDisabled={isDisabled}
                      // The star's circle is wider than the star: pull it to the name's edge.
                      className="-ml-2 md:-ml-1"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
              {/* Once the comment is open the button is hidden; beside the
                stars it keeps its room, so they stay in line with the rows. */}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                // Hidden but keeping its room beside the stars from `md`; on a
                // phone it has a line of its own, which would stay empty.
                className={cn("max-md:h-11", isCommentShown && "max-md:hidden md:invisible")}
                aria-hidden={isCommentShown || undefined}
                tabIndex={isCommentShown ? -1 : undefined}
                disabled={isDisabled}
                onClick={() => setIsCommentOpen(true)}
              >
                <Plus aria-hidden="true" />
                {t("rating.participants.addComment")} <span className="sr-only">{user.name}</span>
              </Button>
            </>
          ) : (
            <span className="typo-small text-muted-foreground">{t("rating.page.notRated")}</span>
          )}
        </div>
      </div>

      {rating?.comment ? (
        <p className="max-w-prose typo-body break-words whitespace-pre-line text-muted-foreground">
          {rating.comment}
        </p>
      ) : null}

      {isCommentShown ? (
        // On a phone the bar to send stays fixed at the bottom, over the
        // on-screen keyboard on iOS: the field, with its counter, is scrolled
        // to sit above the bar and the BottomNav.
        <div
          className="scroll-mb-[calc(var(--bottom-nav-height,0px)+6rem)]"
          onFocus={(event) => keepAboveBottomBar(event.currentTarget)}
        >
          <RatingCommentField<FormValues>
            name={`${name}.comment`}
            rows={3}
            placeholder={isLow ? t("rating.participants.whyPlaceholder") : undefined}
            isDisabled={isDisabled}
          />
        </div>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              disabled={isDisabled}
              onClick={onRetry}
            >
              {isRetrying ? t("rating.form.submitting") : t("rating.page.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
    </li>
  )
}
