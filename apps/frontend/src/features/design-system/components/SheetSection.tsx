import { Button } from "@/components/ui/button"

import { Example } from "@/features/design-system/components/Example"
import { SearchWithFilters } from "@/features/design-system/components/SearchWithFilters"
import { ShareEventDemo } from "@/features/design-system/components/ShareEventDemo"
import { FiltersPanelDemo } from "@/features/design-system/components/SheetSection/FiltersPanelDemo"
import { InviteSheetDemo } from "@/features/design-system/components/SheetSection/InviteSheetDemo"
import { PremiumSheetDemo } from "@/features/design-system/components/SheetSection/PremiumSheetDemo"
import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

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
      <Example label="Prémiová funkce (premium): zlatá hlavička a možnosti k výběru (PremiumChoice) se zbývajícím použitím (PremiumAllowance)">
        <PremiumSheetDemo />
      </Example>
      <Example label="Pozvat lidi v Moje akce: zpráva pro známé zdarma a s hlavním tlačítkem, pod čarou lidé z okolí">
        <InviteSheetDemo isMember={false} />
        <InviteSheetDemo isMember />
      </Example>
    </ShowcaseSection>
  )
}
