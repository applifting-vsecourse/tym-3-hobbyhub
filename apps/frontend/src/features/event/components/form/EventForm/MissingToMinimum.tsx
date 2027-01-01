import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

type MissingToMinimumProps = {
  /** People with an account who already have a seat; none on a new event. */
  readonly approvedCount?: number
}

/** "Chybí 4 do minima" — how many people the organizer is looking for. */
export function MissingToMinimum({ approvedCount = 0 }: MissingToMinimumProps) {
  const { t } = useTranslation()
  const { control } = useFormContext<EventFormValues>()
  const [minParticipants, externalOccupiedSpots] = useWatch({
    control,
    name: ["minParticipants", "externalOccupiedSpots"],
  })
  const missing = Math.max(minParticipants - externalOccupiedSpots - approvedCount, 0)

  return (
    <div
      role="status"
      className="rounded-lg bg-accent px-4 py-3"
    >
      <p className="typo-label-lg text-accent-foreground">
        {missing > 0
          ? t("events.form.missingToMinimum", { count: missing })
          : t("events.form.minimumReached")}
      </p>
      <p className="mt-1 typo-small text-accent-foreground">{t("events.form.missingHint")}</p>
    </div>
  )
}
