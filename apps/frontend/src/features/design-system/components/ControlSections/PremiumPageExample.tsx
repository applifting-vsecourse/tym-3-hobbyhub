import { GoldSurfaceButton } from "@/components/hobbyhub/premium/page/GoldSurfaceButton"
import { HeadStartAxis } from "@/components/hobbyhub/premium/page/HeadStartAxis"
import { PremiumHero } from "@/components/hobbyhub/premium/page/PremiumHero"

import { Example } from "@/features/design-system/components/Example"

/** What only the page of premium uses, for someone without it. */
export function PremiumPageExample() {
  return (
    <>
      <Example label="Zlatý úvod (PremiumHero): začátek stránky Premium pro toho, kdo ho nemá; tlačítko na zlaté je GoldSurfaceButton">
        <div className="w-full overflow-hidden rounded-xl border border-border">
          <PremiumHero
            title="HobbyHub Premium"
            claim="Více hraní, méně shánění"
            text="O volném místě se dozvíte dřív než ostatní a na vlastní akci pozvete lidi z okolí."
            action={<GoldSurfaceButton>Předplatit za 99 Kč měsíčně</GoldSurfaceButton>}
            note="Zrušíte kdykoli"
            preview={<p className="typo-body text-muted-foreground">Ukázka z aplikace</p>}
          />
        </div>
      </Example>
      <Example label="Osa náskoku (HeadStartAxis): kdy se o volném místě dozví člen a kdy ostatní">
        <HeadStartAxis
          start={{ time: "18:30", text: "Místo se uvolnilo a dali jsme vám vědět" }}
          end={{ time: "18:45", text: "Dozví se to ostatní" }}
          lead="15 minut náskok"
        />
      </Example>
    </>
  )
}
