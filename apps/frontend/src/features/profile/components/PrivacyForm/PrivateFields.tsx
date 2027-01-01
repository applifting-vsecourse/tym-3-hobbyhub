import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { GENDER_LABELS, GENDERS } from "@/lib/gender"

import { ProfileSection } from "@/features/profile/components/ProfileSection"
import type { PrivacyValues } from "@/features/profile/lib/privacySettings"

type PrivateFieldsProps = {
  /** ADR-0059: a year once given stays; only an account without one may fill it in. */
  isBirthYearLocked: boolean
}

/** Soukromé údaje — gender and year of birth, never shown to anyone else. */
export function PrivateFields({ isBirthYearLocked }: PrivateFieldsProps) {
  const { t } = useTranslation()
  const form = useFormContext<PrivacyValues>()

  return (
    <ProfileSection
      title={t("profile.private.title")}
      description={t("profile.private.notice")}
    >
      <FormField
        control={form.control}
        name="gender"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("auth.fields.gender")}</FormLabel>
            <Select
              name={field.name}
              value={field.value ?? ""}
              onValueChange={field.onChange}
            >
              <FormControl>
                <SelectTrigger
                  ref={field.ref}
                  onBlur={field.onBlur}
                  className="w-full"
                >
                  <SelectValue placeholder={t("auth.placeholders.gender")} />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {GENDERS.map((gender) => (
                  <SelectItem
                    key={gender}
                    value={gender}
                  >
                    {t(GENDER_LABELS[gender])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="birthYear"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("auth.fields.birthYear")}</FormLabel>
            <FormControl>
              <Input
                inputMode="numeric"
                autoComplete="bday-year"
                maxLength={4}
                placeholder={t("auth.placeholders.birthYear")}
                {...field}
                // Not through the form's own `disabled`, which would drop the value.
                disabled={isBirthYearLocked}
                // Still to be read, unlike a field that waits for something.
                className="disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
              />
            </FormControl>
            <FormDescription>
              {t(
                isBirthYearLocked
                  ? "profile.private.birthYearLocked"
                  : "profile.private.birthYearHint",
              )}
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </ProfileSection>
  )
}
