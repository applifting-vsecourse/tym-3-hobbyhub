import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import type { TFunction } from "i18next"
import { ChevronLeft, Loader2, MapPin } from "lucide-react"
import { useForm, useFormContext, useWatch, type FieldErrors } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { ActivityCombobox } from "@/components/hobbyhub/ActivityCombobox"
import { AddressSearch } from "@/components/hobbyhub/AddressSearch"
import { Counter } from "@/components/hobbyhub/Counter"
import {
  eventPhotoOf,
  eventPhotoSrc,
  isSendableEventPhoto,
} from "@/components/hobbyhub/eventPhotoSource"
import {
  ExternalGroupsField,
  externalGroupsInputOf,
  externalGroupsSchema,
  externalGroupValuesOf,
  refineExternalGroupsTotal,
} from "@/components/hobbyhub/ExternalGroupsField"
import { ProfileCoverPicker } from "@/components/hobbyhub/ProfileCoverPicker"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useDebouncedValue } from "@/hooks/useDebouncedValue"
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery"
import { useRevalidateOnLanguageChange } from "@/hooks/useRevalidateOnLanguageChange"
import {
  approximatePosition,
  geocodeAddress,
  hasAddressSuggestions,
  plain,
  reverseGeocode,
  type AddressSuggestion,
} from "@/lib/addressSuggestions"
import { cn } from "@/lib/utils"

import {
  APPROVAL_MODES,
  EVENT_LIMITS,
  NEW_EVENT_VISIBILITIES,
  VENUE_TYPES,
  type Event,
  type EventFormInput,
  type NewEventVisibility,
} from "@/features/event/api/eventSchemas"
import { EventLocationPicker } from "@/features/event/components/EventLocationPicker"
import { EventPreview } from "@/features/event/components/EventPreview"
import {
  EventVisibilityField,
  type PrivateEventOfferSlot,
} from "@/features/event/components/EventVisibilityField"
import { contactKind } from "@/features/event/lib/contact"
import { combineDateTime, splitDateTime } from "@/features/event/lib/eventDateTime"

// How long the town of the address must stay as it is before the map looks for it.
const TOWN_LOOKUP_DELAY_MS = 400
const CUSTOM_DURATION = "custom"
// The lengths offered as chips, in minutes; the first one is preselected.
const DURATION_PRESETS = [60, 120, 180, 240] as const
const DEFAULT_DURATION_MINUTES = 120
const MIN_DURATION_MINUTES = 15

/** Hours and minutes typed by hand; `null` when neither is a whole number. */
const customDurationMinutes = (values: Pick<FormValues, "durationHours" | "durationMinutes">) => {
  const hours = values.durationHours.trim() === "" ? 0 : Number(values.durationHours)
  const minutes = values.durationMinutes.trim() === "" ? 0 : Number(values.durationMinutes)
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || minutes < 0) {
    return null
  }
  return hours * 60 + minutes
}

// A length of an existing event: a chip when it matches one, otherwise typed by hand.
const durationValuesOf = (minutes: number) =>
  (DURATION_PRESETS as readonly number[]).includes(minutes)
    ? { durationChoice: String(minutes), durationHours: "", durationMinutes: "" }
    : {
        durationChoice: CUSTOM_DURATION,
        durationHours: String(Math.floor(minutes / 60)),
        durationMinutes: String(minutes % 60),
      }

// #218, ADR-0029: who sees the exact address of a place. Sent as
// `isAddressPublic`; the hidden one comes first, as the safer default.
const ADDRESS_VISIBILITIES = ["afterApproval", "public"] as const

// Characters as the server and database count them: an emoji is one, not the
// two UTF-16 units of `string.length`.
const charCount = (value: string) => [...value].length

// An http(s) link, as the server accepts it.
const CHAT_URL_PATTERN = /^https?:\/\/\S+$/i

// Crowns with at most two decimals, typed with a dot or a comma.
const AMOUNT_PATTERN = /^\d{1,8}([.,]\d{1,2})?$/

// Built per render so validation messages follow the current language.
// `approvedCount` seats are already taken by people who were accepted.
const createSchema = (t: TFunction, now: () => Date, approvedCount: number, isOnline: boolean) => {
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
        // #319: an id of the app's covers, an own picture as a data URL, or none.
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
        // #304: the group the event is for; "" is the organizer's own event.
        groupId: z.string(),
        approvalMode: z.enum(APPROVAL_MODES),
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
        // #320: the groups describe the seats outside the app, never more.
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

type FormValues = z.input<ReturnType<typeof createSchema>>

// Before an activity is picked; its defaults replace these.
const defaultValues = (t: TFunction): FormValues => ({
  activityId: "",
  title: "",
  startDate: "",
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
  externalGroups: [],
  contributionAmount: "",
  contributionNote: "",
  description: "",
  equipment: "",
  externalChatUrl: "",
  contact: "",
  venueType: "PLACE",
  // #218: safer by default; the organizer makes an address public on purpose.
  addressVisibility: "afterApproval",
  visibility: "PUBLIC",
  groupId: "",
  approvalMode: "MANUAL",
})

// The address a position was found for. Editing any part of it makes the position stale.
const addressKey = (values: Pick<FormValues, "street" | "city" | "postalCode">) =>
  [values.street, values.city, values.postalCode].map((part) => part.trim()).join("|")

// The form's values for an event that is being edited.
const valuesOfEvent = (event: Event): FormValues => {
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
    // Never sent for an edit (#301): the form only says what the event is.
    visibility: event.visibility,
    // Never sent for an edit either: the group of an event never changes.
    groupId: "",
    approvalMode: event.approvalMode,
  }
}

