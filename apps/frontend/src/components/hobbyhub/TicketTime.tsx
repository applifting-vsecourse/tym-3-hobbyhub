// "5:00 PM" is too wide for the stub: the clock stays big, the part of the
// day ("PM", "dop.") goes small under it. A 24-hour time has none.
const DAY_PERIOD = /^(\d{1,2}[:.]\d{2})\s*(\S.*)$/u

/** The start time on the stub, on one line whatever the language. */
export function TicketTime({ time }: { time: string }) {
  const [, clock, period] = DAY_PERIOD.exec(time) ?? []
  return clock && period ? (
    <span className="flex flex-col items-center">
      <span className="typo-h3 whitespace-nowrap">{clock}</span>
      <span className="typo-caption">{period}</span>
    </span>
  ) : (
    <span className="typo-h3 whitespace-nowrap">{time}</span>
  )
}
