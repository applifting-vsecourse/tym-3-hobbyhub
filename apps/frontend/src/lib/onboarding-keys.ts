import { eventsRootKey } from "@/lib/friend-requests"

export const onboardingKeys = {
  all: () => ["onboarding"] as const,
  state: () => [...onboardingKeys.all(), "state"] as const,
}

// The events the onboarding ends with, which the event feature keeps. Whoever
// saves the answers they follow throws them away: the page words them by the
// new answers, and they are never read again by themselves.
export const suggestedEventsRootKey = [...eventsRootKey, "suggested"] as const
