export const formatLongDate = (language: string | undefined, date: Date) =>
  new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(date)
