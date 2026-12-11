export const formatDate = (language: string | undefined, date: Date | undefined) =>
  date ? new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(date) : ""
