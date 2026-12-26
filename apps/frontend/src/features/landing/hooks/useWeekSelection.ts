import { useState } from "react"

import type { LandingDay } from "@/features/landing/api/landingSchemas"
import { defaultDayOf } from "@/features/landing/lib/landingWeek"

/**
 * The day of the week the page is about, shared by the title and the program:
 * what the visitor picked, else the busiest day. Undefined until the week loads.
 */
export function useWeekSelection(days: readonly LandingDay[]) {
  const [pickedDate, setPickedDate] = useState<string | null>(null)
  // A picked day may drop out of the week on a page left open past midnight.
  const selected = days.find((day) => day.date === pickedDate) ?? defaultDayOf(days)

  return { selected, select: (day: LandingDay) => setPickedDate(day.date) }
}
