import { Navigation } from "lucide-react"

import { NextEventButton } from "@/components/hobbyhub/cards/NextEventButton"
import { NextEventCard } from "@/components/hobbyhub/cards/NextEventCard"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

import { Example } from "@/features/design-system/components/Example"
import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

/** The next event of Moje akce, as the one who goes and as the one who runs it. */
export function NextEventSection() {
  return (
    <ShowcaseSection
      id="nejblizsi-akce"
      title="Nejbližší akce"
      description="Nahoře v Moje akce, na stejném povrchu jako hrdinská plocha, nikdy vedle ní. Hlavní tlačítko je to, co je potřeba udělat. Fialová na tomto povrchu je signal-accent."
    >
      <Example label="Jdu na ni">
        <div className="w-full">
          <NextEventCard
            countdown="Začíná za 3 hodiny"
            when="Dnes 18:00"
            title="Sobotní florbal"
            place="Hala Jeseniova, Praha 3 · do 19:30"
            summary="Jde vás 10, zbývají poslední 2 místa"
            taken={10}
            min={8}
            max={12}
          >
            <NextEventButton tone="primary">Zobrazit akci</NextEventButton>
            <NextEventButton>
              <Navigation aria-hidden />
              Navigovat
            </NextEventButton>
            <NextEventButton tone="ghost">Nemůžu přijít</NextEventButton>
          </NextEventCard>
        </div>
      </Example>
      <Example label="Pořádám a chybí lidé; akce je propagovaná (korunka za názvem)">
        <div className="w-full">
          <NextEventCard
            countdown="Začíná zítra"
            when="Zítra 14:00"
            title="Nedělní deskovky"
            isPromoted
            place="Kavárna Pod Lípou, Praha 2 · do 18:00"
            summary="Obsazeno 3 z 8, do minima chybí 2"
            badge={<StatusBadge status="hosting" />}
            taken={3}
            min={5}
            max={8}
          >
            <NextEventButton tone="primary">Pozvat lidi</NextEventButton>
            <NextEventButton>Zobrazit akci</NextEventButton>
          </NextEventCard>
        </div>
      </Example>
    </ShowcaseSection>
  )
}
