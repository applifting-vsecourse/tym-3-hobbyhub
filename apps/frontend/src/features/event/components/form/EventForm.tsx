import { useMemo, type ReactNode } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { AppForm } from "@/components/form/AppForm"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery"
import { useRevalidateOnLanguageChange } from "@/hooks/useRevalidateOnLanguageChange"

import type { Event, EventFormInput } from "@/features/event/api/eventSchemas"
import { EventFormSections } from "@/features/event/components/form/EventForm/EventFormSections"
import { EventFormSteps } from "@/features/event/components/form/EventForm/EventFormSteps"
import { EventFormWizard } from "@/features/event/components/form/EventForm/EventFormWizard"
import { useEventFormSteps } from "@/features/event/components/form/EventForm/useEventFormSteps"
import { useOpenSections } from "@/features/event/components/form/EventForm/useOpenSections"
import {
  useRestoredDraft,
  type RestoredDraft,
} from "@/features/event/components/form/EventForm/useRestoredDraft"
import type { PrivateEventOfferSlot } from "@/features/event/components/form/EventVisibilityField"
import { createSchema, type EventFormValues } from "@/features/event/lib/eventFormSchema"
import {
  defaultValues,
  toInput,
  valuesOfEvent,
  valuesOfRepeated,
  withPosition,
  type ActivityOption,
} from "@/features/event/lib/eventFormValues"

type EventFormProps = {
  /** Already translated; the form sorts them by label. */
  readonly activities: ActivityOption[]
  readonly isActivitiesLoading: boolean
  readonly isActivitiesError: boolean
  readonly onRetryActivities: () => void
  readonly isSubmitting: boolean
  readonly errorMessage?: string | null
  readonly onSubmit: (values: EventFormInput) => void | Promise<void>
  /** Offers a private event; only with premium, the server decides again. */
  readonly canBePrivate?: boolean
  /** The offer of premium in its place, brought by the page. */
  readonly privateEventOffer?: PrivateEventOfferSlot
  /** The event being edited; without it the form creates a new one. */
  readonly event?: Event
  /** The past event a new one is filled in after; everything but its day. */
  readonly repeated?: Event
  /** Round back button of the first phone step (a link to the previous page). */
  readonly backLink?: ReactNode
  /** "Zrušit" on a computer (a link to the previous page). */
  readonly cancelAction?: ReactNode
  /** Overridable for tests. */
  readonly now?: () => Date
  /**
   * The new event as it was typed before leaving to pay for premium,
   * and whether it is to be private now that premium is paid.
   */
  readonly restoredDraft?: RestoredDraft
  /**
   * The offer of premium for when the server refuses one more event, brought by
   * the page; the typed event goes along to the payment and back.
   */
  readonly limitOffer?: (draft: { getDraft: () => unknown; onLeave: () => void }) => ReactNode
  /** The day a new event starts with (YYYY-MM-DD), chosen before the form opened. */
  readonly startDate?: string
}

const realNow = () => new Date()

export function EventForm({
  activities,
  isActivitiesLoading,
  isActivitiesError,
  onRetryActivities,
  isSubmitting,
  errorMessage,
  onSubmit,
  canBePrivate = false,
  privateEventOffer,
  event,
  repeated,
  backLink,
  cancelAction,
  now = realNow,
  restoredDraft,
  limitOffer,
  startDate,
}: EventFormProps) {
  const { t, i18n } = useTranslation()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const isEditing = event !== undefined
  const approvedCount = event?.approvedCount ?? 0
  const isOnline = event?.venueType === "ONLINE"
  const schema = useMemo(
    () => createSchema(t, now, approvedCount, isOnline),
    [t, now, approvedCount, isOnline],
  )
  const form = useForm<EventFormValues>({
    resolver: zodResolver(schema),
    defaultValues: event
      ? valuesOfEvent(event)
      : repeated
        ? valuesOfRepeated(repeated)
        : defaultValues(t, startDate),
  })
  const title = t(isEditing ? "events.form.editTitle" : "events.form.title")
  const submitLabel = t(isEditing ? "events.form.save" : "events.form.publish")
  useRevalidateOnLanguageChange(form)
  const steps = useEventFormSteps({
    form,
    isDesktop,
    isOnline,
    // Back from paying, on the step the organizer left from. A repeated event
    // is filled in but for its day, so it opens there.
    initialStep: restoredDraft?.step ?? (repeated ? "when" : undefined),
  })
  const sections = useOpenSections()
  // Who edits mostly changes one thing: on a computer the event stays on one page.
  const isInSections = isDesktop && isEditing
  useRestoredDraft(form, restoredDraft)

  const fieldProps = {
    activities,
    isActivitiesLoading,
    isActivitiesError,
    onRetryActivities,
    editedVisibility: event?.visibility,
    canBePrivate,
    privateEventOffer,
    repeated,
  }

  const error = errorMessage ? (
    <Alert variant="destructive">
      <AlertDescription>{errorMessage}</AlertDescription>
    </Alert>
  ) : null

  const layoutProps = { title, error, fieldProps, isSubmitting, submitLabel }

  return (
    <AppForm
      form={form}
      onSubmit={async (values) => onSubmit(toInput(await withPosition(values, i18n.language)))}
      onInvalid={isInSections ? sections.showBrokenSections : steps.showFirstBrokenStep}
      // Enter on a step moves on; only the last step publishes.
      onBeforeSubmit={() => {
        if (isInSections || steps.isLastStep) return false
        void steps.goNext()
        return true
      }}
    >
      {isInSections ? (
        <EventFormSections
          {...layoutProps}
          approvedCount={approvedCount}
          sections={sections}
          cancelAction={cancelAction}
        />
      ) : isDesktop ? (
        <EventFormSteps
          {...layoutProps}
          steps={steps}
          cancelAction={cancelAction}
        />
      ) : (
        <EventFormWizard
          {...layoutProps}
          approvedCount={approvedCount}
          steps={steps}
          backLink={backLink}
        />
      )}
      {limitOffer?.({
        getDraft: () => form.getValues(),
        // Leaving for the gateway loses nothing, so the form does not ask.
        onLeave: () => form.reset(form.getValues()),
      })}
    </AppForm>
  )
}
