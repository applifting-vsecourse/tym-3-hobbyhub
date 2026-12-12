import { Lock } from "lucide-react"
import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { AddressSearch } from "@/components/hobbyhub/fields/AddressSearch"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { hasAddressSuggestions, type AddressSuggestion } from "@/lib/addressSuggestions"

import { ProfileSection } from "@/features/profile/components/ProfileSection"
import { RemoveLocation } from "@/features/profile/components/RemoveLocation"
import type { EditProfileValues } from "@/features/profile/lib/editProfile"

/** Kde bydlím — the private home address, the same one the onboarding asks for. */
export function LocationFields({
  hasSavedAddress,
  onRemoved,
}: {
  hasSavedAddress: boolean
  onRemoved: () => void
}) {
  const { t } = useTranslation()
  const form = useFormContext<EditProfileValues>()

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
            <FormLabel>{t("onboarding.location.address")}</FormLabel>
            {hasAddressSuggestions() ? (
              <>
                <FormControl>
                  <AddressSearch
                    isStreetAllowed
                    value={field.value?.label ?? ""}
                    placeholder={t("onboarding.location.addressPlaceholder")}
                    onSelect={(selected: AddressSuggestion) => field.onChange(selected)}
                  />
                </FormControl>
                <p className="typo-small text-muted-foreground">{t("profile.location.howTo")}</p>
              </>
            ) : (
              <p className="typo-small text-muted-foreground">
                {t("onboarding.location.addressUnavailable")}
              </p>
            )}
            <FormMessage />
          </FormItem>
        )}
      />
      <p className="flex items-start gap-2 typo-small text-muted-foreground">
        <Lock
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0"
        />
        {t("profile.location.notice")}
      </p>
      {hasSavedAddress ? <RemoveLocation onRemoved={onRemoved} /> : null}
    </ProfileSection>
  )
}
