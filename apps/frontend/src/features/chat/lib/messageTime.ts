/**
 * When a message was written, as short as it can be: the time today, the
 * day and time this year, the full date before that.
 */
export function messageTime(date: Date, language: string, now: Date = new Date()): string {
  const isToday = date.toDateString() === now.toDateString()
  const isThisYear = date.getFullYear() === now.getFullYear()
  const options: Intl.DateTimeFormatOptions = isToday
    ? { hour: "numeric", minute: "2-digit" }
    : isThisYear
      ? { day: "numeric", month: "numeric", hour: "numeric", minute: "2-digit" }
      : { dateStyle: "short", timeStyle: "short" }
  return new Intl.DateTimeFormat(language, options).format(date)
}
