import { DetailsFields } from "@/features/event/components/form/EventForm/DetailsFields"
import {
  WhatFields,
  type WhatFieldsProps,
} from "@/features/event/components/form/EventForm/WhatFields"
import {
  WhoFields,
  type WhoFieldsProps,
} from "@/features/event/components/form/EventForm/WhoFields"
import type { Step } from "@/features/event/lib/eventFormSteps"

export type StepFieldsProps = WhatFieldsProps & WhoFieldsProps

export function StepFields({
  step,
  editedVisibility,
  canBePrivate,
  privateEventOffer,
  ...whatProps
}: StepFieldsProps & { readonly step: Step }) {
  switch (step) {
    case "what":
      return <WhatFields {...whatProps} />
    case "who":
      return (
        <WhoFields
          editedVisibility={editedVisibility}
          canBePrivate={canBePrivate}
          privateEventOffer={privateEventOffer}
        />
      )
    case "details":
      return <DetailsFields activities={whatProps.activities} />
  }
}
