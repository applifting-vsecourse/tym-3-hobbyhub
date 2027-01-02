import { useCallback } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useNow } from "@/hooks/useNow"
import { AddEventInvitation } from "@/routes/onboarding/-events/AddEventInvitation"
import { endingTextsOf } from "@/routes/onboarding/-events/endingTexts"
import { JoinableEvent } from "@/routes/onboarding/-events/JoinableEvent"

import { activityName } from "@/features/activity/activityName"
import { useSession } from "@/features/auth/hooks/useSession"
import { suggestedEventsQueryOptions } from "@/features/event/api/suggestedEventsQueryOptions"
import { onboardingQueryOptions } from "@/features/onboarding/api/onboardingQueryOptions"
import { ActionBar } from "@/features/onboarding/components/ActionBar"
import { OnboardingFrame } from "@/features/onboarding/components/OnboardingFrame"

/**
 * What the onboarding leads to: up to three events the person can join, by
 * what they have just said, each with the way to ask for a seat, and the way to
 * host one. It composes several features, so it lives with its route.
 */
export function OnboardingEnding() {
  const { t } = useTranslation()
  const { user } = useSession()
  const now = useNow()
  const onboarding = useQuery(onboardingQueryOptions())
  const suggestions = useQuery({
    ...suggestedEventsQueryOptions(user?.id ?? ""),
    enabled: user !== null,
    // The server offers only what the person did not ask for yet: read again,
    // the event they have just asked to join would vanish from under them.
    staleTime: Infinity,
  })
  const activityLabel = useCallback(
    (activity: { name: string; icon: string }) => activityName(t, activity),
    [t],
  )

  const allEvents = (variant: "default" | "outline") => (
    <Button
      asChild
      size="lg"
      variant={variant}
      className="w-full md:max-w-80"
    >
      <Link to={ROUTES.events}>{t("onboarding.end.all")}</Link>
    </Button>
  )

  // Only when there is nothing to show. Both are read again on the return to the
  // window, and a failure then must not take away the page, and with it the
  // message to an organizer somebody is in the middle of.
  if (onboarding.isLoadingError || suggestions.isLoadingError) {
    return (
      <OnboardingFrame>
        <h1 className="mb-8 text-center typo-h1 text-balance text-foreground md:typo-display">
          {t("onboarding.end.doneTitle")}
        </h1>
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("onboarding.end.loadError")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => {
                void onboarding.refetch()
                void suggestions.refetch()
              }}
            >
              <RefreshCw className="size-4" />
              {t("onboarding.reload")}
            </Button>
          </AlertDescription>
        </Alert>
        <ActionBar>{allEvents("default")}</ActionBar>
      </OnboardingFrame>
    )
  }

  if (!onboarding.data || !suggestions.data) {
    return (
      <OnboardingFrame>
        <div className="flex justify-center py-16">
          <Loader
            variant="player"
            label={t("onboarding.end.loading")}
          />
        </div>
      </OnboardingFrame>
    )
  }

  const { events } = suggestions.data
  const { title, description, invitation } = endingTextsOf(t, onboarding.data, suggestions.data)
  const isEmpty = events.length === 0

  return (
    <OnboardingFrame>
      <div className={isEmpty ? "my-auto py-8" : "mb-6"}>
        <h1 className="text-center typo-h1 text-balance text-foreground md:typo-display">
          {title}
        </h1>
        <p className="mt-2 text-center typo-body text-pretty text-muted-foreground">
          {description}
        </p>
      </div>
      {isEmpty ? null : (
        <div className="flex flex-col gap-4 pb-6">
          <h2 className="sr-only">{t("onboarding.end.list")}</h2>
          <ul>
            {user
              ? events.map((event) => (
                  <JoinableEvent
                    key={event.id}
                    event={event}
                    user={user}
                    activityLabel={activityLabel}
                    now={now}
                  />
                ))
              : null}
          </ul>
          <AddEventInvitation text={invitation} />
        </div>
      )}
      <ActionBar>
        {isEmpty ? (
          <>
            <Button
              asChild
              size="lg"
              className="w-full md:max-w-80"
            >
              <Link to={ROUTES.newEvent}>{t("onboarding.end.add")}</Link>
            </Button>
            {allEvents("outline")}
          </>
        ) : (
          allEvents("default")
        )}
      </ActionBar>
    </OnboardingFrame>
  )
}
