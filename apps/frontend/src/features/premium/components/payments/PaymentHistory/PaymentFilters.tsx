import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PageTab } from "@/components/hobbyhub/navigation/PageTab"
import { PageTabs } from "@/components/hobbyhub/navigation/PageTabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { PAYMENT_KINDS, type PaymentFilter } from "@/features/premium/api/premiumSchemas"

const ALL_YEARS = "all"

type PaymentFiltersProps = {
  filter: PaymentFilter
  /** The years with a payment, the latest first. */
  years: number[]
  onYearChange: (year: number | undefined) => void
}

/** What was paid for, as links because it lives in the URL, and the year. */
export function PaymentFilters({ filter, years, onYearChange }: PaymentFiltersProps) {
  const { t } = useTranslation()
  // One year is no choice, unless a link brought another one here.
  const hasYearChoice = years.length > 1 || filter.year !== undefined
  const offered =
    filter.year === undefined || years.includes(filter.year)
      ? years
      : [filter.year, ...years].sort((a, b) => b - a)

  return (
    <div className="flex flex-wrap items-center gap-2">
      <PageTabs label={t("premium.payments.filter.kind")}>
        <PageTab
          to={ROUTES.payments}
          search={{ year: filter.year }}
          isActive={filter.kind === undefined}
        >
          {t("premium.payments.filter.all")}
        </PageTab>
        {PAYMENT_KINDS.map((kind) => (
          <PageTab
            key={kind}
            to={ROUTES.payments}
            search={{ kind, year: filter.year }}
            isActive={filter.kind === kind}
          >
            {t(`premium.payments.filter.${kind}`)}
          </PageTab>
        ))}
      </PageTabs>
      {hasYearChoice ? (
        <Select
          value={filter.year === undefined ? ALL_YEARS : String(filter.year)}
          onValueChange={(value) => onYearChange(value === ALL_YEARS ? undefined : Number(value))}
        >
          <SelectTrigger
            size="sm"
            aria-label={t("premium.payments.filter.year")}
            className="rounded-full px-3 typo-label data-[size=sm]:h-11 md:data-[size=sm]:h-9"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_YEARS}>{t("premium.payments.filter.allYears")}</SelectItem>
            {offered.map((year) => (
              <SelectItem
                key={year}
                value={String(year)}
              >
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
    </div>
  )
}
