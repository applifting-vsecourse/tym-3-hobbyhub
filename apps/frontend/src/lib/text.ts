/** "čtvrtek" → "Čtvrtek": Czech writes days in lower case, a heading starts with a capital. */
export const capitalized = (text: string, locale: string) =>
  text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)
