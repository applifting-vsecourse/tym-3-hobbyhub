import type { TFunction } from "i18next"

import type { SuggestedEvents } from "@/features/event/api/suggestedEventsQueryOptions"
import type { Onboarding } from "@/features/onboarding/api/onboardingSchemas"

type EndingAnswers = Pick<Onboarding, "interests" | "address" | "travelRadiusKm">

/**
 * What the last screen says above the events, so it never claims more than it
 * shows: near only with a place, "by your activities" only when they are.
 */
export function endingTextsOf(
  t: TFunction,
  { interests, address, travelRadiusKm }: EndingAnswers,
  { isOwnActivities, events }: SuggestedEvents,
): { title: string; description: string; invitation: string } {
  const km = address ? travelRadiusKm : null
  const isNear = km !== null
  const invitation = t("onboarding.end.invitation")

  if (events.length === 0) {
    return {
      title: t("onboarding.end.emptyTitle"),
      description: isNear ? t("onboarding.end.emptyNear", { km }) : t("onboarding.end.empty"),
      invitation,
    }
  }
  if (isOwnActivities) {
    return {
      title: t("onboarding.end.title"),
      description: isNear ? t("onboarding.end.ownNear", { km }) : t("onboarding.end.own"),
      invitation,
    }
  }
  if (interests.length > 0) {
    return {
      title: t(isNear ? "onboarding.end.othersNearTitle" : "onboarding.end.othersTitle"),
      description: isNear ? t("onboarding.end.othersNear", { km }) : t("onboarding.end.others"),
      invitation: t("onboarding.end.invitationActivity"),
    }
  }
  return {
    title: t("onboarding.end.title"),
    description: isNear ? t("onboarding.end.anyNear", { km }) : t("onboarding.end.any"),
    invitation,
  }
}
