import type { ActivityFieldProps } from "@/features/event/components/form/EventForm/ActivityField"
import { AddressFields } from "@/features/event/components/form/EventForm/AddressFields"
import { DetailsFields } from "@/features/event/components/form/EventForm/DetailsFields"
import { NameFields } from "@/features/event/components/form/EventForm/NameFields"
import {
  RepeatDayField,
  type RepeatedEvent,
} from "@/features/event/components/form/EventForm/RepeatDayField"
import { WhenFields } from "@/features/event/components/form/EventForm/WhenFields"
import {
  WhoFields,
  type WhoFieldsProps,
} from "@/features/event/components/form/EventForm/WhoFields"
import type { Step } from "@/features/event/lib/eventFormSteps"

export type StepFieldsProps = ActivityFieldProps &
  WhoFieldsProps & {
    /** The past event a new one is filled in after. */
    readonly repeated?: RepeatedEvent
  }

export function StepFields({
  step,
  editedVisibility,
  canBePrivate,
  privateEventOffer,
  repeated,
  ...activityProps
}: StepFieldsProps & { readonly step: Step }) {
  switch (step) {
    case "name":
      return <NameFields {...activityProps} />
    case "when":
      return (
        <>
          {repeated ? <RepeatDayField event={repeated} /> : null}
          <WhenFields hasDay={!repeated} />
        </>
      )
    case "place":
      return <AddressFields />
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
