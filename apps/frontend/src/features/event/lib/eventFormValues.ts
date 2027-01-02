import type { TFunction } from "i18next"

import { isSendableEventPhoto } from "@/components/hobbyhub/cards/eventPhotoSource"
import {
  EMPTY_COMPOSITION,
  externalGroupsInputOf,
  externalGroupValuesOf,
} from "@/components/hobbyhub/fields/ExternalGroupsField"
import { geocodeAddress } from "@/lib/addressSuggestions"
import { plain } from "@/lib/text"

import type { Event, EventFormInput } from "@/features/event/api/eventSchemas"
import { combineDateTime, splitDateTime } from "@/features/event/lib/eventDateTime"
import {
  CUSTOM_DURATION,
  customDurationMinutes,
  DEFAULT_DURATION_MINUTES,
  DURATION_PRESETS,
  type EventFormValues,
} from "@/features/event/lib/eventFormSchema"

export type ActivityOption = {
  id: string
  label: string
  icon: string
  /** Usual size of a game, prefilled when the activity is picked. */
  defaultMinParticipants: number
  defaultMaxParticipants: number
}

// A length of an existing event: a chip when it matches one, otherwise typed by hand.
export const durationValuesOf = (minutes: number) =>
  (DURATION_PRESETS as readonly number[]).includes(minutes)
    ? { durationChoice: String(minutes), durationHours: "", durationMinutes: "" }
    : {
        durationChoice: CUSTOM_DURATION,
        durationHours: String(Math.floor(minutes / 60)),
        durationMinutes: String(minutes % 60),
      }

// Before an activity is picked; its defaults replace these. `startDate` is the
// day the visitor chose on the way here, if any.
// What the counter starts at once the organizer limits the substitutes.
const DEFAULT_SUBSTITUTE_LIMIT = 3

export const defaultValues = (t: TFunction, startDate = ""): EventFormValues => ({
  activityId: "",
  title: "",
  startDate,
  startTime: "",
  durationChoice: String(DEFAULT_DURATION_MINUTES),
  durationHours: "",
  durationMinutes: "",
  street: "",
  city: "",
  postalCode: "",
  country: t("events.defaults.country"),
  placeName: "",
  accessNote: "",
  latitude: null,
  longitude: null,
  positionOf: "",
  pinTown: null,
  imageUrl: null,
  minParticipants: 2,
  maxParticipants: 4,
  externalOccupiedSpots: 0,
  externalGroups: { ...EMPTY_COMPOSITION },
  contributionAmount: "",
  contributionNote: "",
  description: "",
  equipment: "",
  externalChatUrl: "",
  contact: "",
  venueType: "PLACE",
  // Safer by default; the organizer makes an address public on purpose.
  addressVisibility: "afterApproval",
  visibility: "PUBLIC",
  approvalMode: "MANUAL",
  // ADR-0051: on for every new event, without a limit until one is set.
  allowsSubstitutes: true,
  hasSubstituteLimit: false,
  maxSubstitutes: DEFAULT_SUBSTITUTE_LIMIT,
})

// The address a position was found for. Editing any part of it makes the position stale.
export const addressKey = (values: Pick<EventFormValues, "street" | "city" | "postalCode">) =>
  [values.street, values.city, values.postalCode].map((part) => part.trim()).join("|")

export const valuesOfEvent = (event: Event): EventFormValues => {
  const start = splitDateTime(event.startAt)
  const minutes = Math.round((event.endAt.getTime() - event.startAt.getTime()) / 60_000)
  return {
    activityId: event.activity.id,
    title: event.title,
    startDate: start.date,
    startTime: start.time,
    ...durationValuesOf(minutes),
    street: event.location?.street ?? "",
    city: event.location?.city ?? "",
    postalCode: event.location?.postalCode ?? "",
    country: event.location?.country ?? "",
    placeName: event.location?.placeName ?? "",
    accessNote: event.accessNote ?? "",
    latitude: event.location?.latitude ?? null,
    longitude: event.location?.longitude ?? null,
    pinTown: null,
    positionOf:
      event.location?.latitude != null
        ? addressKey({
            street: event.location.street,
            city: event.location.city,
            postalCode: event.location.postalCode,
          })
        : "",
    minParticipants: event.minParticipants,
    maxParticipants: event.maxParticipants,
    externalOccupiedSpots: event.externalOccupiedSpots,
    externalGroups: externalGroupValuesOf(event.externalGroups),
    contributionAmount: event.contributionAmount === null ? "" : String(event.contributionAmount),
    contributionNote: event.contributionNote ?? "",
    description: event.description,
    equipment: event.equipment ?? "",
    externalChatUrl: event.externalChatUrl ?? "",
    contact: event.contact ?? "",
    imageUrl: event.imageUrl,
    venueType: event.venueType,
    addressVisibility: event.isAddressPublic ? "public" : "afterApproval",
    // Never sent for an edit: the form only says what the event is.
    visibility: event.visibility === "PRIVATE" ? "PRIVATE" : "PUBLIC",
    approvalMode: event.approvalMode,
    allowsSubstitutes: event.allowsSubstitutes,
    hasSubstituteLimit: event.maxSubstitutes !== null,
    maxSubstitutes: event.maxSubstitutes ?? DEFAULT_SUBSTITUTE_LIMIT,
  }
}

