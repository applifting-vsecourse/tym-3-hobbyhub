import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import type { Event, NewEventVisibility } from "@/features/event/api/eventSchemas"
import {
  EventVisibilityField,
  type PrivateEventOfferSlot,
} from "@/features/event/components/form/EventVisibilityField"
import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

export type VisibilityChoiceProps = {
  /** Who may see the event being edited; undefined for a new one. */
  readonly editedVisibility?: Event["visibility"]
  readonly canBePrivate: boolean
  readonly privateEventOffer?: PrivateEventOfferSlot
}

/** Who may see the event: fixed once it exists, else chosen when it can be private. */
export function VisibilityChoice({
  editedVisibility,
  canBePrivate,
  privateEventOffer,
}: VisibilityChoiceProps) {
  const { t } = useTranslation()
  const form = useFormContext<EventFormValues>()
  const visibility = useWatch({ control: form.control, name: "visibility" })

  // #301: whoever gets the invite link was invited, so a private event starts
  // with automatic approval; the organizer can still change it right below.
  const chooseVisibility = (value: NewEventVisibility) => {
    form.setValue("visibility", value, { shouldDirty: true })
    form.setValue("approvalMode", value === "PRIVATE" ? "AUTOMATIC" : "MANUAL", {
      shouldDirty: true,
    })
  }

  if (editedVisibility) {
    return (
      <div className="flex flex-col gap-2">
        <p className="typo-label-lg text-foreground">{t("events.fields.visibility")}</p>
        <p className="typo-body text-foreground">{t(`events.visibility.${editedVisibility}`)}</p>
        <p className="typo-small text-muted-foreground">{t("events.form.visibilityFixed")}</p>
      </div>
    )
  }
  // #303: shown without premium too, where the button offers premium.
  // A chosen PRIVATE stays in sight even if premium runs out meanwhile.
  if (!canBePrivate && !privateEventOffer && visibility !== "PRIVATE") return null

  return (
    <EventVisibilityField
      value={visibility}
      onValueChange={chooseVisibility}
      canBePrivate={canBePrivate}
      offer={privateEventOffer}
      // The event goes along to the payment and back, as it is typed.
      getDraft={() => form.getValues()}
      // Leaving for the gateway loses nothing, so the form does not ask.
      onLeave={() => form.reset(form.getValues())}
    />
  )
}
