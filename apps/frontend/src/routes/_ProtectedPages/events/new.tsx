import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import type { TFunction } from "i18next"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"
import { EmailNotVerifiedError } from "@/lib/emailNotVerified"

import { activityName } from "@/features/activity/activityName"
import { activitiesQueryOptions } from "@/features/activity/api/activitiesQueryOptions"
import { VerifyEmailSheet } from "@/features/auth/components/VerifyEmailSheet"
import { EventLimitError, PremiumRequiredError } from "@/features/event/api/createEvent"
import type { EventFormInput } from "@/features/event/api/eventSchemas"
import { EventForm } from "@/features/event/components/form/EventForm"
import type { RestoredDraft } from "@/features/event/components/form/EventForm/useRestoredDraft"
import { useCreateEvent } from "@/features/event/hooks/useCreateEvent"
import { newEventSearchSchema } from "@/features/event/lib/eventsSearch"
import { EventLimitOffer } from "@/features/premium/components/limits/EventLimitOffer"
import { PrivateEventOffer } from "@/features/premium/components/offers/PrivateEventOffer"
import { useIsPremium } from "@/features/premium/hooks/usePremium"
import { usePremiumDraftReturn } from "@/features/premium/hooks/usePremiumDraftReturn"

import { RepeatedEventGate } from "./-new/RepeatedEventGate"

export const Route = createFileRoute("/_ProtectedPages/events/new")({
  validateSearch: newEventSearchSchema,
  component: NewEventPage,
})

/** What stays over the form after a failed publishing; null when there is nothing to say. */
function createErrorText(t: TFunction, error: Error | null) {
  // The sheet about the missing step says it all.
  if (error === null || error instanceof EmailNotVerifiedError) return null
  if (error instanceof PremiumRequiredError) return t("events.form.premiumRequired")
  // Still there once the offer of premium is closed.
  if (error instanceof EventLimitError) {
    return t("events.form.limitReached", { count: error.limit })
  }
  return t("events.form.createFailed")
}

function NewEventPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { date, repeat } = Route.useSearch()
  const activitiesQuery = useQuery(activitiesQueryOptions())
  const createEvent = useCreateEvent()
  // A private event is a premium feature. Without premium the form
  // offers premium in its place.
  const isPremium = useIsPremium()
  // Back from paying for premium with the event as it was typed; made
  // private when that is what the payment was for and it went through.
  const premiumReturn = usePremiumDraftReturn(
    {
      private: t("events.privateEvent.offerReturned"),
      events: t("premium.limits.events.returned"),
    },
    t("events.privateEvent.offerKept"),
  )
  const [restoredDraft] = useState<RestoredDraft | undefined>(() =>
    premiumReturn
      ? {
          values: premiumReturn.draft,
          isPrivate: premiumReturn.feature === "private" && premiumReturn.hasPaid,
          step: premiumReturn.feature === "private" ? "who" : "details",
        }
      : undefined,
  )
  const [isVerifySheetOpen, setIsVerifySheetOpen] = useState(false)
  const [isLimitOfferOpen, setIsLimitOfferOpen] = useState(false)
  const limitError = createEvent.error instanceof EventLimitError ? createEvent.error : null
  const refused = createEvent.variables
  const activityOptions = useMemo(
    () =>
      (activitiesQuery.data ?? []).map((activity) => ({
        id: activity.id,
        label: activityName(t, activity),
        icon: activity.icon,
        category: activity.category,
        defaultMinParticipants: activity.defaultMinParticipants,
        defaultMaxParticipants: activity.defaultMaxParticipants,
      })),
    [activitiesQuery.data, t],
  )

  // A failed save throws on purpose: the form then keeps guarding the typed
  // values, and the message comes from the mutation state below.
  // The form also says the kind of venue, for an edit; a new event is
  // always at a place, and the API refuses the field.
  const handleSubmit = async ({ venueType: _venueType, ...input }: EventFormInput) => {
    let event
    try {
      event = await createEvent.mutateAsync(input)
    } catch (error) {
      // Not an error of the form but a missing step, which a sheet explains.
      if (error instanceof EmailNotVerifiedError) setIsVerifySheetOpen(true)
      if (error instanceof EventLimitError) setIsLimitOfferOpen(true)
      throw error
    }
    toast.success(t("events.form.created"))
    // Offer topping the new event right away, if it can be topped: the
    // detail shows the offer only for a published public event, and nothing
    // else would take the flag out of the address.
    const isToppable = event.status === "PUBLISHED" && event.visibility === "PUBLIC"
    await navigate({
      to: "/events/$eventId",
      params: { eventId: event.id },
      search: isToppable ? { top: true } : {},
    })
  }

  return (
    <>
      <Seo title={t("events.form.title")} />
      <section className="mx-auto w-full max-w-column-4xl px-page py-6 md:py-12">
        <VerifyEmailSheet
          isOpen={isVerifySheetOpen}
          onOpenChange={setIsVerifySheetOpen}
        />
        <RepeatedEventGate eventId={repeat}>
          {(repeated) => (
            <EventForm
              // The values are taken over once, when the form opens.
              key={repeated?.id}
              repeated={repeated}
              activities={activityOptions}
              isActivitiesLoading={activitiesQuery.isPending}
              isActivitiesError={activitiesQuery.isError}
              onRetryActivities={() => void activitiesQuery.refetch()}
              isSubmitting={createEvent.isPending}
              errorMessage={createErrorText(t, createEvent.error)}
              onSubmit={handleSubmit}
              canBePrivate={isPremium}
              privateEventOffer={(props) => <PrivateEventOffer {...props} />}
              limitOffer={(draft) => (
                <EventLimitOffer
                  {...draft}
                  isOpen={isLimitOfferOpen}
                  onOpenChange={setIsLimitOfferOpen}
                  limit={limitError?.limit ?? 0}
                  events={limitError?.events ?? []}
                  refused={refused && { title: refused.title, startAt: new Date(refused.startAt) }}
                />
              )}
              restoredDraft={restoredDraft}
              startDate={date}
              backLink={
                <BackLink
                  to={ROUTES.home}
                  label={t("events.back")}
                />
              }
              cancelAction={
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="w-full"
                >
                  <Link to={ROUTES.home}>{t("events.form.cancel")}</Link>
                </Button>
              }
            />
          )}
        </RepeatedEventGate>
      </section>
    </>
  )
}