// An address that was typed, or finished by hand after a street was picked, has no
// position yet: it is looked up when the event is sent, so it gets onto the map too.
/** Whether the position in the form belongs to the address in it. */
const isPositioned = (
  values: Pick<
    FormValues,
    "latitude" | "positionOf" | "pinTown" | "street" | "city" | "postalCode"
  >,
): boolean =>
  values.latitude !== null &&
  (values.positionOf === addressKey(values) ||
    (values.pinTown !== null && values.pinTown === plain(values.city)))

const withPosition = async (values: FormValues, language: string): Promise<FormValues> => {
  if (values.venueType === "ONLINE" || isPositioned(values)) return values
  const position = await geocodeAddress(values, language)
  return position ? { ...values, ...position, positionOf: addressKey(values) } : values
}

// Optional fields left empty are not sent at all. Dates are validated by then.
const toInput = (values: FormValues): EventFormInput => {
  const start = combineDateTime(values.startDate, values.startTime)
  const minutes =
    values.durationChoice === CUSTOM_DURATION
      ? customDurationMinutes(values)
      : Number(values.durationChoice)
  if (!start || minutes === null) throw new Error("EventForm: submitted without a valid date")
  const end = new Date(start.getTime() + minutes * 60_000)

  return {
    visibility: values.visibility,
    groupId: values.groupId || undefined,
    title: values.title.trim(),
    activityId: values.activityId,
    description: values.description.trim(),
    equipment: values.equipment.trim() || undefined,
    venueType: values.venueType,
    isAddressPublic: values.venueType !== "ONLINE" && values.addressVisibility === "public",
    approvalMode: values.approvalMode,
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
    // #320: always the whole composition, so a removed group is gone.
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

const STEPS = ["what", "who", "details"] as const

// #304: who may see an event of a group.
const GROUP_EVENT_VISIBILITIES = [
  "PUBLIC",
  "GROUP_ONLY",
] as const satisfies readonly NewEventVisibility[]

// The value of "Já, bez skupiny" in the picker: a Select item cannot be empty.
const OWN_EVENT = "own"
type Step = (typeof STEPS)[number]

// Which fields each step of the phone wizard checks before moving on.
const STEP_FIELDS: Record<Step, (keyof FormValues)[]> = {
  what: [
    "activityId",
    "title",
    "startDate",
    "startTime",
    "durationChoice",
    "durationHours",
    "durationMinutes",
    "street",
    "city",
    "postalCode",
    "country",
    "placeName",
    "accessNote",
    "addressVisibility",
  ],
  who: [
    "minParticipants",
    "maxParticipants",
    "externalOccupiedSpots",
    "externalGroups",
    "groupId",
    "visibility",
    "approvalMode",
    "contributionAmount",
    "contributionNote",
  ],
  details: ["description", "equipment", "externalChatUrl", "contact"],
}

export type ActivityOption = {
  id: string
  label: string
  icon: string
  /** Usual size of a game, prefilled when the activity is picked. */
  defaultMinParticipants: number
  defaultMaxParticipants: number
}

type EventFormProps = {
  /** Already translated; the form sorts them by label. */
  readonly activities: ActivityOption[]
  readonly isActivitiesLoading: boolean
  readonly isActivitiesError: boolean
  readonly onRetryActivities: () => void
  readonly isSubmitting: boolean
  readonly errorMessage?: string | null
  readonly onSubmit: (values: EventFormInput) => void | Promise<void>
  /** #301: offers a private event; only with premium, the server decides again. */
  readonly canBePrivate?: boolean
  /** #303: the offer of premium in its place, brought by the page. */
  readonly privateEventOffer?: PrivateEventOfferSlot
  /** The event being edited (F-05.10); without it the form creates a new one. */
  readonly event?: Event
  /** Round back button of the first phone step (a link to the previous page). */
  readonly backLink?: ReactNode
  /** "Zrušit" of the desktop sidebar (a link to the previous page). */
  readonly cancelAction?: ReactNode
  /** Overridable for tests. */
  readonly now?: () => Date
  /**
   * #303: the new event as it was typed before leaving to pay for premium,
   * and whether it is to be private now that premium is paid.
   */
  readonly restoredDraft?: { readonly values: unknown; readonly isPrivate: boolean }
  /**
   * #304: the groups the organizer may publish for (founder or admin of an
   * active group); none hides the choice.
   */
  readonly managedGroups?: readonly ManagedGroup[]
  /** #304: the group to start with, from "Vypsat akci skupiny"; one of `managedGroups`. */
  readonly initialGroupId?: string
}

/** #304: a group the organizer may publish an event for. */
export type ManagedGroup = { readonly id: string; readonly name: string }

const NO_GROUPS: readonly ManagedGroup[] = []

const realNow = () => new Date()

/**
 * #303: a typed event kept in the tab while paying, laid over the defaults.
 * Only the form's own fields, each only when it has the type of its default
 * (or the default is null), so a stale or tampered draft cannot break the form.
 */
const restoreValues = (draft: unknown, defaults: FormValues): FormValues | null => {
  if (typeof draft !== "object" || draft === null) return null
  const source = draft as Record<string, unknown>
  const values: Record<string, unknown> = { ...defaults }
  for (const [key, fallback] of Object.entries(defaults)) {
    const value = source[key]
    if (value === undefined) continue
    if (fallback === null || value === null || typeof value === typeof fallback) values[key] = value
  }
  return values as FormValues
}

export function EventForm({
  activities,
  isActivitiesLoading,
  isActivitiesError,
  onRetryActivities,
  isSubmitting,
  errorMessage,
  onSubmit,
  canBePrivate = false,
  privateEventOffer,
  event,
  backLink,
  cancelAction,
  now = realNow,
  restoredDraft,
  managedGroups = NO_GROUPS,
  initialGroupId,
}: EventFormProps) {
  const { t, i18n } = useTranslation()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const isEditing = event !== undefined
  const approvedCount = event?.approvedCount ?? 0
  const isOnline = event?.venueType === "ONLINE"
  const schema = useMemo(
    () => createSchema(t, now, approvedCount, isOnline),
    [t, now, approvedCount, isOnline],
  )
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: event ? valuesOfEvent(event) : defaultValues(t),
  })
  const title = t(isEditing ? "events.form.editTitle" : "events.form.title")
  const submitLabel = t(isEditing ? "events.form.save" : "events.form.publish")
  useRevalidateOnLanguageChange(form)
  const [stepIndex, setStepIndex] = useState(() =>
    // #303: back from paying, on the step where the event was made private.
    restoredDraft && !isDesktop ? STEPS.indexOf("who") : 0,
  )
  // #303: the typed event comes back as typed, still unsaved: the defaults
  // stay, so the form knows it has changes and keeps guarding them.
  const restoredOnce = useRef(false)
  useEffect(() => {
    if (!restoredDraft || restoredOnce.current) return
    restoredOnce.current = true
    const values = restoreValues(restoredDraft.values, defaultValues(t))
    if (!values) return
    form.reset(
      restoredDraft.isPrivate
        ? { ...values, visibility: "PRIVATE", groupId: "", approvalMode: "AUTOMATIC" }
        : values,
      { keepDefaultValues: true },
    )
  }, [form, restoredDraft, t])
  // #304: "Vypsat akci skupiny" starts with the group picked, once the groups
  // the organizer manages are known; the organizer can still change it.
  const pickedInitialGroup = useRef(false)
  useEffect(() => {
    if (pickedInitialGroup.current || isEditing || restoredDraft || !initialGroupId) return
    if (!managedGroups.some((group) => group.id === initialGroupId)) return
    pickedInitialGroup.current = true
    form.reset({ ...form.getValues(), groupId: initialGroupId }, { keepDirty: true })
  }, [form, initialGroupId, isEditing, managedGroups, restoredDraft])
  const step = STEPS[stepIndex] ?? "what"
  const isLastStep = stepIndex === STEPS.length - 1

  const goToStep = (index: number) => {
    setStepIndex(index)
    window.scrollTo({ top: 0 })
  }

  const goNext = async () => {
    if (await form.trigger(STEP_FIELDS[step])) goToStep(stepIndex + 1)
  }

  // A rule broken on an earlier step (the start slipped into the past while
  // typing) must be shown, not hidden behind the last step.
  const showFirstBrokenStep = (errors: FieldErrors<FormValues>) => {
    if (isDesktop) return
    const firstBrokenStep = STEPS.findIndex((candidate) =>
      STEP_FIELDS[candidate].some((field) => field in errors),
    )
    if (firstBrokenStep >= 0 && firstBrokenStep !== stepIndex) goToStep(firstBrokenStep)
  }

  const activityProps = {
    activities,
    isActivitiesLoading,
    isActivitiesError,
    onRetryActivities,
  }
  const whoProps = {
    editedVisibility: event?.visibility,
    canBePrivate,
    privateEventOffer,
    managedGroups,
  }

  const error = errorMessage ? (
    <Alert variant="destructive">
      <AlertDescription>{errorMessage}</AlertDescription>
    </Alert>
  ) : null

  return (
    <AppForm
      form={form}
      onSubmit={async (values) => onSubmit(toInput(await withPosition(values, i18n.language)))}
      onInvalid={showFirstBrokenStep}
      // Enter on a phone step moves on; only the last step publishes.
      onBeforeSubmit={() => {
        if (isDesktop || isLastStep) return false
        void goNext()
        return true
      }}
    >
      {isDesktop ? (
        <div>
          <h1 className="typo-h1 text-foreground">{title}</h1>
          <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_20rem] md:items-start">
            <div className="space-y-8">
              {error}
              {STEPS.map((section, index) => (
                <section
                  key={section}
                  aria-labelledby={`event-section-${section}`}
                >
                  {index > 0 ? <Separator className="mb-8" /> : null}
                  <h2
                    id={`event-section-${section}`}
                    className="typo-h3 text-foreground"
                  >
                    {[index + 1, t(`events.form.steps.${section}`)].join(" · ")}
                  </h2>
                  <div className="mt-4 space-y-4">
                    <StepFields
                      step={section}
                      {...activityProps}
                      {...whoProps}
                    />
                  </div>
                </section>
              ))}
            </div>
            <aside className="space-y-4 md:sticky md:top-20">
              <PreviewFromForm activities={activities} />
              <MissingToMinimum />
              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
                {submitLabel}
              </Button>
              {cancelAction}
            </aside>
          </div>
        </div>
      ) : (
        // Room for the action bar fixed to the bottom. A fixed value is enough:
        // the bar grows by the BottomNav's height, and the sticky nav takes
        // that same height in the flow below this content.
        <div className="pb-24">
          {stepIndex === 0 ? (
            backLink
          ) : (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="mb-4 rounded-full"
              aria-label={t("events.form.previousStep")}
              onClick={() => goToStep(stepIndex - 1)}
            >
              <ChevronLeft aria-hidden />
            </Button>
          )}
          <p className="typo-caption text-muted-foreground">
            {[
              t("events.form.stepOf", { step: stepIndex + 1, total: STEPS.length }),
              t(`events.form.steps.${step}`),
            ].join(" · ")}
          </p>
          <div
            aria-hidden
            className="mt-2 flex gap-2"
          >
            {STEPS.map((candidate, index) => (
              <span
                key={candidate}
                className={cn(
                  "h-1 flex-1 rounded-full",
                  index <= stepIndex ? "bg-primary" : "bg-muted",
                )}
              />
            ))}
          </div>
          <h1 className="mt-4 typo-h1 text-foreground">{title}</h1>
          <div className="mt-6 space-y-4">
            {error}
            <StepFields
              step={step}
              {...activityProps}
              {...whoProps}
            />
            {step === "who" ? <MissingToMinimum /> : null}
            {step === "details" ? <PreviewFromForm activities={activities} /> : null}
          </div>
          {/* Under the BottomNav (z-40), so its raised "Přidat akci" stays on top. */}
          <div className="fixed inset-x-0 bottom-0 z-30 bg-background px-4 pt-3 pb-above-bottom-nav">
            {/*
              Distinct keys, so the two buttons never share a DOM node. The step
              changes while the click on "Pokračovat" is still being handled;
              with one node React would flip its type to "submit" before the
              browser runs the click's default action, and the form would be
              submitted behind the organizer's back.
            */}
            {isLastStep ? (
              <Button
                key="publish"
                type="submit"
                size="lg"
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
                {submitLabel}
              </Button>
            ) : (
              <Button
                key="continue"
                type="button"
                size="lg"
                className="w-full"
                onClick={() => void goNext()}
              >
                {t("events.form.continue")}
              </Button>
            )}
          </div>
        </div>
      )}
    </AppForm>
  )
}

