/**
 * Made-up events of the pictures on the page of premium. They have a weekday
 * and a time, not a date, so the pictures never show a day long gone.
 */
const SAMPLE_EVENTS = {
  volleyball: { weekday: 0, hour: 18, minute: 0 },
  floorball: { weekday: 2, hour: 19, minute: 0 },
  swimming: { weekday: 3, hour: 6, minute: 45 },
  running: { weekday: 4, hour: 18, minute: 0 },
  badminton: { weekday: 5, hour: 17, minute: 30 },
  tennis: { weekday: 6, hour: 9, minute: 0 },
} as const

export type SampleEvent = keyof typeof SAMPLE_EVENTS

/** When the event is next, tomorrow at the earliest; `weeks` later for a repeated one. */
export const sampleStart = (event: SampleEvent, now: Date, weeks = 0): Date => {
  const { weekday, hour, minute } = SAMPLE_EVENTS[event]
  const daysAhead = ((weekday - now.getDay() + 6) % 7) + 1 + 7 * weeks
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead, hour, minute)
}
