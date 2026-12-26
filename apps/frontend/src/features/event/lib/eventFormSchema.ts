import type { TFunction } from "i18next"
import { z } from "zod"

import {
  externalGroupsSchema,
  refineExternalGroupsTotal,
} from "@/components/hobbyhub/fields/ExternalGroupsField"

import {
  APPROVAL_MODES,
  EVENT_LIMITS,
  NEW_EVENT_VISIBILITIES,
  VENUE_TYPES,
} from "@/features/event/api/eventSchemas"
import { contactKind } from "@/features/event/lib/contact"
import { combineDateTime } from "@/features/event/lib/eventDateTime"

export const CUSTOM_DURATION = "custom"
// The lengths offered as chips, in minutes; the first one is preselected.
export const DURATION_PRESETS = [60, 120, 180, 240] as const
export const DEFAULT_DURATION_MINUTES = 120
const MIN_DURATION_MINUTES = 15

// ADR-0029: who sees the exact address of a place. Sent as
// `isAddressPublic`; the hidden one comes first, as the safer default.
export const ADDRESS_VISIBILITIES = ["afterApproval", "public"] as const

// Characters as the server and database count them: an emoji is one, not the
// two UTF-16 units of `string.length`.
const charCount = (value: string) => [...value].length

// An http(s) link, as the server accepts it.
const CHAT_URL_PATTERN = /^https?:\/\/\S+$/i

// Crowns with at most two decimals, typed with a dot or a comma.
const AMOUNT_PATTERN = /^\d{1,8}([.,]\d{1,2})?$/

/** Hours and minutes typed by hand; `null` when neither is a whole number. */
export const customDurationMinutes = (values: {
  durationHours: string
  durationMinutes: string
}) => {
  const hours = values.durationHours.trim() === "" ? 0 : Number(values.durationHours)
  const minutes = values.durationMinutes.trim() === "" ? 0 : Number(values.durationMinutes)
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || minutes < 0) {
    return null
  }
  return hours * 60 + minutes
}

