import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { AddressSearch } from "@/components/hobbyhub/fields/AddressSearch"
import { TravelRadiusField } from "@/components/hobbyhub/fields/TravelRadiusField"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { hasAddressSuggestions } from "@/lib/addressSuggestions"
import { homeAddressOf, pickedAddressOf, pickedAddressSchema } from "@/lib/homeAddress"
import {
  TRAVEL_RADIUS_DEFAULT_KM,
  TRAVEL_RADIUS_MAX_KM,
  TRAVEL_RADIUS_MIN_KM,
} from "@/lib/travelRadius"

import type { Onboarding, SaveLocationInput } from "@/features/onboarding/api/onboardingSchemas"
import { OnboardingStepLayout } from "@/features/onboarding/components/OnboardingStepLayout"
import { SaveError } from "@/features/onboarding/components/SaveError"
import { StepActions } from "@/features/onboarding/components/StepActions"

const schema = z.object({
  // Picked from the suggestions; nothing picked means the step is skipped.
  address: pickedAddressSchema.nullable(),
  travelRadiusKm: z.number().min(TRAVEL_RADIUS_MIN_KM).max(TRAVEL_RADIUS_MAX_KM),
})

type LocationFormValues = z.infer<typeof schema>

type LocationStepProps = {
  initial: Pick<Onboarding, "address" | "travelRadiusKm">
  isLast: boolean
  isReturningToEvent: boolean
  isSaving: boolean
  hasSaveError: boolean
  onSubmit: (input: SaveLocationInput) => Promise<void>
  onSkip: () => void
  onSkipAll: () => void
  onBack?: () => void
  shouldFocusHeading?: boolean
}

export function LocationStep({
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
}: LocationStepProps) {
  const { t } = useTranslation()
  const form = useForm<LocationFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      address: initial.address && pickedAddressOf(initial.address),
      travelRadiusKm: initial.travelRadiusKm ?? TRAVEL_RADIUS_DEFAULT_KM,
    },
  })
  const address = useWatch({ control: form.control, name: "address" })
  // No address picked and none saved before: the way on passes the step, even
  // when the range was moved; a range alone is not a location.
  const isEmpty = address === null

  // Whatever was half-done is dropped, so leaving does not ask about it.
  const leaveWith = (action: () => void) => () => {
    form.reset()
    action()
  }

  const submit = async ({ address, travelRadiusKm }: LocationFormValues) => {
    if (!address) return onSkip()
    return onSubmit({ ...homeAddressOf(address), travelRadiusKm })
  }

  return (
    <OnboardingStepLayout
      screen={2}
      title={t("onboarding.location.title")}
      description={t("onboarding.location.description")}
      onSkipAll={leaveWith(onSkipAll)}
      isBusy={isSaving}
      shouldFocusHeading={shouldFocusHeading}
    >
      <AppForm
        form={form}
        onSubmit={submit}
        className="flex flex-1 flex-col gap-8"
      >
        <SaveError isVisible={hasSaveError} />

        <FormField
          control={form.control}
          name="address"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("onboarding.location.place")}</FormLabel>
              {hasAddressSuggestions() ? (
                <>
                  <FormControl>
                    <AddressSearch
                      isStreetAllowed
                      isTownAllowed
                      value={field.value?.label ?? ""}
                      placeholder={t("onboarding.location.placePlaceholder")}
                      onSelect={(selected) =>
                        field.onChange(selected, { shouldDirty: true, shouldTouch: true })
                      }
                    />
                  </FormControl>
                  <p className="typo-small text-muted-foreground">
                    {t("onboarding.location.placeHint")}
                  </p>
                </>
              ) : (
                <p className="typo-small text-muted-foreground">
                  {t("onboarding.location.unavailable")}
                </p>
              )}
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="travelRadiusKm"
          render={({ field }) => (
            <FormItem>
              <TravelRadiusField
                label={t("onboarding.location.radius")}
                value={field.value}
                onChange={field.onChange}
              />
            </FormItem>
          )}
        />

        <StepActions
          isSaving={isSaving}
          isEmpty={isEmpty}
          isLast={isLast}
          isReturningToEvent={isReturningToEvent}
          onSkip={leaveWith(onSkip)}
          onSkipAll={leaveWith(onSkipAll)}
          onBack={onBack}
        />
      </AppForm>
    </OnboardingStepLayout>
  )
}
