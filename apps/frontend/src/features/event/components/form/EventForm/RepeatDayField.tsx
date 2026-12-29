import { useId, useState } from "react"
import { CalendarDays } from "lucide-react"
import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { capitalized } from "@/lib/text"

import {
  combineDateTime,
  formatEventDay,
  formatEventTime,
  nextSameWeekdays,
} from "@/features/event/lib/eventDateTime"
import type { EventFormValues } from "@/features/event/lib/eventFormSchema"

const OTHER_DAY = "other"
const SUGGESTED_DAYS = 3

export type RepeatedEvent = {
  readonly title: string
  readonly startAt: Date
  readonly endAt: Date
}

type RepeatDayFieldProps = {
  readonly event: RepeatedEvent
  /** Overridable for tests. */
  readonly now?: () => Date
}

const realNow = () => new Date()

/**
 * The one thing to fill in when an event is repeated: the day. The next same
 * weekdays as chips, any other day in the native field behind the last chip.
 * Nothing is chosen for the organizer, so no event goes out on a day they did
 * not mean.
 */
export function RepeatDayField({ event, now = realNow }: RepeatDayFieldProps) {
  const { t, i18n } = useTranslation()
  const { control } = useFormContext<EventFormValues>()
  const headingId = useId()
  const [isOtherDay, setIsOtherDay] = useState(false)
  const [suggested] = useState(() => nextSameWeekdays(event.startAt, now(), SUGGESTED_DAYS))
  const time = [event.startAt, event.endAt]
    .map((date) => formatEventTime(date, i18n.language))
    .join("–")
  const dayLabel = (day: string) =>
    capitalized(
      formatEventDay(combineDateTime(day, "12:00") ?? event.startAt, i18n.language),
      i18n.language,
    )

  return (
    <FormField
      control={control}
      name="startDate"
      render={({ field }) => {
        const isOther = isOtherDay || (field.value !== "" && !suggested.includes(field.value))
        return (
          <FormItem className="gap-3">
            <p
              id={headingId}
              className="typo-title text-foreground"
            >
              {t("events.repeat.title")}
            </p>
            <ToggleGroup
              type="single"
              variant="chip"
              spacing={2}
              aria-labelledby={headingId}
              value={isOther ? OTHER_DAY : field.value}
              onValueChange={(value) => {
                // Radix clears the value on a second tap; the day stays.
                if (!value) return
                setIsOtherDay(value === OTHER_DAY)
                field.onChange(value === OTHER_DAY ? "" : value)
              }}
              className="flex-wrap"
            >
              {suggested.map((day, index) => (
                <ToggleGroupItem
                  key={day}
                  // Where the form sends the focus when no day is chosen.
                  ref={index === 0 && !isOther ? field.ref : undefined}
                  value={day}
                  className="h-11 px-4 md:h-9"
                >
                  {dayLabel(day)}
                </ToggleGroupItem>
              ))}
              <ToggleGroupItem
                value={OTHER_DAY}
                className="h-11 px-4 md:h-9"
              >
                <CalendarDays aria-hidden />
                {t("events.repeat.otherDay")}
              </ToggleGroupItem>
            </ToggleGroup>
            {isOther ? (
              <FormControl>
                <Input
                  type="date"
                  aria-label={t("events.fields.startDate")}
                  {...field}
                />
              </FormControl>
            ) : null}
            <FormMessage />
            <FormDescription>
              {t("events.repeat.note", { time, title: event.title })}
            </FormDescription>
          </FormItem>
        )
      }}
    />
  )
}
