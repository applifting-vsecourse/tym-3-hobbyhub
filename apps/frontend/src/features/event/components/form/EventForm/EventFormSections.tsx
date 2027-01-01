import type { ReactNode } from "react"
import { useFormContext, useWatch } from "react-hook-form"

import { Accordion, AccordionContent, AccordionItem } from "@/components/ui/accordion"

import { MissingToMinimum } from "@/features/event/components/form/EventForm/MissingToMinimum"
import { PreviewFromForm } from "@/features/event/components/form/EventForm/PreviewFromForm"
import { PublishButton } from "@/features/event/components/form/EventForm/PublishButton"
import { SectionTrigger } from "@/features/event/components/form/EventForm/SectionTrigger"
import {
  StepFields,
  type StepFieldsProps,
} from "@/features/event/components/form/EventForm/StepFields"
import type { useOpenSections } from "@/features/event/components/form/EventForm/useOpenSections"
import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import { stepsOf, type Step } from "@/features/event/lib/eventFormSteps"

type EventFormSectionsProps = {
  readonly sections: ReturnType<typeof useOpenSections>
  readonly title: string
  readonly error: ReactNode
  readonly fieldProps: StepFieldsProps
  readonly approvedCount: number
  readonly isSubmitting: boolean
  readonly submitLabel: string
  readonly cancelAction?: ReactNode
}

/**
 * An edit on a computer: the whole event on one page, each section closed to a
 * line that says what it holds. Who came to change the time opens the time.
 */
export function EventFormSections({
  sections: { openSections, setOpenSections },
  title,
  error,
  fieldProps,
  approvedCount,
  isSubmitting,
  submitLabel,
  cancelAction,
}: EventFormSectionsProps) {
  const { control } = useFormContext<EventFormValues>()
  // An online event has no address to change.
  const isOnline = useWatch({ control, name: "venueType" }) === "ONLINE"

  return (
    <div>
      <h1 className="typo-h1 text-foreground">{title}</h1>
      <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_20rem] md:items-start">
        <Accordion
          type="multiple"
          value={openSections}
          onValueChange={(open) => setOpenSections(open as Step[])}
          className="border-y border-border"
        >
          {stepsOf(isOnline).map((section) => (
            <AccordionItem
              key={section}
              value={section}
              className="border-border [&>[data-slot=accordion-content]]:-mx-1"
            >
              <SectionTrigger
                section={section}
                isOpen={openSections.includes(section)}
                activities={fieldProps.activities}
              />
              {/* The kit cuts off what reaches out of the content: room for the focus ring. */}
              <AccordionContent className="space-y-4 px-1 pb-6">
                <StepFields
                  step={section}
                  {...fieldProps}
                />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <aside className="space-y-4 md:sticky md:top-20">
          <PreviewFromForm
            activities={fieldProps.activities}
            approvedCount={approvedCount}
          />
          <MissingToMinimum approvedCount={approvedCount} />
          {/* At the button: the top of the form may be out of sight. */}
          {error}
          <PublishButton
            isSubmitting={isSubmitting}
            label={submitLabel}
          />
          {cancelAction}
        </aside>
      </div>
    </div>
  )
}
