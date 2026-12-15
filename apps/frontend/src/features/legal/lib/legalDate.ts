/** "12. prosince 2026" for a calendar day YYYY-MM-DD, the same in every time zone. */
export const formatLegalDate = (day: string, language: string) =>
  new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" }).format(new Date(day))
