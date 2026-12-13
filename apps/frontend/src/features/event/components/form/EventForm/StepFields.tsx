import type { ActivityFieldProps } from "@/features/event/components/form/EventForm/ActivityField"
import { DetailsFields } from "@/features/event/components/form/EventForm/DetailsFields"
import { WhatFields } from "@/features/event/components/form/EventForm/WhatFields"
import {
  WhoFields,
  type WhoFieldsProps,
} from "@/features/event/components/form/EventForm/WhoFields"
import type { Step } from "@/features/event/lib/eventFormSteps"

export type StepFieldsProps = ActivityFieldProps & WhoFieldsProps

export function StepFields({
  step,
  editedVisibility,
  canBePrivate,
  privateEventOffer,
  ...activityProps
}: StepFieldsProps & { readonly step: Step }) {
  switch (step) {
    case "what":
      return <WhatFields {...activityProps} />
    case "who":
      return (
        <WhoFields
          editedVisibility={editedVisibility}
          canBePrivate={canBePrivate}
          privateEventOffer={privateEventOffer}
        />
      )
    case "details":
      return <DetailsFields activities={activityProps.activities} />
  }
}
