import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import type { ActivityOption } from "@/components/hobbyhub/activity/activityOption"
import { ActivityPicker, type LevelOption } from "@/components/hobbyhub/activity/ActivityPicker"
import { FormField, FormItem, FormMessage } from "@/components/ui/form"

import { ProfileSection } from "@/features/profile/components/ProfileSection"
import type { EditProfileValues } from "@/features/profile/lib/editProfile"

type InterestsFieldsProps = {
  activities: ActivityOption[]
  activityLabel: (activity: ActivityOption) => string
  levels: LevelOption[]
}

/** Co rád hraju — the activities and how well, the same picker as the onboarding. */
export function InterestsFields({ activities, activityLabel, levels }: InterestsFieldsProps) {
  const { t } = useTranslation()
  const form = useFormContext<EditProfileValues>()

  return (
    <ProfileSection
      title={t("profile.interests.title")}
      description={t("profile.interests.description")}
    >
      <FormField
        control={form.control}
        name="selection"
        render={({ field }) => (
          <FormItem className="gap-3">
            <ActivityPicker
              activities={activities}
              activityLabel={activityLabel}
              levels={levels}
              value={field.value}
              onChange={field.onChange}
            />
            <FormMessage />
          </FormItem>
        )}
      />
    </ProfileSection>
  )
}
