import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import type { Landing } from "@/features/landing/api/landingSchemas"

/** The visitor's choice of a city, under the title of "Ve tvém okolí". */
export function CityPicker({
  city,
  cities,
  onChange,
}: {
  city: string
  cities: Landing["cities"]
  onChange: (city: string) => void
}) {
  const { t } = useTranslation()
  const id = useId()
  const options = cities.some((option) => option.city === city)
    ? cities
    : [{ city, eventCount: 0 }, ...cities]

  return (
    <>
      <Label
        htmlFor={id}
        className="typo-note text-muted-foreground"
      >
        {t("landing.near.cityLabel")}
      </Label>
      <Select
        value={city}
        onValueChange={onChange}
      >
        <SelectTrigger
          id={id}
          className="bg-transparent text-base"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              key={option.city}
              value={option.city}
            >
              {option.eventCount > 0
                ? t("landing.near.cityOption", { city: option.city, count: option.eventCount })
                : option.city}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  )
}
