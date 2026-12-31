import { cn } from "@/lib/utils"

import { Example } from "@/features/design-system/components/Example"
import { ColorPanel } from "@/features/design-system/components/FoundationSections/ColorPanel"
import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

const TYPE_STYLES = [
  {
    name: "Display",
    className: "typo-display",
    spec: "Outfit SemiBold, 44/48, −2 %",
    sample: "Rozpis a soupiska",
  },
  {
    name: "Brand",
    className: "typo-brand",
    spec: "Outfit SemiBold, 58 → 92, −3,5 %, jen úvod Premium",
    sample: "Premium",
  },
  {
    name: "H1",
    className: "typo-h1",
    spec: "Outfit SemiBold, 32/38, −1,5 %",
    sample: "Čtvrteční florbal",
  },
  { name: "H2", className: "typo-h2", spec: "Outfit SemiBold, 24/30", sample: "Dnes večer" },
  { name: "H3", className: "typo-h3", spec: "Outfit Medium, 20/26", sample: "Karta akce" },
  {
    name: "Title",
    className: "typo-title",
    spec: "Outfit Medium, 17/22",
    sample: "Deskovky v herně",
  },
  {
    name: "Numeral",
    className: "typo-numeral",
    spec: "Outfit SemiBold, 32/32, −2 %",
    sample: "7/10",
  },
  { name: "Time", className: "typo-time", spec: "Outfit SemiBold, 28/30, −2 %", sample: "19:00" },
  {
    name: "Body L",
    className: "typo-body-lg",
    spec: "Inter Regular, 17/26",
    sample: "Pravidelná skupina hledá dva hráče na čtvrteční zápas.",
  },
  {
    name: "Body",
    className: "typo-body",
    spec: "Inter Regular, 15/22",
    sample: "Přijď se podívat, nikdo tě nebude zkoušet z úrovně.",
  },
  {
    name: "Label L",
    className: "typo-label-lg",
    spec: "Inter Medium, 15/22",
    sample: "Popisek pole",
  },
  {
    name: "Label",
    className: "typo-label",
    spec: "Inter Medium, 14/20",
    sample: "Požádat o účast",
  },
  {
    name: "Small",
    className: "typo-small",
    spec: "Inter Regular, 13/18",
    sample: "Hala ZŠ Dolní, pokročilí",
  },
  {
    name: "Caption",
    className: "typo-caption",
    spec: "Inter Medium, 12/16, +2 %",
    sample: "Čeká na schválení",
  },
]

// The landing page's own scale; each style steps up from a phone to a desktop.
const LANDING_TYPE_STYLES = [
  { name: "Poster", className: "typo-poster", spec: "68 → 60–156, −4 %", sample: "ve čtvrtek?" },
  { name: "Section", className: "typo-section", spec: "26 → 28–38, −3 %", sample: "Top akce" },
  {
    name: "Section L",
    className: "typo-section-lg",
    spec: "30–46, −3 %",
    sample: "Čtvrtek 17. prosince",
  },
  { name: "Invite", className: "typo-invite", spec: "28 → 34, −2 %", sample: "Začni ty." },
  { name: "Frame", className: "typo-frame", spec: "24 → 30, −2 %", sample: "Jak to funguje" },
  { name: "Day", className: "typo-day", spec: "32 → 44", sample: "17" },
  { name: "Clock", className: "typo-clock", spec: "28 → 40", sample: "18:30" },
  { name: "Event", className: "typo-event", spec: "18 → 24", sample: "Čtvrteční florbal" },
  { name: "Card title", className: "typo-card-title", spec: "19/24", sample: "Okruh kolem Slap" },
  { name: "Ticket time", className: "typo-ticket-time", spec: "22/24", sample: "19:00" },
  { name: "Ticket title", className: "typo-ticket-title", spec: "18/23", sample: "Deskovky" },
  { name: "Lead", className: "typo-lead", spec: "16 → 19/28", sample: "Všude je ještě místo." },
  { name: "Text", className: "typo-text", spec: "16/25", sample: "Datum už máš předvyplněné." },
  { name: "Action", className: "typo-action", spec: "SemiBold 16/20", sample: "Najít akci" },
  { name: "Note", className: "typo-note", spec: "14/18", sample: "so 19. 12. · 17:00" },
]

