/** An amount in the smallest unit (haléře) as the language writes money. */
export const formatMoney = (amount: number, currency: string, language: string | undefined) =>
  new Intl.NumberFormat(language, {
    style: "currency",
    currency,
    // 99 Kč, not 99,00 Kč; a price with haléře still shows them.
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
  }).format(amount / 100)
