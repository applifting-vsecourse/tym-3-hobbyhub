export const eventToppingKeys = {
  all: () => ["eventToppings"] as const,
  // Whose: the toppings are the signed-in user's own.
  mine: (userId: string) => [...eventToppingKeys.all(), "mine", userId] as const,
  // #299: outside `all()`, so refreshing the toppings does not hand the
  // gateway's result over again.
  checkoutCompletion: (result: string) => ["eventToppingCheckout", result] as const,
}
