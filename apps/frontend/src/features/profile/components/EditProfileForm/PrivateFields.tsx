import { Lock } from "lucide-react"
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

import { GENDERS } from "@/features/profile/api/profileSchemas"
import { ProfileSection } from "@/features/profile/components/ProfileSection"
import type { EditProfileValues } from "@/features/profile/lib/editProfile"

const GENDER_LABELS = {
  MALE: "auth.gender.male",
  FEMALE: "auth.gender.female",
} as const

/** Soukromé údaje — gender and year of birth from the sign-up, never shown to anyone else. */
export function PrivateFields() {
  const { t } = useTranslation()
  const form = useFormContext<EditProfileValues>()

  return (
    <ProfileSection
      title={t("profile.private.title")}
      description={t("profile.private.description")}
    >
      <p className="flex items-center gap-2 typo-small text-muted-foreground">
        <Lock
          aria-hidden="true"
          className="size-4"
        />
        {t("profile.private.notice")}
      </p>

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
              />
            </FormControl>
            <FormDescription>{t("profile.private.birthYearHint")}</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </ProfileSection>
  )
}
