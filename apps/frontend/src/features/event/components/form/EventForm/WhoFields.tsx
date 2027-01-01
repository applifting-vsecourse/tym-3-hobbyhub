import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { ExternalGroupsField } from "@/components/hobbyhub/fields/ExternalGroupsField"

import { APPROVAL_MODES } from "@/features/event/api/eventSchemas"
import { ChipChoiceField } from "@/features/event/components/form/EventForm/ChipChoiceField"
import { CounterField } from "@/features/event/components/form/EventForm/CounterField"
import { SubstitutesField } from "@/features/event/components/form/EventForm/SubstitutesField"
import { TextField } from "@/features/event/components/form/EventForm/TextField"
import {
  VisibilityChoice,
  type VisibilityChoiceProps,
} from "@/features/event/components/form/EventForm/VisibilityChoice"
import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

export type WhoFieldsProps = VisibilityChoiceProps

export function WhoFields({ editedVisibility, canBePrivate, privateEventOffer }: WhoFieldsProps) {
  const { t } = useTranslation()
  const form = useFormContext<EventFormValues>()
  const [maxParticipants, externalOccupiedSpots, externalGroups, approvalMode] = useWatch({
    control: form.control,
    name: ["maxParticipants", "externalOccupiedSpots", "externalGroups", "approvalMode"],
  })

  return (
    <>
      {/* On a computer rows under one another, the buttons of all of them in one column. */}
      <div className="space-y-4 md:space-y-0 md:divide-y md:divide-border md:border-b md:border-border md:*:py-3 md:*:first:pt-0">
        <CounterField
          name="minParticipants"
          label={t("events.fields.minParticipants")}
          min={1}
        />
        <CounterField
          name="maxParticipants"
          label={t("events.fields.maxParticipants")}
          min={1}
        />
        <CounterField
          name="externalOccupiedSpots"
          label={t("events.fields.externalOccupiedSpots")}
          min={0}
          // Lowering the maximum afterwards is caught by validation instead.
          max={Math.max(maxParticipants, 0)}
          description={t("events.form.externalHint")}
        />
        {/* Who they are, once there is someone outside the app to describe. */}
        {externalOccupiedSpots > 0 || externalGroups.men + externalGroups.women > 0 ? (
          <ExternalGroupsField
            seats={externalOccupiedSpots}
            isInRows
          />
        ) : null}
      </div>
      <VisibilityChoice
        editedVisibility={editedVisibility}
        canBePrivate={canBePrivate}
        privateEventOffer={privateEventOffer}
      />
      <ChipChoiceField
        name="approvalMode"
        label={t("events.fields.approvalMode")}
        options={APPROVAL_MODES}
        optionLabel={(mode) => t(`events.approvalMode.${mode}`)}
        description={t(`events.approvalModeHint.${approvalMode}`)}
      />
      <SubstitutesField isEdit={editedVisibility !== undefined} />
      <TextField
        name="contributionAmount"
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        label={t("events.fields.contributionAmount")}
        placeholder={t("events.placeholders.contributionAmount")}
        description={t("events.form.contributionHint")}
      />
      <TextField
        name="contributionNote"
        label={t("events.fields.contributionNote")}
        placeholder={t("events.placeholders.contributionNote")}
      />
    </>
  )
}