type ActivityFieldProps = {
  readonly activities: ActivityOption[]
  readonly isActivitiesLoading: boolean
  readonly isActivitiesError: boolean
  readonly onRetryActivities: () => void
}

type WhoFieldsProps = {
  /** Who may see the event being edited; undefined for a new one. */
  readonly editedVisibility?: Event["visibility"]
  readonly canBePrivate: boolean
  readonly privateEventOffer?: PrivateEventOfferSlot
  readonly managedGroups: readonly ManagedGroup[]
}

function StepFields({
  step,
  editedVisibility,
  canBePrivate,
  privateEventOffer,
  managedGroups,
  ...activityProps
}: ActivityFieldProps & WhoFieldsProps & { readonly step: Step }) {
  switch (step) {
    case "what":
      return <WhatFields {...activityProps} />
    case "who":
      return (
        <WhoFields
          editedVisibility={editedVisibility}
          canBePrivate={canBePrivate}
          privateEventOffer={privateEventOffer}
          managedGroups={managedGroups}
        />
      )
    case "details":
      return <DetailsFields activities={activityProps.activities} />
  }
}

function WhatFields({
  activities,
  isActivitiesLoading,
  isActivitiesError,
  onRetryActivities,
}: ActivityFieldProps) {
  const { t } = useTranslation()
  const form = useFormContext<FormValues>()
  // An online event has no address to ask for.
  const [venueType, addressVisibility] = useWatch({
    control: form.control,
    name: ["venueType", "addressVisibility"],
  })

  const activityPlaceholder = isActivitiesLoading
    ? t("events.form.activityLoading")
    : activities.length === 0 && !isActivitiesError
      ? t("events.form.activityEmpty")
      : t("events.form.activityPlaceholder")

  // The usual size of a game is a starting point, overwritten on every change
  // of activity; the organizer adjusts it on the next step.
  const prefillParticipants = (activityId: string) => {
    const activity = activities.find((candidate) => candidate.id === activityId)
    if (!activity) return
    form.setValue("minParticipants", activity.defaultMinParticipants, { shouldDirty: true })
    form.setValue("maxParticipants", activity.defaultMaxParticipants, { shouldDirty: true })
  }

  const durationChoice = useWatch({ control: form.control, name: "durationChoice" })

  return (
    <>
      <FormField
        control={form.control}
        name="activityId"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("events.fields.activity")}</FormLabel>
            <FormControl>
              <ActivityCombobox
                ref={field.ref}
                name={field.name}
                options={activities}
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value)
                  prefillParticipants(value)
                }}
                onBlur={field.onBlur}
                placeholder={activityPlaceholder}
                disabled={isActivitiesLoading || activities.length === 0}
              />
            </FormControl>
            {isActivitiesError ? (
              <div className="flex items-center justify-between gap-3">
                <p className="typo-small text-destructive-ink">{t("events.form.activityError")}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onRetryActivities}
                >
                  {t("events.form.retry")}
                </Button>
              </div>
            ) : null}
            <FormMessage />
          </FormItem>
        )}
      />

      <TextField
        name="title"
        label={t("events.fields.title")}
        placeholder={t("events.placeholders.title")}
      />

      <div className="grid grid-cols-2 gap-3">
        <FormField
          control={form.control}
          name="startDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("events.fields.startDate")}</FormLabel>
              <FormControl>
                <Input
                  type="date"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <TextField
          name="startTime"
          type="time"
          label={t("events.fields.startTime")}
        />
      </div>
      <ChipChoiceField
        name="durationChoice"
        label={t("events.fields.duration")}
        options={[...DURATION_PRESETS.map(String), CUSTOM_DURATION]}
        optionLabel={(option) =>
          option === CUSTOM_DURATION
            ? t("events.duration.custom")
            : t("events.duration.hours", { count: Number(option) / 60 })
        }
      />
      {durationChoice === CUSTOM_DURATION ? (
        <div className="grid grid-cols-2 gap-3">
          <TextField
            name="durationHours"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            label={t("events.fields.durationHours")}
          />
          <TextField
            name="durationMinutes"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            label={t("events.fields.durationMinutes")}
          />
        </div>
      ) : null}

      {venueType === "ONLINE" ? null : (
        <fieldset className="space-y-4">
          <legend className="mb-3 typo-label-lg text-foreground">{t("events.form.address")}</legend>
          <AddressPicker />
          <TextField
            name="street"
            label={t("events.fields.street")}
            placeholder={t("events.placeholders.street")}
            autoComplete="street-address"
          />
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
            <TextField
              name="city"
              label={t("events.fields.city")}
              placeholder={t("events.placeholders.city")}
              autoComplete="address-level2"
            />
            <TextField
              name="postalCode"
              label={t("events.fields.postalCode")}
              placeholder={t("events.placeholders.postalCode")}
              autoComplete="postal-code"
            />
          </div>
          <TextField
            name="country"
            label={t("events.fields.country")}
            autoComplete="country-name"
          />
          <TextField
            name="placeName"
            label={t("events.fields.placeName")}
            placeholder={t("events.placeholders.placeName")}
          />
          {/* #318: how to get in, for the approved only, whatever the address visibility. */}
          <FormField
            control={form.control}
            name="accessNote"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("events.fields.accessNote")}</FormLabel>
                <FormControl>
                  <Textarea
                    rows={3}
                    placeholder={t("events.placeholders.accessNote")}
                    {...field}
                  />
                </FormControl>
                <FormDescription>{t("events.form.accessNoteHint")}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          {/* #218: instead of a type of place, who sees the exact address. */}
          <ChipChoiceField
            name="addressVisibility"
            label={t("events.fields.addressVisibility")}
            options={ADDRESS_VISIBILITIES}
            optionLabel={(option) => t(`events.addressVisibility.${option}`)}
            description={t(`events.addressVisibilityHint.${addressVisibility}`)}
          />
        </fieldset>
      )}
    </>
  )
}

