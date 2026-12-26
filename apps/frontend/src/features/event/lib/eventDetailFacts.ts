import type { TFunction } from "i18next"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"
import { formatContribution } from "@/features/event/lib/eventDateTime"

export type EventState = "open" | "full" | "started" | "cancelled" | "finished" | "notHeld"

/**
 * ADR-0051: whether a full event takes a new substitute now. The server
 * says it for the signed-in (`joinsAsSubstitute`); this is the same rule from
 * what the detail shows everyone.
 */
export function takesSubstitutes(
  event: Pick<EventDetailData, "allowsSubstitutes" | "maxSubstitutes" | "substituteCount">,
): boolean {
  return (
    event.allowsSubstitutes &&
    (event.maxSubstitutes === null || event.substituteCount < event.maxSubstitutes)
  )
}

/** A labelled fact of the event, as a row of a description list. */
export type EventFact = { label: string; value: string | number }

export function eventState(event: EventDetailData, now: Date): EventState {
  if (event.status === "CANCELLED") return "cancelled"
  if (event.status === "NOT_HELD") return "notHeld"
  if (event.status !== "PUBLISHED" || event.endAt < now) return "finished"
  // Asking to join ends when the event starts.
  if (event.startAt <= now) return "started"
  if (event.takenCount >= event.maxParticipants) return "full"
  return "open"
}

/**
 * The practical facts under the description: where (only when the exact place
 * is not shown), the contribution and what to bring.
 */
export function practicalFacts(
  t: TFunction,
  event: EventDetailData,
  locale: string,
  isPlaceShown: boolean,
): EventFact[] {
  // A public address is shown in full; a hidden one stays vague until approval.
  const addressNote =
    event.venueType === "ONLINE"
      ? { label: t("events.detail.linkLabel"), value: t("events.detail.address.online") }
      : !event.isAddressPublic && !isPlaceShown
        ? { label: t("events.detail.addressLabel"), value: t("events.detail.address.private") }
        : null
  return [
    addressNote,
    event.contributionAmount !== null
      ? {
          label: t("events.detail.contribution"),
          value: [formatContribution(event.contributionAmount, locale), event.contributionNote]
            .filter(Boolean)
            .join(" · "),
        }
      : null,
    event.equipment ? { label: t("events.detail.equipment"), value: event.equipment } : null,
  ].filter((row) => row !== null)
}

/** The figures of who goes. The gender figures add up to the taken seats, so they match the count above. */
export function statFigures(
  t: TFunction,
  stats: NonNullable<EventDetailData["stats"]>,
): EventFact[] {
  return [
    stats.medianAge !== null
      ? { label: t("events.detail.stats.medianAgeLabel"), value: stats.medianAge }
      : null,
    ...(stats.gender
      ? [
          { label: t("events.detail.stats.male"), value: stats.gender.male },
          { label: t("events.detail.stats.female"), value: stats.gender.female },
          stats.gender.unknown > 0
            ? { label: t("events.detail.stats.unknown"), value: stats.gender.unknown }
            : null,
        ]
      : []),
  ].filter((figure) => figure !== null)
}
