import { Lock } from "lucide-react"
import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { AddressSearch } from "@/components/hobbyhub/fields/AddressSearch"
import { TravelRadiusField } from "@/components/hobbyhub/fields/TravelRadiusField"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { hasAddressSuggestions, type AddressSuggestion } from "@/lib/addressSuggestions"

import { RemoveLocation } from "@/features/profile/components/PrivacyForm/RemoveLocation"
import { ProfileSection } from "@/features/profile/components/ProfileSection"
import type { PrivacyValues } from "@/features/profile/lib/privacySettings"

/**
 * Kde bydlím — the private home address and how far from it the person travels,
 * the same two the onboarding asks for. The distance is counted from the
 * address, so it shows only with one.
 */
export function LocationFields({
  hasSavedAddress,
  onRemoved,
}: {
  hasSavedAddress: boolean
  onRemoved: () => void
}) {
  const { t } = useTranslation()
  const form = useFormContext<PrivacyValues>()
  const address = useWatch({ control: form.control, name: "address" })

  return (
    <ProfileSection
      title={t("profile.location.title")}
      description={t("profile.location.description")}
    >
      <FormField
        control={form.control}
        name="address"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("profile.location.address")}</FormLabel>
            {hasAddressSuggestions() ? (
              <>
                <FormControl>
                  <AddressSearch
                    isStreetAllowed
                    isTownAllowed
                    value={field.value?.label ?? ""}
                    placeholder={t("profile.location.addressPlaceholder")}
                    onSelect={(selected: AddressSuggestion) => field.onChange(selected)}
                  />
                </FormControl>
                <p className="typo-small text-muted-foreground">{t("profile.location.howTo")}</p>
              </>
            ) : (
              <p className="typo-small text-muted-foreground">
                {t("profile.location.addressUnavailable")}
              </p>
            )}
            <FormMessage />
          </FormItem>
        )}
      />
      {address ? (
        <div className="flex flex-col gap-2">
          <FormField
            control={form.control}
            name="travelRadiusKm"
            render={({ field }) => (
              <FormItem>
                <TravelRadiusField
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormItem>
            )}
          />
          <p className="typo-small text-muted-foreground">{t("profile.location.radiusHint")}</p>
        </div>
      ) : (
        <p className="typo-small text-muted-foreground">
          {t("profile.location.radiusNeedsAddress")}
        </p>
      )}
      <p className="flex items-start gap-2 typo-small text-muted-foreground">
        <Lock
          aria-hidden="true"
          className="mt-1 size-4 shrink-0"
        />
        {t("profile.location.notice")}
      </p>
      {hasSavedAddress ? <RemoveLocation onRemoved={onRemoved} /> : null}
    </ProfileSection>
  )
}
