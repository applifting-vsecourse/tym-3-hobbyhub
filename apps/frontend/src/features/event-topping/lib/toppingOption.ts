import type { ToppingAllowance } from "@/features/event-topping/api/eventToppingSchemas"

/**
 * What the organizer can do with the topping now: use one the month includes,
 * buy one more (ADR-0038), or nothing, because the event is topped already or
 * the premium is over.
 */
export type ToppingOption = "included" | "paid" | "done" | "noPremium"

export const toppingOptionOf = (
  allowance: ToppingAllowance | null,
  isTopped: boolean,
): ToppingOption => {
  if (isTopped) return "done"
  if (!allowance) return "noPremium"
  return allowance.remaining > 0 ? "included" : "paid"
}
