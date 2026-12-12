import { useState, type ReactNode } from "react"
import type { TFunction } from "i18next"
import { useTranslation } from "react-i18next"

import { SearchField } from "@/components/hobbyhub/fields/SearchField"
import { FiltersPanel } from "@/components/hobbyhub/filters/FiltersPanel"
import {
  EMPTY_FILTERS,
  FiltersSheet,
  type EventFilters,
} from "@/components/hobbyhub/filters/FiltersSheet"
import { PremiumAllowance } from "@/components/hobbyhub/premium/PremiumAllowance"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { ShareEventSheet } from "@/components/hobbyhub/ShareEventSheet"
import { Button } from "@/components/ui/button"

import { Example, ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

const SAMPLE_EVENT = {
  message: "Čtvrtek florbal, chybí 1. Potvrď, jestli jdeš:",
  url: "https://hobbyhub.cz/akce/ctvrtecni-florbal",
  description:
    "Chybí 1 člověk do minima. Pošli zprávu do skupiny, kde už jste, a zbytek vyřeší odkaz.",
}

// Made-up counts so the button label reacts to the draft, as it will with real data.
function sampleCount(filters: EventFilters) {
  const byActivity = filters.activities.length > 0 ? filters.activities.length * 6 : 24
  return filters.dateFrom || filters.dateTo ? Math.ceil(byActivity / 2) : byActivity
}

function describeFilters(filters: EventFilters, t: TFunction) {
  const parts = [
    ...filters.activities.map((activity) => t(`hobbyhub.activities.${activity}`)),
    filters.dateFrom ? t("events.list.filters.dateFrom", { date: filters.dateFrom }) : "",
    filters.dateTo ? t("events.list.filters.dateTo", { date: filters.dateTo }) : "",
    filters.location,
  ].filter((part) => part !== "")
  return parts.length > 0 ? parts.join(", ") : "žádné"
}

/** Search field whose filter button opens the filters panel. */
export function SearchWithFilters() {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const [filters, setFilters] = useState<EventFilters>(EMPTY_FILTERS)

  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <SearchField
        placeholder="Florbal, Praha 8"
        onOpenFilters={() => setIsOpen(true)}
      />
      <p className="typo-small text-muted-foreground">
        Použité filtry: {describeFilters(filters, t)}
      </p>
      <FiltersSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        value={filters}
        onApply={setFilters}
        countResults={sampleCount}
      />
    </div>
  )
}

/** The same filters open beside the results on a large screen, folded into a strip on demand. */
export function FiltersPanelDemo() {
  const { t } = useTranslation()
  const [filters, setFilters] = useState<EventFilters>(EMPTY_FILTERS)
  const [isExpanded, setIsExpanded] = useState(true)

  return (
    <div className="flex w-full flex-col gap-2">
      <FiltersPanel
        value={filters}
        onApply={setFilters}
        isExpanded={isExpanded}
        onExpandedChange={setIsExpanded}
        activeCount={filters.activities.length + (filters.location ? 1 : 0)}
      />
      <p className="typo-small text-muted-foreground">
        Použité filtry: {describeFilters(filters, t)}
      </p>
    </div>
  )
}

/** Share panel behind any trigger, e.g. the "Sdílet do chatu" button of a free seat. */
export function ShareEventDemo({ trigger }: { trigger: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <ShareEventSheet
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={trigger}
      {...SAMPLE_EVENT}
    />
  )
}

/** The sheet of a premium feature: the gold header and the uses left. */
function PremiumSheetDemo() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={<PremiumButton>Propagovat akci</PremiumButton>}
      title="Propagace akce"
      premium={{ figure: "7", text: "lidí pozveme na vaši akci" }}
      footer={
        <Button
          className="w-full"
          onClick={() => setIsOpen(false)}
        >
          Propagovat akci
        </Button>
      }
    >
      <PremiumAllowance
        remaining={2}
        limit={3}
        label="Do 23. prosince vám zbývají 2 propagace z 3."
      />
    </ResponsiveSheet>
  )
}

export function SheetSection() {
  return (
    <ShowcaseSection
      id="spodni-panel"
      title="Spodní panel (drawer)"
      description="Vedlejší úkoly, které nechávají stránku pod sebou — filtry a sdílení akce. Na telefonu vyjede zespodu a jde stáhnout dolů, od šířky md se otevře jako dialog. Primární akce je dole přes celou šířku."
    >
      <Example label="Filtry — otevře tlačítko filtrů ve vyhledávání">
        <SearchWithFilters />
      </Example>
      <Example label="Filtry v bočním panelu — od šířky xl místo dialogu, lze sbalit">
        <FiltersPanelDemo />
      </Example>
      <Example label="Sdílet do chatu">
        <ShareEventDemo trigger={<Button variant="outline">Sdílet akci</Button>} />
      </Example>
      <Example label="Prémiová funkce (premium): zlatá hlavička a zbývající použití (PremiumAllowance)">
        <PremiumSheetDemo />
      </Example>
    </ShowcaseSection>
  )
}
