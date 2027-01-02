import { useCallback } from "react"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { Seo } from "@/components/Seo"

import { activityName } from "@/features/activity/activityName"
import { activitiesQueryOptions } from "@/features/activity/api/activitiesQueryOptions"
import { redirectTargetOutside } from "@/features/auth/lib/redirect"
import { requireSession } from "@/features/auth/lib/requireSession"
import { onboardingQueryOptions } from "@/features/onboarding/api/onboardingQueryOptions"
import { OnboardingWizard } from "@/features/onboarding/components/OnboardingWizard"

// `from` is the page to return to afterwards, e.g. the event the visitor
// wanted to join. It travels through the sign-up.
const onboardingSearchParamsSchema = z.object({
  from: z.string().optional(),
})

export const Route = createFileRoute("/onboarding/")({
  component: OnboardingPage,
  validateSearch: onboardingSearchParamsSchema,
  // Outside `_ProtectedPages`: the wizard has a frame of its own in place of
  // the app's navigation.
  loader: async ({ context, location }) => {
    await requireSession({ context, location })
    // Always asked afresh: what the cache holds may be another person's.
    const onboarding = await context.queryClient.fetchQuery({
      ...onboardingQueryOptions(),
      staleTime: 0,
    })
    // Done for good. A skipped one stays open for the profile's prompt.
    if (onboarding.completedAt && !onboarding.skipped) throw redirect({ to: ROUTES.events })
  },
})

function OnboardingPage() {
  const { from } = Route.useSearch()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const activities = useQuery(activitiesQueryOptions())
  // Where to go afterwards: the page the visitor came from, if it is one of ours
  // and not the onboarding itself (a sign-in that was sent here wraps it in `from`).
  const target = redirectTargetOutside(from, ROUTES.events, ROUTES.onboarding)
  const isReturningToEvent = target !== ROUTES.events
  // A stable function, so the picker's list of options is not rebuilt on every render.
  const activityLabel = useCallback(
    (activity: { name: string; icon: string }) => activityName(t, activity),
    [t],
  )

  return (
    <>
      <Seo title={t("onboarding.seoTitle")} />
      <OnboardingWizard
        activities={activities.data ?? []}
        isLoadingActivities={activities.isPending}
        activitiesError={activities.error}
        onReloadActivities={() => void activities.refetch()}
        activityLabel={activityLabel}
        isReturningToEvent={isReturningToEvent}
        onLeave={(how) =>
          // The wizard is done for good, so "back" must not lead into it.
          how === "finished" && !isReturningToEvent
            ? navigate({ to: ROUTES.onboardingEvents, replace: true })
            : navigate({ to: target })
        }
      />
    </>
  )
}
