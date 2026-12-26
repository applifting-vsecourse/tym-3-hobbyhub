import { useEffect, useId, useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { useForm, useFormState, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { FloatingActionBar } from "@/components/form/FloatingActionBar"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"
import { RATING_STARS_MAX } from "@/lib/ratingScore"

import {
  RATING_COMMENT_MAX_LENGTH,
  type RatingInput,
  type RatingTarget,
} from "@/features/rating/api/ratingSchemas"
import type { FormValues } from "@/features/rating/components/RateParticipantsForm/formValues"
import { ParticipantRow } from "@/features/rating/components/RateParticipantsForm/ParticipantRow"
import { RatingsReview } from "@/features/rating/components/RateParticipantsForm/RatingsReview"
import {
  clearPrefill,
  draftKey,
  EMPTY_DRAFT,
  emptyDrafts,
  isOpenTarget,
  prefill,
  readyRatings,
  type ReadyRating,
} from "@/features/rating/lib/participantDrafts"
import { charCount } from "@/features/rating/lib/ratingComment"
import { ratingErrorMessage } from "@/features/rating/lib/ratingRefusal"
import { sendEach } from "@/features/rating/lib/sendRatings"

// Built per render so validation messages follow the current language.
const createSchema = (t: TFunction) =>
  z.object({
    drafts: z.record(
      z.string(),
      z
        .object({
          stars: z.number().int().min(1).max(RATING_STARS_MAX).nullable(),
          comment: z.string().refine((comment) => charCount(comment) <= RATING_COMMENT_MAX_LENGTH, {
            message: t("rating.form.commentTooLong", { max: RATING_COMMENT_MAX_LENGTH }),
          }),
        })
        // A comment goes only with stars: alone it would be lost on sending.
        .refine((draft) => draft.stars !== null || draft.comment.trim() === "", {
          path: ["stars"],
          message: t("rating.participants.commentWithoutStars"),
        }),
    ),
  })

type RateParticipantsFormProps = {
  /** Everyone the main organizer rates at the event, rated or not, in roster order. */
  participants: RatingTarget[]
  /** The end of the rating period, formatted for the person. */
  deadline: string
  /** Sends one participant's rating. Throws when it is not saved. */
  onRate: (participantId: string, input: RatingInput) => Promise<void>
  /** After ratings went out: the page reads again what is saved. */
  onSent: () => Promise<unknown>
}

/**
 * The main organizer rates the participants from one list. Tapping the
 * stars only drafts; the drafts go out together after a review that says,
 * once, that a sent rating is final. Any part may go now and the rest later.
 * Five stars can be filled in for everyone left, and taken back, so a large
 * event takes a few taps and the exceptions by hand.
 * Each rating is sent on its own, so one refusal stops nothing else, and the
 * row says why. The drafts stay on this page only: the participant learns
 * nothing until the rating period ends.
 */
export function RateParticipantsForm({
  participants,
  deadline,
  onRate,
  onSent,
}: RateParticipantsFormProps) {
  const { t } = useTranslation()
  const formId = useId()
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { drafts: emptyDrafts(participants) },
  })
  const drafts = useWatch({ control: form.control, name: "drafts" })
  const { isSubmitting, isSubmitSuccessful } = useFormState({ control: form.control })
  const ready = readyRatings(participants, drafts)
  const openCount = participants.filter(isOpenTarget).length

  const [isReviewOpen, setIsReviewOpen] = useState(false)
  const [isNothingChosen, setIsNothingChosen] = useState(false)
  /** Why a row's last try was not saved, by participant. */
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
  const [retryingId, setRetryingId] = useState<string | null>(null)
  /** Whose stars the prefill put in, until the organizer changes them. */
  const [prefilledIds, setPrefilledIds] = useState<string[]>([])
  const canPrefill = participants.some(
    (target) => isOpenTarget(target) && drafts[draftKey(target.user.id)]?.stars == null,
  )

  const togglePrefill = () => {
    const current = form.getValues("drafts")
    if (prefilledIds.length > 0) {
      form.setValue("drafts", clearPrefill(current, prefilledIds), { shouldDirty: true })
      setPrefilledIds([])
      return
    }
    const filled = prefill(participants, current)
    form.setValue("drafts", filled.drafts, { shouldDirty: true })
    setPrefilledIds(filled.prefilledIds)
  }

  // A prefilled row the organizer touches is theirs: undoing the prefill
  // leaves it alone.
  const keepByHand = (userId: string) =>
    setPrefilledIds((ids) => (ids.includes(userId) ? ids.filter((id) => id !== userId) : ids))

  // Everything went out: start clean, so a draft begun now is guarded again
  // (a successful submit otherwise keeps the guard down).
  useEffect(() => {
    if (isSubmitSuccessful) form.reset(undefined, { keepDefaultValues: true })
  }, [form, isSubmitSuccessful])

  const send = ({ target, stars, comment }: ReadyRating) =>
    onRate(target.user.id, { stars, comment: comment || undefined })

  const openReview = async () => {
    setIsNothingChosen(false)
    if (!(await form.trigger(undefined, { shouldFocus: true }))) return
    if (ready.length === 0) {
      setIsNothingChosen(true)
      return
    }
    setIsReviewOpen(true)
  }

  const submit = async (values: FormValues) => {
    const toSend = readyRatings(participants, values.drafts)
    const failures = await sendEach(toSend, ({ target }) => target.user.id, send)
    const errors = Object.fromEntries(
      [...failures].map(([userId, error]) => [userId, ratingErrorMessage(t, error)]),
    )
    // What was saved leaves the drafts; what was not stays as it was typed.
    const next = { ...values.drafts }
    for (const { target } of toSend) {
      if (!(target.user.id in errors)) next[draftKey(target.user.id)] = EMPTY_DRAFT
    }
    form.reset({ drafts: next }, { keepDefaultValues: true })
    setRowErrors(errors)
    setPrefilledIds((ids) => ids.filter((id) => id in errors))
    setIsReviewOpen(false)
    await onSent()
    // A failed rating is still a draft: the submit did not succeed, so
    // leaving the page keeps asking first.
    if (failures.size > 0) throw new Error("Some ratings were not saved")
  }

  const retry = async (target: RatingTarget) => {
    const name = `drafts.${draftKey(target.user.id)}` as const
    if (!(await form.trigger(name, { shouldFocus: true }))) return
    const rating = readyRatings([target], form.getValues("drafts"))[0]
    if (!rating) return
    setRetryingId(target.user.id)
    try {
      await send(rating)
      form.resetField(name)
      setRowErrors(({ [target.user.id]: _sent, ...rest }) => rest)
      keepByHand(target.user.id)
    } catch (error) {
      setRowErrors((errors) => ({ ...errors, [target.user.id]: ratingErrorMessage(t, error) }))
    } finally {
      setRetryingId(null)
    }
    await onSent()
  }

  const isBusy = isSubmitting || retryingId !== null

  return (
    <AppForm
      id={formId}
      form={form}
      onSubmit={submit}
      // On a phone the bar is fixed over the end of the page: keep room for it.
      className="flex flex-col gap-4 max-md:pb-action-bar"
    >
      {prefilledIds.length > 0 || canPrefill ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start max-md:h-11"
          disabled={isBusy}
          onClick={togglePrefill}
        >
          {prefilledIds.length > 0
            ? t("rating.participants.undoPrefill")
            : t("rating.participants.prefill")}
        </Button>
      ) : null}

      <ul className="flex flex-col divide-y divide-border">
        {participants.map((target) => (
          <ParticipantRow
            key={target.user.id}
            target={target}
            isPrefilled={prefilledIds.includes(target.user.id)}
            onStarsChosen={() => keepByHand(target.user.id)}
            error={isOpenTarget(target) ? (rowErrors[target.user.id] ?? null) : null}
            isDisabled={isBusy}
            isRetrying={retryingId === target.user.id}
            onRetry={() => void retry(target)}
          />
        ))}
      </ul>

      {/* On phones fixed above the BottomNav (and under its raised "Přidat
        akci"), on larger screens stuck to the bottom of the window while the
        list is longer than it. It stays while a comment is typed: the
        comment scrolls above it instead (`keepAboveBottomBar`). */}
      <FloatingActionBar className="fixed inset-x-0 bottom-0 z-30 flex flex-col gap-2 border-t border-border bg-background px-page pt-3 pb-above-bottom-nav md:sticky md:inset-x-auto md:px-0 md:py-4">
        {isNothingChosen ? (
          <p
            role="alert"
            className="typo-small text-destructive-ink"
          >
            {t("rating.participants.nothingChosen")}
          </p>
        ) : null}
        <Button
          type="button"
          className="w-full md:w-auto md:self-start"
          disabled={isBusy}
          onClick={() => void openReview()}
        >
          {t("rating.participants.review", { count: ready.length })}
        </Button>
      </FloatingActionBar>

      <ResponsiveSheet
        isOpen={isReviewOpen}
        onOpenChange={(isOpen) => {
          if (!isSubmitting) setIsReviewOpen(isOpen)
        }}
        title={t("rating.participants.reviewTitle")}
        description={t("rating.participants.reviewFinal", { deadline })}
        footer={
          <>
            <Button
              type="submit"
              form={formId}
              className="w-full"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? t("rating.form.submitting")
                : t("rating.participants.send", { count: ready.length })}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={isSubmitting}
              onClick={() => setIsReviewOpen(false)}
            >
              {t("rating.participants.backToEdit")}
            </Button>
          </>
        }
      >
        <RatingsReview
          ready={ready}
          leftCount={openCount - ready.length}
          deadline={deadline}
        />
      </ResponsiveSheet>
    </AppForm>
  )
}
