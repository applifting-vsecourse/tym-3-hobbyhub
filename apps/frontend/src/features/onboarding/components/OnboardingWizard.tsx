import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { AVATAR_KINDS, type AvatarKind } from "@/components/hobbyhub/profile/ActivityAvatar"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { onboardingQueryOptions } from "@/features/onboarding/api/onboardingQueryOptions"
import type { ActivityOption, Onboarding } from "@/features/onboarding/api/onboardingSchemas"
import { ActivitiesStep } from "@/features/onboarding/components/ActivitiesStep"
import { LocationStep } from "@/features/onboarding/components/LocationStep"
import { OnboardingFrame } from "@/features/onboarding/components/OnboardingFrame"
import { ProfileStep } from "@/features/onboarding/components/ProfileStep"
import {
  useFinishOnboarding,
  useSaveActivities,
  useSaveLocation,
  useSaveProfile,
  useSkipOnboarding,
  useSkipStep,
} from "@/features/onboarding/hooks/useOnboardingMutations"
import { ONBOARDING_STEPS, SCREEN_COUNT } from "@/features/onboarding/lib/onboardingLimits"

type OnboardingWizardProps = {
  activities: ActivityOption[]
  isLoadingActivities: boolean
  activitiesError: Error | null
  onReloadActivities: () => void
  /** Display name of an activity; the activity feature owns the translation. */
  activityLabel: (activity: ActivityOption) => string
  /** The wizard was opened from a page to return to, e.g. an event. */
  isReturningToEvent: boolean
  /** Leaves the wizard: through its last step, or with "Přeskočit vše". */
  onLeave: (how: "finished" | "skipped") => void | Promise<void>
}

/**
 * The screen to open at. An interrupted wizard resumes at the first step not
 * done; one that ended with something skipped opens at the first thing the
 * profile still lacks, but never beyond the steps the server lets in.
 */
function firstOpenScreen({ stepsDone, completedAt, interests, address }: Onboarding): number {
  const reachable = Math.min(stepsDone + 1, SCREEN_COUNT)
  if (completedAt === null) return reachable
  const missing = interests.length === 0 ? 1 : address === null ? 2 : SCREEN_COUNT
  return Math.min(missing, reachable)
}

const randomAvatar = (): AvatarKind =>
  AVATAR_KINDS[Math.floor(Math.random() * AVATAR_KINDS.length)] ?? AVATAR_KINDS[0]!

/**
 * The onboarding wizard: activities, where the person lives and how far they
 * travel, picture and bio. Each step is saved when confirmed, so a closed tab
 * resumes at the first open step; any step or the whole wizard can be skipped.
 */
export function OnboardingWizard({
  activities,
  isLoadingActivities,
  activitiesError,
  onReloadActivities,
  activityLabel,
  isReturningToEvent,
  onLeave,
}: OnboardingWizardProps) {
  const { t } = useTranslation()
  const onboardingQuery = useQuery(onboardingQueryOptions())

  const saveActivities = useSaveActivities()
  const saveLocation = useSaveLocation()
  const saveProfile = useSaveProfile()
  const skipStep = useSkipStep()
  const finish = useFinishOnboarding()
  const skipAll = useSkipOnboarding()

  const [screenOverride, setScreenOverride] = useState<number | null>(null)
  const [isWorking, setIsWorking] = useState(false)
  // Drawn once, here, so going back a step and forward again keeps it.
  const [suggestedAvatar] = useState(randomAvatar)
  // After the first move between screens focus follows the heading.
  const [hasMoved, setHasMoved] = useState(false)

  const onboarding = onboardingQuery.data
  const mutations = [saveActivities, saveLocation, saveProfile, skipStep, finish, skipAll]
  // The message comes from the state of the requests; a new request clears it.
  const hasSaveError = mutations.some((mutation) => mutation.isError)

  if (onboardingQuery.isPending) {
    return (
      <OnboardingFrame>
        <div className="flex justify-center py-16">
          <Loader
            variant="player"
            label={t("onboarding.loading")}
          />
        </div>
      </OnboardingFrame>
    )
  }

  if (!onboarding) {
    return (
      <OnboardingFrame>
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("onboarding.loadError")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void onboardingQuery.refetch()}
            >
              <RefreshCw className="size-4" />
              {t("onboarding.reload")}
            </Button>
          </AlertDescription>
        </Alert>
      </OnboardingFrame>
    )
  }

  const screen = screenOverride ?? firstOpenScreen(onboarding)
  const isLast = screen === SCREEN_COUNT

  const goTo = (target: number) => {
    setScreenOverride(target)
    setHasMoved(true)
    mutations.forEach((mutation) => mutation.reset())
  }
  // Past the last step the wizard ends.
  const afterStep = () => (isLast ? onLeave("finished") : goTo(screen + 1))

  // A failed save rejects, so the form knows the submit did not succeed and
  // keeps guarding its input; the step shows the error from the request state.
  const run = async (work: () => Promise<unknown>, onDone: () => void | Promise<void>) => {
    setIsWorking(true)
    try {
      await work()
      await onDone()
    } finally {
      setIsWorking(false)
    }
  }
  // Skipping is no form submit: nothing is waiting for the rejection.
  const settled = (promise: Promise<unknown>) => void promise.catch(() => undefined)

  const skipAllSteps = () =>
    run(
      () => skipAll.mutateAsync(),
      () => onLeave("skipped"),
    )
  // Saving or skipping the last step also finishes the wizard.
  const finishIfLast = async () => {
    if (isLast) await finish.mutateAsync()
  }
  const skipThisStep = () =>
    run(async () => {
      await skipStep.mutateAsync(ONBOARDING_STEPS[screen - 1]!)
      await finishIfLast()
    }, afterStep)

  const stepProps = {
    isLast,
    isReturningToEvent,
    isSaving: isWorking,
    hasSaveError,
    onSkip: () => settled(skipThisStep()),
    onSkipAll: () => settled(skipAllSteps()),
    onBack: screen > 1 ? () => goTo(screen - 1) : undefined,
    shouldFocusHeading: hasMoved,
  }

  if (screen === 1) {
    return (
      <ActivitiesStep
        {...stepProps}
        activities={activities}
        activityLabel={activityLabel}
        isLoadingActivities={isLoadingActivities}
        activitiesError={activitiesError}
        onReloadActivities={onReloadActivities}
        initial={onboarding.interests}
        onSubmit={(input) => run(() => saveActivities.mutateAsync(input), afterStep)}
      />
    )
  }
  if (screen === 2) {
    return (
      <LocationStep
        {...stepProps}
        initial={onboarding}
        onSubmit={(input) => run(() => saveLocation.mutateAsync(input), afterStep)}
      />
    )
  }
  return (
    <ProfileStep
      {...stepProps}
      initial={onboarding}
      suggestedAvatar={suggestedAvatar}
      onSubmit={(input) =>
        run(async () => {
          await saveProfile.mutateAsync(input)
          await finishIfLast()
        }, afterStep)
      }
    />
  )
}
