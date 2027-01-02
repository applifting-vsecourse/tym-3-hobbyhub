/** "čtvrtek" → "Čtvrtek": Czech writes days in lower case, a heading starts with a capital. */
export const capitalized = (text: string, locale: string) =>
  text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)

/** Without accents, case and spaces around, to compare what people and maps write: "Praha" and "praha ". */
export const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()