/**
 * A new event after one that is over: everything but the day, which the
 * organizer picks. Always at a place, the only kind a new event can have.
 */
export const valuesOfRepeated = (event: Event): EventFormValues => ({
  ...valuesOfEvent(event),
  startDate: "",
  venueType: "PLACE",
  // The server takes no other photo; the preview must not promise one.
  imageUrl: event.imageUrl !== null && isSendableEventPhoto(event.imageUrl) ? event.imageUrl : null,
})

// An address that was typed, or finished by hand after a street was picked, has no
// position yet: it is looked up when the event is sent, so it gets onto the map too.
/** Whether the position in the form belongs to the address in it. */
export const isPositioned = (
  values: Pick<
    EventFormValues,
    "latitude" | "positionOf" | "pinTown" | "street" | "city" | "postalCode"
  >,
): boolean =>
  values.latitude !== null &&
  (values.positionOf === addressKey(values) ||
    (values.pinTown !== null && values.pinTown === plain(values.city)))

export const withPosition = async (
  values: EventFormValues,
  language: string,
): Promise<EventFormValues> => {
  if (values.venueType === "ONLINE" || isPositioned(values)) return values
  const position = await geocodeAddress(values, language)
  return position ? { ...values, ...position, positionOf: addressKey(values) } : values
}

// Optional fields left empty are not sent at all. Dates are validated by then.
export const toInput = (values: EventFormValues): EventFormInput => {
  const start = combineDateTime(values.startDate, values.startTime)
  const minutes =
    values.durationChoice === CUSTOM_DURATION
      ? customDurationMinutes(values)
      : Number(values.durationChoice)
  if (!start || minutes === null) throw new Error("EventForm: submitted without a valid date")
  const end = new Date(start.getTime() + minutes * 60_000)

  return {
    visibility: values.visibility,
    title: values.title.trim(),
    activityId: values.activityId,
    description: values.description.trim(),
    equipment: values.equipment.trim() || undefined,
    venueType: values.venueType,
    isAddressPublic: values.venueType !== "ONLINE" && values.addressVisibility === "public",
    approvalMode: values.approvalMode,
    allowsSubstitutes: values.allowsSubstitutes,
    maxSubstitutes:
      values.allowsSubstitutes && values.hasSubstituteLimit ? values.maxSubstitutes : null,
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    location:
      values.venueType === "ONLINE"
        ? undefined
        : {
            street: values.street.trim(),
            city: values.city.trim(),
            postalCode: values.postalCode.trim(),
            country: values.country.trim(),
            placeName: values.placeName.trim() || undefined,
            ...(values.latitude !== null &&
              values.longitude !== null &&
              isPositioned(values) && {
                latitude: values.latitude,
                longitude: values.longitude,
              }),
          },
    minParticipants: values.minParticipants,
    maxParticipants: values.maxParticipants,
    externalOccupiedSpots: values.externalOccupiedSpots,
    // Always the whole composition, so a removed group is gone.
    externalGroups: externalGroupsInputOf(values.externalGroups),
    contributionAmount:
      values.contributionAmount.trim() === ""
        ? undefined
        : Number(values.contributionAmount.trim().replace(",", ".")),
    contributionNote: values.contributionNote.trim() || undefined,
    externalChatUrl: values.externalChatUrl.trim() || undefined,
    ...(values.imageUrl === null || isSendableEventPhoto(values.imageUrl)
      ? { imageUrl: values.imageUrl }
      : {}),
    accessNote: values.venueType === "ONLINE" ? undefined : values.accessNote.trim() || undefined,
    contact: values.contact.trim() || undefined,
  }
}

/**
 * A typed event kept in the tab while paying, laid over the defaults.
 * Only the form's own fields, each only when it has the type of its default
 * (or the default is null), so a stale or tampered draft cannot break the form.
 */
export const restoreValues = (
  draft: unknown,
  defaults: EventFormValues,
): EventFormValues | null => {
  if (typeof draft !== "object" || draft === null) return null
  const source = draft as Record<string, unknown>
  const values: Record<string, unknown> = { ...defaults }
  for (const [key, fallback] of Object.entries(defaults)) {
    const value = source[key]
    if (value === undefined) continue
    // A list is an object too: a draft from before a field changed shape
    // (the groups outside the app) keeps the default instead.
    if (Array.isArray(value) !== Array.isArray(fallback)) continue
    if (fallback === null || value === null || typeof value === typeof fallback) values[key] = value
  }
  return values as EventFormValues
}
