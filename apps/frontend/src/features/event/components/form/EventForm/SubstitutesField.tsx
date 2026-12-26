import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { EVENT_LIMITS } from "@/features/event/api/eventSchemas"
import { CounterField } from "@/features/event/components/form/EventForm/CounterField"
import { SwitchField } from "@/features/event/components/form/EventForm/SwitchField"
import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

/**
 * ADR-0051: whether a full event takes substitutes, and how many at most.
 * Switching them off or lowering the limit sends nobody away, so an edit says so.
 */
export function SubstitutesField({ isEdit }: { isEdit: boolean }) {
  const { t } = useTranslation()
  const { control } = useFormContext<EventFormValues>()
  const [isTakingSubstitutes, hasSubstituteLimit] = useWatch({
    control,
    name: ["allowsSubstitutes", "hasSubstituteLimit"],
  })

  return (
    <div className="flex flex-col gap-4">
      <SwitchField
        name="allowsSubstitutes"
        label={t("events.fields.allowsSubstitutes")}
        hint={t(isEdit ? "events.form.substitutesHintEdit" : "events.form.substitutesHint")}
      />
      {isTakingSubstitutes ? (
        <SwitchField
          name="hasSubstituteLimit"
          label={t("events.fields.hasSubstituteLimit")}
          hint={t("events.form.substituteLimitHint")}
        />
      ) : null}
      {isTakingSubstitutes && hasSubstituteLimit ? (
        <CounterField
          name="maxSubstitutes"
          label={t("events.fields.maxSubstitutes")}
          min={EVENT_LIMITS.substitutesMin}
          max={EVENT_LIMITS.substitutesMax}
        />
      ) : null}
    </div>
  )
}