// Built per render so validation messages follow the current language.
// `approvedCount` seats are already taken by people who were accepted.
export const createSchema = (
  t: TFunction,
  now: () => Date,
  approvedCount: number,
  isOnline: boolean,
) => {
  const text = (max: number) =>
    z
      .string()
      .trim()
      .refine((value) => charCount(value) <= max, t("events.validation.tooLong", { count: max }))
  const required = (max: number, message: string) =>
    text(max).refine((value) => value.length > 0, message)
  // An online event has no address, so its address fields may stay empty.
  const address = (max: number, message: string) => (isOnline ? text(max) : required(max, message))
  const people = z.number().int().min(0).max(EVENT_LIMITS.participantsLimit)

  return (
    z
      .object({
        activityId: z.string().min(1, t("events.validation.activityRequired")),
        title: text(EVENT_LIMITS.titleMax)
          .refine((value) => value.length > 0, t("events.validation.titleRequired"))
          .refine(
            (value) => value.length === 0 || charCount(value) >= EVENT_LIMITS.titleMin,
            t("events.validation.titleTooShort", { count: EVENT_LIMITS.titleMin }),
          ),
        startDate: z.string().min(1, t("events.validation.dateRequired")),
        startTime: z.string().min(1, t("events.validation.timeRequired")),
        durationChoice: z.string(),
        durationHours: z.string(),
        durationMinutes: z.string(),
        street: address(EVENT_LIMITS.streetMax, t("events.validation.streetRequired")),
        city: address(EVENT_LIMITS.cityMax, t("events.validation.cityRequired")),
        postalCode: address(EVENT_LIMITS.postalCodeMax, t("events.validation.postalCodeRequired")),
        country: address(EVENT_LIMITS.countryMax, t("events.validation.countryRequired")),
        placeName: text(EVENT_LIMITS.placeNameMax),
        accessNote: text(EVENT_LIMITS.accessNoteMax),
        // The position of the address picked from the suggestions; `addressKey`
        // says which address it belongs to, so a hand-edited one drops it.
        latitude: z.number().nullable(),
        longitude: z.number().nullable(),
        positionOf: z.string(),
        // Where the pin was put by hand on a place with no address: the town the
        // form had then (`plain`). The pin stays while the town does; another
        // town is another place, and drops it like any other edit of the address.
        pinTown: z.string().nullable(),
        // An id of the app's covers, an own picture as a data URL, or none.
        // A seeded photo (an address) is kept as it is and not sent again.
        imageUrl: z.string().nullable(),
        minParticipants: people.min(1),
        maxParticipants: people.min(1),
        externalOccupiedSpots: people,
        externalGroups: externalGroupsSchema(t),
        contributionAmount: z
          .string()
          .trim()
          .refine(
            (value) => value === "" || AMOUNT_PATTERN.test(value),
            t("events.validation.amountInvalid"),
          ),
        contributionNote: text(EVENT_LIMITS.contributionNoteMax),
        description: required(
          EVENT_LIMITS.descriptionMax,
          t("events.validation.descriptionRequired"),
        ),
        equipment: text(EVENT_LIMITS.equipmentMax),
        externalChatUrl: text(EVENT_LIMITS.chatUrlMax).refine(
          (value) => value === "" || CHAT_URL_PATTERN.test(value),
          t("events.validation.chatUrlInvalid"),
        ),
        contact: text(EVENT_LIMITS.contactMax).refine(
          (value) => value === "" || contactKind(value) !== null,
          t("events.validation.contactInvalid"),
        ),
        venueType: z.enum(VENUE_TYPES),
        addressVisibility: z.enum(ADDRESS_VISIBILITIES),
        visibility: z.enum(NEW_EVENT_VISIBILITIES),
        approvalMode: z.enum(APPROVAL_MODES),
        // ADR-0051: with a limit only when the organizer sets one.
        allowsSubstitutes: z.boolean(),
        hasSubstituteLimit: z.boolean(),
        maxSubstitutes: z
          .number()
          .int()
          .min(EVENT_LIMITS.substitutesMin)
          .max(EVENT_LIMITS.substitutesMax),
      })
      // Rules between fields. Each lands on the field the organizer has to change.
      .superRefine((values, ctx) => {
        const start = combineDateTime(values.startDate, values.startTime)
        if (start && start.getTime() <= now().getTime()) {
          ctx.addIssue({
            code: "custom",
            path: ["startTime"],
            message: t("events.validation.startInPast"),
          })
        }
        if (values.durationChoice === CUSTOM_DURATION) {
          const total = customDurationMinutes(values)
          if (total === null || total < MIN_DURATION_MINUTES) {
            ctx.addIssue({
              code: "custom",
              path: ["durationMinutes"],
              message: t("events.validation.durationTooShort", { count: MIN_DURATION_MINUTES }),
            })
          }
        }
        if (values.minParticipants > values.maxParticipants) {
          ctx.addIssue({
            code: "custom",
            path: ["maxParticipants"],
            message: t("events.validation.maxBelowMin"),
          })
        }
        if (values.externalOccupiedSpots > values.maxParticipants) {
          ctx.addIssue({
            code: "custom",
            path: ["externalOccupiedSpots"],
            message: t("events.validation.occupiedAboveMax"),
          })
        }
        if (
          approvedCount > 0 &&
          values.maxParticipants < values.externalOccupiedSpots + approvedCount &&
          values.externalOccupiedSpots <= values.maxParticipants
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["maxParticipants"],
            message: t("events.validation.maxBelowOccupied", {
              count: values.externalOccupiedSpots + approvedCount,
            }),
          })
        }
        // The groups describe the seats outside the app, never more.
        refineExternalGroupsTotal(ctx, values.externalGroups, values.externalOccupiedSpots, t)
        if (values.contributionNote.length > 0 && values.contributionAmount === "") {
          ctx.addIssue({
            code: "custom",
            path: ["contributionAmount"],
            message: t("events.validation.amountRequiredForNote"),
          })
        }
      })
  )
}

/** The event form's values, as its fields hold them. */
export type EventFormValues = z.input<ReturnType<typeof createSchema>>
