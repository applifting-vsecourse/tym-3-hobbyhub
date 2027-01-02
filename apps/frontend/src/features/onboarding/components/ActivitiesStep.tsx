import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { RefreshCw } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { ActivityChoices } from "@/components/hobbyhub/activity/ActivityChoices"
import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form"
import { useRevalidateOnLanguageChange } from "@/hooks/useRevalidateOnLanguageChange"

import {
  WIZARD_ACTIVITIES_MIN,
  type ActivityOption,
  type Onboarding,
  type SaveActivitiesInput,
} from "@/features/onboarding/api/onboardingSchemas"
import { OnboardingStepLayout } from "@/features/onboarding/components/OnboardingStepLayout"
import { SaveError } from "@/features/onboarding/components/SaveError"
import { StepActions } from "@/features/onboarding/components/StepActions"

// Built per render so validation messages follow the current language.
const createSchema = (t: TFunction) =>
  z.object({
    selection: z
      .array(z.object({ activityId: z.string(), levelId: z.string().nullable() }))
      .superRefine((selection, context) => {
        const missing = WIZARD_ACTIVITIES_MIN - selection.length
        if (missing <= 0) return
        context.addIssue({
          code: "custom",
          message: t("onboarding.activities.validation.missing", { count: missing }),
        })
      }),
  })

type ActivitiesFormValues = z.infer<ReturnType<typeof createSchema>>

type ActivitiesStepProps = {
  activities: ActivityOption[]
  /** Display name of an activity; the activity feature owns the translation. */
  activityLabel: (activity: ActivityOption) => string
  isLoadingActivities: boolean
  activitiesError: Error | null
  onReloadActivities: () => void
  initial: Onboarding["interests"]
  isLast: boolean
  isReturningToEvent: boolean
  isSaving: boolean
  hasSaveError: boolean
  onSubmit: (input: SaveActivitiesInput) => Promise<void>
  onSkip: () => void
  onSkipAll: () => void
  onBack?: () => void
  shouldFocusHeading?: boolean
}

export function ActivitiesStep({
  activities,
  activityLabel,
  isLoadingActivities,
  activitiesError,
  onReloadActivities,
  initial,
  isLast,
  isReturningToEvent,
  isSaving,
  hasSaveError,
  onSubmit,
  onSkip,
  onSkipAll,
  onBack,
  shouldFocusHeading,
}: ActivitiesStepProps) {
  const { t } = useTranslation()
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<ActivitiesFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      selection: initial.map((interest) => ({
        activityId: interest.activity.id,
        levelId: interest.level?.id ?? null,
      })),
    },
  })
  const selection = useWatch({ control: form.control, name: "selection" })
  // Without the list nobody could pick enough, so the way on passes the step.
  const isPassable =
    !isLoadingActivities &&
    activities.length < WIZARD_ACTIVITIES_MIN &&
    selection.length < WIZARD_ACTIVITIES_MIN
  // The level is not asked here; one saved in the profile goes back with its activity.
  const savedLevelOf = (id: string) =>
    initial.find((interest) => interest.activity.id === id)?.level?.id ?? null

  useRevalidateOnLanguageChange(form)

  // Whatever was half-done is dropped, so leaving does not ask about it.
  const leaveWith = (action: () => void) => () => {
    form.reset()
    action()
  }

  const submit = async ({ selection }: ActivitiesFormValues) =>
    onSubmit({
      items: selection.map((item) => ({
        activityId: item.activityId,
        levelId: item.levelId,
      })),
    })

  return (
    <OnboardingStepLayout
      screen={1}
      title={t("onboarding.activities.title")}
      description={t("onboarding.activities.description", { count: WIZARD_ACTIVITIES_MIN })}
      onSkipAll={leaveWith(onSkipAll)}
      isBusy={isSaving}
      shouldFocusHeading={shouldFocusHeading}
    >
      <AppForm
        form={form}
        onSubmit={submit}
        className="flex flex-1 flex-col gap-6"
      >
        <SaveError isVisible={hasSaveError} />

        {isLoadingActivities ? (
          <div className="flex justify-center py-8">
            <Loader
              variant="player"
              label={t("onboarding.activities.loading")}
            />
          </div>
        ) : activitiesError ? (
          <Alert variant="destructive">
            <AlertDescription className="flex items-center justify-between gap-3">
              <span>{t("onboarding.activities.loadError")}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="max-md:h-11"
                onClick={onReloadActivities}
              >
                <RefreshCw className="size-4" />
                {t("onboarding.reload")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : activities.length === 0 ? (
          <p className="typo-body text-muted-foreground">{t("onboarding.activities.empty")}</p>
        ) : (
          <FormField
            control={form.control}
            name="selection"
            render={({ field }) => (
              <ActivityChoices
                activities={activities}
                activityLabel={activityLabel}
                chosenIds={field.value.map((item) => item.activityId)}
                onToggle={(id) =>
                  field.onChange(
                    field.value.some((item) => item.activityId === id)
                      ? field.value.filter((item) => item.activityId !== id)
                      : [...field.value, { activityId: id, levelId: savedLevelOf(id) }],
                  )
                }
              />
            )}
          />
        )}

        <StepActions
          isSaving={isSaving}
          isEmpty={isPassable}
          isLast={isLast}
          isReturningToEvent={isReturningToEvent}
          chosen={{ count: selection.length, min: isPassable ? 0 : WIZARD_ACTIVITIES_MIN }}
          // By the button: the list is long, and at its end nobody would see it.
          error={form.formState.errors.selection?.message}
          onSkip={leaveWith(onSkip)}
          onSkipAll={leaveWith(onSkipAll)}
          onBack={onBack}
        />
      </AppForm>
    </OnboardingStepLayout>
  )
}
