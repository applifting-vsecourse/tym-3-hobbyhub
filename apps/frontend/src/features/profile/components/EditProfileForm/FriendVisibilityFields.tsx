import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormControl, FormDescription, FormField, FormItem, FormLabel } from "@/components/ui/form"
import { Switch } from "@/components/ui/switch"

import { ProfileSection } from "@/features/profile/components/ProfileSection"
import type { EditProfileValues } from "@/features/profile/lib/editProfile"

const FRIEND_VISIBILITY_SWITCHES = [
  {
    name: "friendsSeeEventHistory",
    label: "profile.friendVisibility.history",
    hint: "profile.friendVisibility.historyHint",
  },
  {
    name: "friendsSeeUpcomingEvents",
    label: "profile.friendVisibility.upcoming",
    hint: "profile.friendVisibility.upcomingHint",
  },
] as const

/**
 * #227: what friends see of the events: the history (on by default) and the
 * upcoming events (off by default). Saved with the rest by "Uložit".
 */
export function FriendVisibilityFields() {
  const { t } = useTranslation()
  const form = useFormContext<EditProfileValues>()

  return (
    <ProfileSection
      title={t("profile.friendVisibility.title")}
      description={t("profile.friendVisibility.description")}
    >
      {FRIEND_VISIBILITY_SWITCHES.map((item) => (
        <FormField
          key={item.name}
          control={form.control}
          name={item.name}
          render={({ field }) => (
            <FormItem className="flex flex-row items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <FormLabel>{t(item.label)}</FormLabel>
                <FormDescription>{t(item.hint)}</FormDescription>
              </div>
              <FormControl>
                <Switch
                  ref={field.ref}
                  name={field.name}
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  onBlur={field.onBlur}
                  className="mt-1"
                />
              </FormControl>
            </FormItem>
          )}
        />
      ))}
    </ProfileSection>
  )
}
