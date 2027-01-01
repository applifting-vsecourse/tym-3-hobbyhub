import type { TFunction } from "i18next"

import type {
  EventPromotionState,
  PromotionViolation,
} from "@/features/event-promotion/api/eventPromotionSchemas"

/**
 * What the organizer can do with the promotion now: use one the month includes,
 * buy one more (ADR-0043), or nothing, because the event had its one promotion,
 * the server would refuse it or the premium is over.
 */
export type PromotionOption = "included" | "paid" | "done" | "refused" | "noPremium"

/** Without premium there is no state; that the event had its promotion the event itself says. */
export const promotionOptionOf = (
  state: EventPromotionState | null,
  isPromoted: boolean,
): PromotionOption => {
  if (!state) return isPromoted ? "done" : "noPremium"
  if (state.promotedAt) return "done"
  if (state.violations.length === 0) return "included"
  return state.paid.violations.length === 0 ? "paid" : "refused"
}

/** The included and the paid promotions of the month are all used, and nothing else is wrong. */
export const isEverythingSpent = ({ violations, paid }: EventPromotionState) =>
  violations.length === 1 &&
  violations[0] === "LIMIT_REACHED" &&
  paid.violations.includes("PAID_LIMIT_REACHED")

/**
 * With the included promotions used, the reason says whether paying
 * would help: not when the paid ones are used too, or too few are reached.
 */
export const promotionRefusalText = (
  t: TFunction,
  violation: PromotionViolation,
  state: EventPromotionState,
  date: string,
): string => {
  if (violation === "LIMIT_REACHED") {
    if (state.paid.violations.includes("PAID_LIMIT_REACHED")) {
      return t("eventPromotion.paid.allSpent", { date })
    }
    if (state.paid.violations.includes("TOO_FEW_RECIPIENTS")) {
      return t("eventPromotion.paid.tooFew", { date })
    }
  }
  return t(`eventPromotion.violations.${violation}`, { date })
}
