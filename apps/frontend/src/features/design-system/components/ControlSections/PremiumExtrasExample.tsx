import { useState } from "react"

import { DayBars } from "@/components/hobbyhub/charts/DayBars"
import { HeadStartBand } from "@/components/hobbyhub/premium/HeadStartBand"
import { NameMedal } from "@/components/hobbyhub/premium/NameMedal"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { PremiumCard } from "@/components/hobbyhub/premium/PremiumCard"
import { PremiumConfetti } from "@/components/hobbyhub/premium/PremiumConfetti"
import { PremiumNotice } from "@/components/hobbyhub/premium/PremiumNotice"
import { Button } from "@/components/ui/button"

import { Example } from "@/features/design-system/components/Example"

const VIEWS = [4, 9, 12, 7, 15, 22, 18, 0, 26, 14]

/** What premium adds around an event, and the confetti after paying for it. */
export function PremiumExtrasExample() {
  // Each click mounts it anew, which fires another shot.
  const [shots, setShots] = useState(0)

  return (
    <>
      <Example label="Upozornění premium (PremiumNotice): klidná nabídka pod soupiskou vlastní akce, které chybí hráči; zavřít ji jde na týden">
        <div className="w-full max-w-md">
          <PremiumNotice
            title="Do začátku zbývají 3 dny a chybí 3 hráči"
            text="S Premium pozvete až 50 lidí z okolí, kteří mají tuhle aktivitu mezi oblíbenými."
            action={<PremiumButton size="sm">Propagovat akci</PremiumButton>}
            dismiss={{ label: "Skrýt na týden", onDismiss: () => undefined }}
          />
        </div>
      </Example>
      <Example label="Upozornění premium u limitu: vedle cesty k premiu vždy i cesta, která nic nestojí; zůstává, dokud limit platí">
        <div className="w-full max-w-md">
          <PremiumNotice
            title="Hlídáte už Páteční basketbal"
            text="Bez Premium jde hlídat jen jedna akce. Můžete ji vyměnit za tuhle."
            action={
              <div className="flex flex-wrap items-center gap-2">
                <PremiumButton size="sm">Bez omezení</PremiumButton>
                <Button
                  variant="ghost"
                  size="sm"
                >
                  Hlídat radši tuhle
                </Button>
              </div>
            }
          />
        </div>
      </Example>
      <Example label="Členská karta v pozvánce na úvodní stránce (PremiumCard s titleAs): místo jména čeká na nového člena">
        <div className="w-full max-w-md">
          <PremiumCard
            title="HobbyHub Premium"
            titleAs="p"
            name="Tady může být vaše jméno"
            detail="99 Kč měsíčně"
          />
        </div>
      </Example>
      <Example label="Medaile za jménem (NameMedal): organizátor na kartě akce">
        <p className="typo-body text-foreground">
          Pořádá Tereza Malá
          <NameMedal isPremium /> · 150 Kč
        </p>
      </Example>
      <Example label="Pás s náskokem (HeadStartBand): uvolnilo se místo a člověk s premiem to ví dřív než ostatní">
        <div className="w-full max-w-2xl">
          <HeadStartBand
            title="Uvolnilo se místo a máte náskok"
            figure="12 min"
            text="než dáme vědět ostatním"
            action={<Button>Požádat o účast</Button>}
          />
        </div>
      </Example>
      <Example label="Sloupce po dnech (DayBars): zobrazení akce ve statistikách, nejvýš 14 dní">
        <DayBars
          className="w-full max-w-md"
          label="Zobrazení po dnech"
          bars={VIEWS.map((value, index) => ({
            key: String(index),
            value,
            figure: String(value),
            label: `${17 + index}.`,
            description: `${17 + index}. prosince: ${value} zobrazení`,
          }))}
        />
      </Example>
      <Example label="Zlaté konfety (PremiumConfetti): jen po zaplacení premia; při omezeném pohybu žádné">
        <Button
          variant="outline"
          onClick={() => setShots((count) => count + 1)}
        >
          Spustit konfety
        </Button>
        {shots > 0 ? <PremiumConfetti key={shots} /> : null}
      </Example>
    </>
  )
}
