import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute, Link, useLocation, useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"
import { EmailNotVerifiedError } from "@/lib/emailNotVerified"

import { activityName } from "@/features/activity/activityName"
import { activitiesQueryOptions } from "@/features/activity/api/activitiesQueryOptions"
import { VerifyEmailSheet } from "@/features/auth/components/VerifyEmailSheet"
import { PremiumRequiredError } from "@/features/event/api/createEvent"
import type { EventFormInput } from "@/features/event/api/eventSchemas"
import { EventForm } from "@/features/event/components/EventForm"
import { useCreateEvent } from "@/features/event/hooks/useCreateEvent"
import { myGroupsQueryOptions } from "@/features/group/api/groupListQueryOptions"
import { hasGroupAdminRights } from "@/features/group/api/groupSchemas"
import { PrivateEventOffer } from "@/features/premium/components/PremiumFeatureOffers"
import { useIsPremium } from "@/features/premium/hooks/usePremium"
import {
  clearPremiumReturn,
  hasPaid,
  peekPremiumReturn,
} from "@/features/premium/lib/premiumReturn"

// #304: "Vypsat akci skupiny" on a group's page starts with that group.
const newEventSearchSchema = z.object({
  groupId: z.string().min(1).optional().catch(undefined),
})

export const Route = createFileRoute("/_ProtectedPages/events/new")({
  component: NewEventPage,
  validateSearch: newEventSearchSchema,
})

function NewEventPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const activitiesQuery = useQuery(activitiesQueryOptions())
  const createEvent = useCreateEvent()
  const { groupId: initialGroupId } = Route.useSearch()
  // #304, ADR-0045: the active groups the organizer founded or administers.
  const myGroupsQuery = useQuery(myGroupsQueryOptions())
  const managedGroups = useMemo(
    () =>
      (myGroupsQuery.data ?? [])
        .filter((group) => group.status === "ACTIVE" && hasGroupAdminRights(group.myRole))
        .map((group) => ({ id: group.id, name: group.name })),
    [myGroupsQuery.data],
  )
  // #301: a private event is a premium feature. Without premium the form
  // offers premium in its place (#303).
  const isPremium = useIsPremium()
  // #303: back from paying for premium with the event as it was typed; made
  // private when the payment went through.
  const href = useLocation({ select: (location) => location.href })
  const [premiumReturn] = useState(() => peekPremiumReturn(href, "private"))
  const [restoredDraft] = useState(() =>
    premiumReturn
      ? { values: premiumReturn.draft, isPrivate: hasPaid(premiumReturn.outcome) }
      : undefined,
  )
  useEffect(() => {
    if (!premiumReturn) return
    clearPremiumReturn()
    // One toast however often the effect runs (StrictMode).
    const id = "premium-return"
    if (hasPaid(premiumReturn.outcome)) {
      toast.success(t("events.privateEvent.offerReturned"), { id })
    } else toast.error(t("events.privateEvent.offerKept"), { id })
  }, [premiumReturn, t])
  const [isVerifySheetOpen, setIsVerifySheetOpen] = useState(false)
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
  // #218: the form also says the kind of venue, for an edit; a new event is
  // always at a place, and the API refuses the field.
  const handleSubmit = async ({ venueType: _venueType, ...input }: EventFormInput) => {
    let event
    try {
      event = await createEvent.mutateAsync(input)
    } catch (error) {
      // F-03.2: not an error of the form but a missing step, which the sheet explains.
      if (error instanceof EmailNotVerifiedError) setIsVerifySheetOpen(true)
      throw error
    }
    toast.success(t("events.form.created"))
    // #298: offer topping the new event right away, if it can be topped: the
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
        <EventForm
          activities={activityOptions}
          isActivitiesLoading={activitiesQuery.isPending}
          isActivitiesError={activitiesQuery.isError}
          onRetryActivities={() => void activitiesQuery.refetch()}
          isSubmitting={createEvent.isPending}
          errorMessage={
            createEvent.isError && !(createEvent.error instanceof EmailNotVerifiedError)
              ? t(
                  createEvent.error instanceof PremiumRequiredError
                    ? "events.form.premiumRequired"
                    : "events.form.createFailed",
                )
              : null
          }
          onSubmit={handleSubmit}
          canBePrivate={isPremium}
          privateEventOffer={(props) => <PrivateEventOffer {...props} />}
          restoredDraft={restoredDraft}
          managedGroups={managedGroups}
          initialGroupId={initialGroupId}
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
      </section>
    </>
  )
}
