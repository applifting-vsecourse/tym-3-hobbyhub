import { useTranslation } from "react-i18next"

import { FormControl, FormLabel, FormMessage } from "@/components/ui/form"
import { Slider } from "@/components/ui/slider"
import {
  TRAVEL_RADIUS_MAX_KM,
  TRAVEL_RADIUS_MIN_KM,
  TRAVEL_RADIUS_STEP_KM,
} from "@/lib/travelRadius"

type TravelRadiusFieldProps = {
  value: number
  onChange: (km: number) => void
  /** Defaults to "Dojezd". */
  label?: string
}

/** Dojezd — how far from the address, the same in the onboarding and in Nastavení. Goes into a `FormItem`. */
export function TravelRadiusField({ value, onChange, label }: TravelRadiusFieldProps) {
  const { t } = useTranslation()
  const name = label ?? t("hobbyhub.travelRadius.label")

  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <FormLabel>{name}</FormLabel>
        <span className="typo-label-lg text-foreground">
          {t("hobbyhub.travelRadius.value", { km: value })}
        </span>
      </div>
      <FormControl>
        <Slider
          aria-label={name}
          min={TRAVEL_RADIUS_MIN_KM}
          max={TRAVEL_RADIUS_MAX_KM}
          step={TRAVEL_RADIUS_STEP_KM}
          value={[value]}
          onValueChange={([km]) => {
            if (km !== undefined) onChange(km)
          }}
        />
      </FormControl>
      <div className="flex justify-between typo-small text-muted-foreground">
        <span>{t("hobbyhub.travelRadius.value", { km: TRAVEL_RADIUS_MIN_KM })}</span>
        <span>{t("hobbyhub.travelRadius.value", { km: TRAVEL_RADIUS_MAX_KM })}</span>
      </div>
      <FormMessage />
    </>
  )
}
