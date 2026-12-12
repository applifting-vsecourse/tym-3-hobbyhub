import { useId, useState } from "react"
import { useTranslation } from "react-i18next"

import { FilterChip } from "@/components/hobbyhub/filters/FilterChip"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type RangeKind = "price" | "duration" | "capacity"

type RangePreset = { key: string; from: string; to: string }

/**
 * The ready-made choices of each range (#214): most people pick one of these
 * instead of typing numbers. The edges are inclusive and meet, so every event
 * falls into at least one choice. Price in CZK, duration in hours.
 */
const RANGE_PRESETS = {
  price: [
    { key: "free", from: "", to: "0" },
    { key: "upTo100", from: "", to: "100" },
    { key: "upTo300", from: "", to: "300" },
    { key: "from300", from: "300", to: "" },
  ],
  duration: [
    { key: "upTo1", from: "", to: "1" },
    { key: "from1To2", from: "1", to: "2" },
    { key: "from2To4", from: "2", to: "4" },
    { key: "from4", from: "4", to: "" },
  ],
  capacity: [
    { key: "upTo6", from: "", to: "6" },
    { key: "from7To12", from: "7", to: "12" },
    { key: "from13", from: "13", to: "" },
  ],
} as const satisfies Record<RangeKind, readonly RangePreset[]>

type RangeFieldProps = {
  kind: RangeKind
  /** What the server takes of the range (`RANGE_LIMITS`). */
  limit: { max: number; isInteger: boolean }
  label: string
  from: string
  to: string
  step: string
  onChange: (range: { from: string; to: string }) => void
}

/**
 * One range as a row of ready-made choices; "Vlastní" opens a "from" and a "to"
 * field for anything else. A range typed by hand (or read from a link) that no
 * choice matches opens the fields by itself, so it can always be seen and fixed.
 */
export function RangeField({ kind, limit, label, from, to, step, onChange }: RangeFieldProps) {
  const { t } = useTranslation()
  const rangeId = useId()
  const presets: readonly RangePreset[] = RANGE_PRESETS[kind]
  const matches = (preset: RangePreset) => preset.from === from && preset.to === to
  const hasCustomValue = (from !== "" || to !== "") && !presets.some(matches)
  const [isCustomOpen, setIsCustomOpen] = useState(false)
  // Typing opens the fields for good: they must not vanish when the text is
  // cleared or happens to equal a choice.
  const isCustomShown = isCustomOpen || hasCustomValue
  const type = (next: { from: string; to: string }) => {
    setIsCustomOpen(true)
    onChange(next)
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 typo-small text-foreground">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {presets.map((preset) => (
          <FilterChip
            key={preset.key}
            pressed={matches(preset)}
            onPressedChange={(isPressed) => {
              setIsCustomOpen(false)
              onChange(isPressed ? { from: preset.from, to: preset.to } : { from: "", to: "" })
            }}
          >
            {t(`hobbyhub.filters.preset.${kind}.${preset.key}`)}
          </FilterChip>
        ))}
        <FilterChip
          pressed={isCustomShown}
          onPressedChange={(isPressed) => {
            setIsCustomOpen(isPressed)
            if (!isPressed) onChange({ from: "", to: "" })
          }}
        >
          {t("hobbyhub.filters.preset.custom")}
        </FilterChip>
      </div>
      {isCustomShown ? (
        <div className="grid grid-cols-2 gap-3">
          {(["from", "to"] as const).map((end) => (
            <div
              key={end}
              className="flex min-w-0 flex-col gap-1.5"
            >
              <Label htmlFor={`${rangeId}-${end}`}>
                {t(end === "from" ? "hobbyhub.filters.rangeFrom" : "hobbyhub.filters.rangeTo")}
              </Label>
              <Input
                id={`${rangeId}-${end}`}
                type="number"
                inputMode={limit.isInteger ? "numeric" : "decimal"}
                min={0}
                max={limit.max}
                step={step}
                aria-label={`${label}: ${t(end === "from" ? "hobbyhub.filters.rangeFrom" : "hobbyhub.filters.rangeTo")}`}
                value={end === "from" ? from : to}
                onChange={(event) =>
                  type(
                    end === "from"
                      ? { from: event.target.value, to }
                      : { from, to: event.target.value },
                  )
                }
              />
            </div>
          ))}
        </div>
      ) : null}
    </fieldset>
  )
}
