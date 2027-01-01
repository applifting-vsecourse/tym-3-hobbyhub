import { CalendarDays, Check, FileText, MapPin, Pencil, Users, type LucideIcon } from "lucide-react"
import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import type { Step } from "@/features/event/lib/eventFormSteps"
import { shortStepSummary } from "@/features/event/lib/eventFormSummary"
import type { ActivityOption } from "@/features/event/lib/eventFormValues"

const STEP_ICONS: Record<Step, LucideIcon> = {
  name: Pencil,
  when: CalendarDays,
  place: MapPin,
  who: Users,
  details: FileText,
}

type StepProgressProps = {
  readonly steps: readonly Step[]
  readonly stepIndex: number
  readonly onGoToStep: (step: Step) => void
  readonly activities: ActivityOption[]
}

/**
 * The steps as stops on a line, always in sight under the header. A finished
 * stop says what it holds and leads back to it; the way on is only through
 * "Pokračovat", which checks the fields.
 */
export function StepProgress({ steps, stepIndex, onGoToStep, activities }: StepProgressProps) {
  const { t, i18n } = useTranslation()
  const { control } = useFormContext<EventFormValues>()
  // Every field has a default, so none is missing from the watched values.
  const values = useWatch({ control }) as EventFormValues

  return (
    <ol className="sticky top-16 z-30 mt-6 flex border-b border-border bg-background py-3">
      {steps.map((step, index) => {
        const isDone = index < stepIndex
        const isCurrent = index === stepIndex
        const Icon = isDone ? Check : STEP_ICONS[step]
        const stop = (
          <>
            <span
              className={cn(
                "flex size-9 items-center justify-center rounded-full",
                isDone
                  ? "bg-primary text-primary-foreground"
                  : isCurrent
                    ? "bg-accent text-accent-foreground ring-2 ring-primary ring-inset"
                    : "bg-muted text-muted-foreground",
              )}
            >
              <Icon
                aria-hidden
                className="size-5"
              />
            </span>
            <span
              className={cn(
                "mt-2 block typo-label group-hover:underline",
                isDone || isCurrent ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {[index + 1, t(`events.form.steps.${step}`)].join(" · ")}
            </span>
            {/* The line is kept when empty, so the form under it does not jump. */}
            <span className="block truncate typo-small text-muted-foreground">
              {isDone
                ? shortStepSummary(step, values, { t, locale: i18n.language, activities })
                : null}
              {"\u00a0"}
            </span>
          </>
        )

        return (
          <li
            key={step}
            aria-current={isCurrent ? "step" : undefined}
            className="relative min-w-0 flex-1 pr-3"
          >
            {index < steps.length - 1 ? (
              <span
                aria-hidden
                className="absolute top-4 right-2 left-12 h-1 overflow-hidden rounded-full bg-muted"
              >
                <span
                  className={cn(
                    "block h-full origin-left bg-primary motion-safe:transition-transform motion-safe:duration-500",
                    isDone ? "scale-x-100" : "scale-x-0",
                  )}
                />
              </span>
            ) : null}
            {isDone ? (
              <button
                type="button"
                className="group block w-full rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                onClick={() => onGoToStep(step)}
              >
                {stop}
              </button>
            ) : (
              stop
            )}
          </li>
        )
      })}
    </ol>
  )
}
