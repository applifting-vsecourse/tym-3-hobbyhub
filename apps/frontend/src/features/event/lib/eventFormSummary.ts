import type { TFunction } from "i18next"

import {
  combineDateTime,
  formatContribution,
  formatEventDay,
  formatEventTime,
} from "@/features/event/lib/eventDateTime"
import {
  CUSTOM_DURATION,
  customDurationMinutes,
  type EventFormValues,
} from "@/features/event/lib/eventFormSchema"
import type { Step } from "@/features/event/lib/eventFormSteps"
import type { ActivityOption } from "@/features/event/lib/eventFormValues"

type Words = {
  readonly t: TFunction
  readonly locale: string
  readonly activities: readonly ActivityOption[]
}

const joined = (parts: (string | null | undefined)[], separator = " · ") =>
  parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(separator)

const activityLabel = ({ activityId }: EventFormValues, { activities }: Words) =>
  activities.find(({ id }) => id === activityId)?.label

/** "čt 14. 1. 2027 · 19:00–21:00" */
const whenSummary = (values: EventFormValues, { locale }: Words) => {
  const start = combineDateTime(values.startDate, values.startTime)
  if (!start) return ""
  const day = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  }).format(start)
  const minutes =
    values.durationChoice === CUSTOM_DURATION
      ? customDurationMinutes(values)
      : Number(values.durationChoice)
  const end = new Date(start.getTime() + (minutes ?? 0) * 60_000)
  // False also for hours typed by hand that lead past the last date there is.
  const hasEnd = end > start
  return joined([
    day,
    (hasEnd ? [start, end] : [start]).map((time) => formatEventTime(time, locale)).join("–"),
  ])
}

/** "8 až 12 lidí · ručně · 80 Kč" */
const whoSummary = (values: EventFormValues, { t, locale }: Words) => {
  const { minParticipants: min, maxParticipants: max } = values
  const amount = Number(values.contributionAmount.trim().replace(",", "."))
  return joined([
    min === max
      ? t("events.form.summary.peopleExact", { count: max })
      : t("events.form.summary.people", { min, count: max }),
    t(`events.approvalMode.${values.approvalMode}`).toLocaleLowerCase(locale),
    amount > 0 ? formatContribution(amount, locale) : null,
  ])
}

/** What a step holds, in one line: a closed section of the edited event. */
export function stepSummary(step: Step, values: EventFormValues, words: Words): string {
  switch (step) {
    case "name":
      return joined([activityLabel(values, words), values.title])
    case "when":
      return whenSummary(values, words)
    case "place":
      return joined([values.placeName, values.street, values.city], ", ")
    case "who":
      return whoSummary(values, words)
    case "details":
      return joined([
        values.imageUrl === null ? words.t("events.form.summary.noPhoto") : null,
        values.description,
      ])
  }
}

/** The same, short enough for the progress over the form. */
export function shortStepSummary(step: Step, values: EventFormValues, words: Words): string {
  const { locale } = words
  const start = combineDateTime(values.startDate, values.startTime)
  switch (step) {
    case "when":
      return joined([
        start && formatEventDay(start, locale),
        start && formatEventTime(start, locale),
      ])
    case "place":
      return joined([values.placeName.trim() || values.street, values.city], ", ")
    default:
      return stepSummary(step, values, words)
  }
}
