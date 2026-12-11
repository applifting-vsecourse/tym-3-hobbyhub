import { useId } from "react"
import { X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { AddressSearch } from "@/components/hobbyhub/AddressSearch"
import { FilterChip } from "@/components/hobbyhub/FilterChip"
import type { PlaceFilter } from "@/components/hobbyhub/FiltersSheet"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

type PlaceRadiusFilterProps = {
  readonly place: PlaceFilter | null
  readonly radiusKm: number
  /** The radii offered once a place is picked (`RADIUS_OPTIONS_KM`). */
  readonly radiusOptions: readonly number[]
  readonly onPlaceChange: (place: PlaceFilter | null) => void
  readonly onRadiusChange: (radiusKm: number) => void
}

/** A place to measure from (#261) and how far around it. */
export function PlaceRadiusFilter({
  place,
  radiusKm,
  radiusOptions,
  onPlaceChange,
  onRadiusChange,
}: PlaceRadiusFilterProps) {
  const { t } = useTranslation()
  const placeId = useId()

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={placeId}>{t("hobbyhub.filters.place")}</Label>
      <div className="flex items-center gap-2">
        <AddressSearch
          id={placeId}
          value={place?.label ?? ""}
          placeholder={t("hobbyhub.filters.placePlaceholder")}
          className="min-w-0 flex-1"
          onSelect={({ label, latitude, longitude }) =>
            onPlaceChange({ label, latitude, longitude })
          }
          // A street without a house number is a place to measure from too.
          isStreetAllowed
        />
        {place ? (
          <Button
            variant="ghost"
            size="icon"
            className="size-11 shrink-0 md:size-9"
            aria-label={t("hobbyhub.filters.placeClear")}
            onClick={() => onPlaceChange(null)}
          >
            <X aria-hidden />
          </Button>
        ) : null}
      </div>
      {place ? (
        <div
          role="group"
          aria-label={t("hobbyhub.filters.radius")}
          className="flex flex-wrap gap-2 pt-1.5"
        >
          {radiusOptions.map((km) => (
            <FilterChip
              key={km}
              pressed={radiusKm === km}
              onPressedChange={() => onRadiusChange(km)}
            >
              {t("hobbyhub.filters.radiusOption", { km })}
            </FilterChip>
          ))}
        </div>
      ) : null}
    </div>
  )
}
