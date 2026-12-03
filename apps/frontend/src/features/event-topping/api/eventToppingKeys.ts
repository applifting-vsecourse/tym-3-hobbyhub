export const eventToppingKeys = {
  all: () => ["eventToppings"] as const,
  // Whose: the toppings are the signed-in user's own.
  mine: (userId: string) => [...eventToppingKeys.all(), "mine", userId] as const,
}