/**
 * Fills the address fields from a suggested address and keeps its position, so
 * the event can be put on the map. Without suggestions (no map token) the fields
 * are typed by hand and the event has no position.
 */
function AddressPicker() {
  const { t } = useTranslation()
  const form = useFormContext<FormValues>()
  const [pickedLabel, setPickedLabel] = useState("")
  // A street was picked and its house number is still to be typed.
  const [pickedStreet, setPickedStreet] = useState<AddressSuggestion | null>(null)
  // Counts the moves of the pin, so only the answer to the last one is used.
  const lastMove = useRef(0)
  const { i18n } = useTranslation()
  const [street, city, postalCode, latitude, longitude, positionOf, pinTown] = useWatch({
    control: form.control,
    name: ["street", "city", "postalCode", "latitude", "longitude", "positionOf", "pinTown"],
  })
  const isLocated = isPositioned({ street, city, postalCode, latitude, positionOf, pinTown })
  // The pin was put by hand on a place the geocoder knows no address of.
  const isAddressUnknown = isLocated && pinTown !== null && pinTown === plain(city)
  // The picked street stays shown until its house number is typed or another place is.
  const isStreetShown =
    !isLocated &&
    pickedStreet !== null &&
    street.trim() === pickedStreet.street &&
    city === pickedStreet.city &&
    postalCode === pickedStreet.postalCode
  // An address with no position yet (a street, one typed by hand, an event saved
  // without one) still gets a map, looking at its town, so the pin can be put down.
  // Asked once the town has stopped changing, and the map keeps looking at the
  // last answer meanwhile instead of being taken down and drawn again.
  const wantedTown = useDebouncedValue(`${city.trim()}|${postalCode.trim()}`, TOWN_LOOKUP_DELAY_MS)
  const [wantedCity = "", wantedPostalCode = ""] = wantedTown.split("|")
  const town = useQuery({
    queryKey: ["geo", "town", i18n.language, wantedCity, wantedPostalCode],
    queryFn: ({ signal }) =>
      approximatePosition(
        { street: "", city: wantedCity, postalCode: wantedPostalCode },
        i18n.language,
        signal,
      ),
    enabled: hasAddressSuggestions() && !isLocated && !isStreetShown && wantedCity.length >= 3,
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  })
  if (!hasAddressSuggestions()) return null

  const center =
    isLocated && latitude !== null && longitude !== null
      ? { latitude, longitude }
      : isStreetShown && pickedStreet
        ? { latitude: pickedStreet.latitude, longitude: pickedStreet.longitude }
        : (town.data ?? null)
  const options = { shouldDirty: true, shouldTouch: true, shouldValidate: true }

  /** Fills the address fields; `position` is where the address is, or null while it has no house number. */
  const fillAddress = (
    address: Pick<AddressSuggestion, "street" | "city" | "postalCode" | "country">,
    position: Pick<AddressSuggestion, "latitude" | "longitude"> | null,
  ) => {
    form.setValue("street", address.street, options)
    form.setValue("city", address.city, options)
    form.setValue("postalCode", address.postalCode, options)
    if (address.country) form.setValue("country", address.country, options)
    form.setValue("latitude", position?.latitude ?? null, options)
    form.setValue("longitude", position?.longitude ?? null, options)
    form.setValue("positionOf", position ? addressKey(address) : "", options)
    form.setValue("pinTown", null, options)
  }

  /**
   * The pin was dragged or the map clicked: the place is saved at once, and the
   * address is changed to the one found there, so the two never disagree.
   */
  const movePin = (next: { latitude: number; longitude: number }) => {
    const move = ++lastMove.current
    const keyThen = addressKey(form.getValues())
    form.setValue("latitude", next.latitude, options)
    form.setValue("longitude", next.longitude, options)
    form.setValue("positionOf", keyThen, options)
    form.setValue("pinTown", null, options)
    reverseGeocode(next, i18n.language)
      .then((found) => {
        // Another move, a picked address or typing in the fields came in the meantime.
        if (move !== lastMove.current || addressKey(form.getValues()) !== keyThen) return
        if (found && found.street !== "") {
          fillAddress(found, next)
          setPickedLabel(found.label)
          setPickedStreet(null)
          return
        }
        // A park or a field has no address, only a town (or nothing). The pin
        // stays where it was put, and with it the town the form has: the street
        // and the postcode written are kept. A different town is another place:
        // the town is taken from the finding, the street and postcode go.
        const values = form.getValues()
        if (found && plain(found.city) !== plain(values.city)) {
          form.setValue("city", found.city, options)
          if (found.country) form.setValue("country", found.country, options)
          form.setValue("street", "", options)
          form.setValue("postalCode", "", options)
        }
        const town = form.getValues("city")
        form.setValue("positionOf", addressKey(form.getValues()), options)
        form.setValue("pinTown", plain(town), options)
      })
      // The geocoder cannot be reached: the pin is saved, the address stays as it is.
      .catch(() => undefined)
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="event-address-search">{t("events.fields.addressSearch")}</Label>
      <AddressSearch
        id="event-address-search"
        value={isLocated ? pickedLabel : isStreetShown ? pickedStreet.label : ""}
        placeholder={t("events.placeholders.addressSearch")}
        // A street alone fills what it knows; the house number is left to type, and
        // the event is not on the map until the address is whole.
        onSelectStreet={(address) => {
          lastMove.current += 1
          fillAddress({ ...address, street: `${address.street} ` }, null)
          setPickedStreet(address)
        }}
        // The list hands the focus back to its button as it closes; the street is next.
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          form.setFocus("street")
        }}
        onSelect={(address) => {
          lastMove.current += 1
          fillAddress(address, address)
          setPickedLabel(address.label)
          setPickedStreet(null)
        }}
      />
      <p className="flex items-center gap-1.5 typo-small text-muted-foreground">
        {isLocated ? (
          <>
            <MapPin
              aria-hidden
              className="size-4 text-success-ink"
            />
            {t("events.form.addressLocated")}
          </>
        ) : (
          t(isStreetShown ? "events.form.addressStreetPicked" : "events.form.addressHint")
        )}
      </p>
      {center ? (
        <>
          <EventLocationPicker
            position={
              isLocated && latitude !== null && longitude !== null ? { latitude, longitude } : null
            }
            center={center}
            onChange={movePin}
          />
          <p className="typo-small text-muted-foreground">
            {isLocated ? t("events.form.pinHint") : t("events.form.pinHintEmpty")}
          </p>
          {isAddressUnknown ? (
            <p
              role="status"
              className="typo-small text-muted-foreground"
            >
              {t("events.form.pinNoAddress")}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

function WhoFields({
  editedVisibility,
  canBePrivate,
  privateEventOffer,
  managedGroups,
}: WhoFieldsProps) {
  const { t } = useTranslation()
  const form = useFormContext<FormValues>()
  const [
    maxParticipants,
    externalOccupiedSpots,
    externalGroups,
    visibility,
    approvalMode,
    groupId,
  ] = useWatch({
    control: form.control,
    name: [
      "maxParticipants",
      "externalOccupiedSpots",
      "externalGroups",
      "visibility",
      "approvalMode",
      "groupId",
    ],
  })

  // #301: whoever gets the invite link was invited, so a private event starts
  // with automatic approval; the organizer can still change it right below.
  const chooseVisibility = (value: NewEventVisibility) => {
    form.setValue("visibility", value, { shouldDirty: true })
    form.setValue("approvalMode", value === "PRIVATE" ? "AUTOMATIC" : "MANUAL", {
      shouldDirty: true,
    })
  }

  // #304, ADR-0045: an event of a group is public or for its members; a
  // private event has no group, and a group-only one needs it.
  const chooseGroup = (nextGroupId: string) => {
    form.setValue("groupId", nextGroupId, { shouldDirty: true })
    if (nextGroupId !== "" && visibility === "PRIVATE") chooseVisibility("PUBLIC")
    if (nextGroupId === "" && visibility === "GROUP_ONLY") chooseVisibility("PUBLIC")
  }

  return (
    <>
      {!editedVisibility && managedGroups.length > 0 ? (
        <OrganizedByField
          value={groupId}
          groups={managedGroups}
          onValueChange={chooseGroup}
        />
      ) : null}
      <CounterField
        name="minParticipants"
        label={t("events.fields.minParticipants")}
        min={1}
      />
      <CounterField
        name="maxParticipants"
        label={t("events.fields.maxParticipants")}
        min={1}
      />
      <CounterField
        name="externalOccupiedSpots"
        label={t("events.fields.externalOccupiedSpots")}
        min={0}
        // Lowering the maximum afterwards is caught by validation instead.
        max={Math.max(maxParticipants, 0)}
        description={t("events.form.externalHint")}
      />
      {/* #320: who they are, once there is someone outside the app to describe. */}
      {externalOccupiedSpots > 0 || externalGroups.length > 0 ? (
        <ExternalGroupsField seats={externalOccupiedSpots} />
      ) : null}
      {editedVisibility ? (
        <div className="flex flex-col gap-2">
          <p className="typo-label-lg text-foreground">{t("events.fields.visibility")}</p>
          <p className="typo-body text-foreground">{t(`events.visibility.${editedVisibility}`)}</p>
          <p className="typo-small text-muted-foreground">{t("events.form.visibilityFixed")}</p>
        </div>
      ) : groupId !== "" ? (
        <ChipChoiceField
          name="visibility"
          label={t("events.fields.visibility")}
          options={GROUP_EVENT_VISIBILITIES}
          optionLabel={(option) => t(`events.groupVisibility.${option}`)}
          description={t(
            `events.groupVisibilityHint.${visibility === "GROUP_ONLY" ? "GROUP_ONLY" : "PUBLIC"}`,
          )}
        />
      ) : // #303: shown without premium too, where the button offers premium.
      // A chosen PRIVATE stays in sight even if premium runs out meanwhile.
      canBePrivate || privateEventOffer || visibility === "PRIVATE" ? (
        <EventVisibilityField
          value={visibility}
          onValueChange={chooseVisibility}
          canBePrivate={canBePrivate}
          offer={privateEventOffer}
          // The event goes along to the payment and back, as it is typed.
          getDraft={() => form.getValues()}
          // Leaving for the gateway loses nothing, so the form does not ask.
          onLeave={() => form.reset(form.getValues())}
        />
      ) : null}
      <ChipChoiceField
        name="approvalMode"
        label={t("events.fields.approvalMode")}
        options={APPROVAL_MODES}
        optionLabel={(mode) => t(`events.approvalMode.${mode}`)}
        description={t(`events.approvalModeHint.${approvalMode}`)}
      />
      <TextField
        name="contributionAmount"
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        label={t("events.fields.contributionAmount")}
        placeholder={t("events.placeholders.contributionAmount")}
        description={t("events.form.contributionHint")}
      />
      <TextField
        name="contributionNote"
        label={t("events.fields.contributionNote")}
        placeholder={t("events.placeholders.contributionNote")}
      />
    </>
  )
}

function DetailsFields({ activities }: { readonly activities: ActivityOption[] }) {
  const { t } = useTranslation()
  const form = useFormContext<FormValues>()
  const activityId = useWatch({ control: form.control, name: "activityId" })
  const activityIcon = activities.find((candidate) => candidate.id === activityId)?.icon

  return (
    <>
      <FormField
        control={form.control}
        name="imageUrl"
        render={({ field }) => (
          // Chosen from the app's pictures or uploaded, as the cover of a profile.
          <ProfileCoverPicker
            value={field.value}
            firstActivityIcon={activityIcon}
            onChange={(value) => form.setValue("imageUrl", value, { shouldDirty: true })}
            isNoneBlank
            resolveSrc={eventPhotoSrc}
            texts={{
              label: t("events.fields.photo"),
              change: t("events.form.photoChange"),
              sheetTitle: t("events.form.photoSheetTitle"),
              sheetDescription: t("events.form.photoSheetDescription"),
              auto: t("events.form.photoNone"),
            }}
          />
        )}
      />
      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("events.fields.description")}</FormLabel>
            <FormControl>
              <Textarea
                rows={4}
                placeholder={t("events.placeholders.description")}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <TextField
        name="equipment"
        label={t("events.fields.equipment")}
        placeholder={t("events.placeholders.equipment")}
      />
      <TextField
        name="externalChatUrl"
        type="url"
        inputMode="url"
        label={t("events.fields.externalChatUrl")}
        placeholder={t("events.placeholders.externalChatUrl")}
        description={t("events.form.contactsHint")}
      />
      <TextField
        name="contact"
        inputMode="text"
        label={t("events.fields.contact")}
        placeholder={t("events.placeholders.contact")}
      />
    </>
  )
}

/** "Chybí 4 do minima" — how many people the organizer is looking for. */
function MissingToMinimum() {
  const { t } = useTranslation()
  const { control } = useFormContext<FormValues>()
  const [minParticipants, externalOccupiedSpots] = useWatch({
    control,
    name: ["minParticipants", "externalOccupiedSpots"],
  })
  const missing = Math.max(minParticipants - externalOccupiedSpots, 0)

  return (
    <div
      role="status"
      className="rounded-lg bg-accent px-4 py-3"
    >
      <p className="typo-label-lg text-accent-foreground">
        {missing > 0
          ? t("events.form.missingToMinimum", { count: missing })
          : t("events.form.minimumReached")}
      </p>
      <p className="mt-1 typo-small text-accent-foreground">{t("events.form.missingHint")}</p>
    </div>
  )
}

function PreviewFromForm({ activities }: { readonly activities: ActivityOption[] }) {
  const { control } = useFormContext<FormValues>()
  const [
    activityId,
    title,
    startDate,
    startTime,
    placeName,
    city,
    minParticipants,
    maxParticipants,
    externalOccupiedSpots,
    imageUrl,
  ] = useWatch({
    control,
    name: [
      "activityId",
      "title",
      "startDate",
      "startTime",
      "placeName",
      "city",
      "minParticipants",
      "maxParticipants",
      "externalOccupiedSpots",
      "imageUrl",
    ],
  })
  const activity = activities.find((candidate) => candidate.id === activityId)

  return (
    <EventPreview
      activityIcon={activity?.icon ?? ""}
      title={title.trim()}
      start={combineDateTime(startDate, startTime)}
      place={placeName.trim() || city.trim()}
      taken={externalOccupiedSpots}
      min={minParticipants}
      max={maxParticipants}
      photo={eventPhotoOf(imageUrl)}
    />
  )
}

type TextFieldProps = Omit<ComponentProps<typeof Input>, "name"> & {
  // The position is no text: it comes from the suggested address.
  // Nor are the groups outside the app (#320), a list of their own.
  readonly name: Exclude<
    keyof FormValues,
    "latitude" | "longitude" | "imageUrl" | "pinTown" | "externalGroups"
  >
  readonly label: string
  readonly description?: string
}

function TextField({ name, label, description, ...inputProps }: TextFieldProps) {
  const { control } = useFormContext<FormValues>()

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              {...inputProps}
              {...field}
            />
          </FormControl>
          {description ? <FormDescription>{description}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

type OrganizedByFieldProps = {
  /** The chosen group, or "" for the organizer's own event. */
  readonly value: string
  readonly groups: readonly ManagedGroup[]
  readonly onValueChange: (groupId: string) => void
}

/** #304: whether the organizer publishes the event as their own or for a group they manage. */
function OrganizedByField({ value, groups, onValueChange }: OrganizedByFieldProps) {
  const { t } = useTranslation()
  const { control } = useFormContext<FormValues>()

  return (
    <FormField
      control={control}
      name="groupId"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t("events.fields.organizedBy")}</FormLabel>
          <Select
            name={field.name}
            value={value === "" ? OWN_EVENT : value}
            onValueChange={(next) => onValueChange(next === OWN_EVENT ? "" : next)}
          >
            <FormControl>
              <SelectTrigger
                ref={field.ref}
                onBlur={field.onBlur}
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              <SelectItem value={OWN_EVENT}>{t("events.organizedBy.self")}</SelectItem>
              {groups.map((group) => (
                <SelectItem
                  key={group.id}
                  value={group.id}
                >
                  {group.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormDescription>
            {t(value === "" ? "events.organizedBy.selfHint" : "events.organizedBy.groupHint")}
          </FormDescription>
        </FormItem>
      )}
    />
  )
}

type ChipChoiceFieldProps<Option extends string> = {
  readonly name: "addressVisibility" | "approvalMode" | "durationChoice" | "visibility"
  readonly label: string
  readonly options: readonly Option[]
  readonly optionLabel: (option: Option) => string
  readonly description?: string
}

/** One of a few options as chips; one is always chosen. */
function ChipChoiceField<Option extends string>({
  name,
  label,
  options,
  optionLabel,
  description,
}: ChipChoiceFieldProps<Option>) {
  const { control } = useFormContext<FormValues>()
  const labelId = useId()

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <p
            id={labelId}
            className="typo-label-lg text-foreground"
          >
            {label}
          </p>
          <ToggleGroup
            type="single"
            variant="chip"
            spacing={2}
            aria-labelledby={labelId}
            value={field.value}
            // Radix clears the value on a second tap; one option is always chosen.
            onValueChange={(value) => {
              if (value) field.onChange(value)
            }}
            className="flex-wrap"
          >
            {options.map((option) => (
              <ToggleGroupItem
                key={option}
                value={option}
                className="h-11 px-4 md:h-9"
              >
                {optionLabel(option)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {description ? <FormDescription>{description}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

type CounterFieldProps = {
  readonly name: "minParticipants" | "maxParticipants" | "externalOccupiedSpots"
  readonly label: string
  readonly min: number
  readonly max?: number
  readonly description?: string
}

function CounterField({ name, label, min, max, description }: CounterFieldProps) {
  const { control } = useFormContext<FormValues>()

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <Counter
            label={label}
            value={field.value}
            onValueChange={field.onChange}
            min={min}
            max={max ?? EVENT_LIMITS.participantsLimit}
          />
          {description ? <FormDescription>{description}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
