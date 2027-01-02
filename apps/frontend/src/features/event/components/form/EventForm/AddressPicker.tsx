import { useRef, useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { MapPin } from "lucide-react"
import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { AddressSearch } from "@/components/hobbyhub/fields/AddressSearch"
import { Label } from "@/components/ui/label"
import { useDebouncedValue } from "@/hooks/useDebouncedValue"
import {
  approximatePosition,
  hasAddressSuggestions,
  reverseGeocode,
  type AddressSuggestion,
} from "@/lib/addressSuggestions"
import { plain } from "@/lib/text"

import { EventLocationPicker } from "@/features/event/components/form/EventLocationPicker"
import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import { addressKey, isPositioned } from "@/features/event/lib/eventFormValues"

// How long the town of the address must stay as it is before the map looks for it.
const TOWN_LOOKUP_DELAY_MS = 400

/**
 * Fills the address fields from a suggested address and keeps its position, so
 * the event can be put on the map. Without suggestions (no map token) the fields
 * are typed by hand and the event has no position.
 */
export function AddressPicker() {
  const { t } = useTranslation()
  const form = useFormContext<EventFormValues>()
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
      <p className="flex items-center gap-2 typo-small text-muted-foreground">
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
