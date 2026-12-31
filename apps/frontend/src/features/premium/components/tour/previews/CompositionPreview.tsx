import { useTranslation } from "react-i18next"

import { PreviewPanel } from "@/features/premium/components/tour/previews/PreviewPanel"

export function CompositionPreview() {
  const { t } = useTranslation()
  const figures = [
    { value: t("premium.tour.samples.age"), label: t("events.detail.stats.medianAgeLabel") },
    { value: "5", label: t("events.detail.stats.male") },
    { value: "4", label: t("events.detail.stats.female") },
  ]

  return (
    <PreviewPanel title={t("events.detail.stats.title")}>
      <ul className="flex flex-wrap gap-x-8 gap-y-3">
        {figures.map(({ value, label }) => (
          <li
            key={label}
            className="flex flex-col"
          >
            <span className="typo-numeral">{value}</span>
            <span className="typo-small text-muted-foreground">{label}</span>
          </li>
        ))}
      </ul>
    </PreviewPanel>
  )
}
