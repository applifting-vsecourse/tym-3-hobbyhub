import type { TFunction } from "i18next"

/** An event that counts to a limit without premium. */
export type LimitEvent = { id: string; title: string; startAt: Date }

/** "so 2. 1. v 9:00" */
export const limitEventTime = (t: TFunction, startAt: Date, locale: string) =>
  t("premium.limits.when", {
    day: new Intl.DateTimeFormat(locale, {
      weekday: "short",
      day: "numeric",
      month: "numeric",
    }).format(startAt),
    time: new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(startAt),
  })