const SPACES = [
  { name: "space/1", px: 4, className: "w-1" },
  { name: "space/2", px: 8, className: "w-2" },
  { name: "space/3", px: 12, className: "w-3" },
  { name: "space/4", px: 16, className: "w-4" },
  { name: "space/6", px: 24, className: "w-6" },
  { name: "space/8", px: 32, className: "w-8" },
  { name: "space/12", px: 48, className: "w-12" },
]

const RADII = [
  { name: "sm", value: "8 px", className: "rounded-sm" },
  { name: "md", value: "12 px", className: "rounded-md" },
  { name: "lg", value: "16 px", className: "rounded-lg" },
  { name: "xl", value: "24 px", className: "rounded-xl" },
  { name: "tile", value: "20 px", className: "rounded-tile" },
  { name: "frame", value: "28 px", className: "rounded-frame" },
  { name: "pill", value: "pill", className: "rounded-full" },
]

export function FoundationSections() {
  return (
    <>
      <ShowcaseSection
        id="barvy"
        title="Barvy"
        description="Dva režimy, jedna sada proměnných. Fialová je akce, grafit a čárkování jsou nedostatek, zelená a cihlová červená jsou stavy."
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <ColorPanel mode="light" />
          <ColorPanel mode="dark" />
        </div>
      </ShowcaseSection>

      <ShowcaseSection
        id="typografie"
        title="Typografie"
        description="Nadpisy a čísla v Outfit, ostatní text v Inter. Čas a počet míst mají vlastní styly, protože jsou hlavním obsahem karty. Třídy typo-*."
      >
        <dl className="flex flex-col">
          {[...TYPE_STYLES, ...LANDING_TYPE_STYLES].map((style) => (
            <div
              key={style.name}
              className="grid gap-2 border-b border-border py-3 sm:grid-cols-[12rem_1fr] sm:items-center"
            >
              <dt className="flex flex-col">
                <span className="typo-label text-foreground">
                  {style.name}{" "}
                  <code className="typo-caption text-muted-foreground">{style.className}</code>
                </span>
                <span className="typo-caption text-muted-foreground">{style.spec}</span>
              </dt>
              <dd className={cn(style.className, "text-foreground")}>{style.sample}</dd>
            </div>
          ))}
        </dl>
      </ShowcaseSection>

      <ShowcaseSection
        id="mezery"
        title="Mezery, poloměry a stín"
        description="Čtyřbodová stupnice mezer, hierarchie poloměrů (pole a tlačítka md, karty lg, karta akce a dialogy xl, místa a filtry pill) a jediný stín pro plovoucí prvky."
      >
        <Example label="Mezery">
          <ul className="flex flex-col gap-3">
            {SPACES.map((space) => (
              <li
                key={space.name}
                className="flex items-center gap-4"
              >
                <span className={cn("h-3 rounded-full bg-primary", space.className)} />
                <span className="typo-small text-muted-foreground">
                  {space.name} · {space.px} px
                </span>
              </li>
            ))}
          </ul>
        </Example>
        <Example label="Poloměry">
          {RADII.map((radius) => (
            <div
              key={radius.name}
              className="flex flex-col items-center gap-1"
            >
              <span className={cn("size-12 border border-ring bg-accent", radius.className)} />
              <span className="typo-caption text-foreground">{radius.name}</span>
              <span className="typo-caption text-muted-foreground">{radius.value}</span>
            </div>
          ))}
        </Example>
        <Example label="Stín: float">
          <div className="flex flex-col gap-1 rounded-lg border border-border bg-popover px-3 py-2 shadow-float">
            <span className="typo-label text-popover-foreground">Pin, popover, dialog</span>
            <span className="typo-small text-muted-foreground">Nic jiného stín nemá.</span>
          </div>
        </Example>
      </ShowcaseSection>
    </>
  )
}
