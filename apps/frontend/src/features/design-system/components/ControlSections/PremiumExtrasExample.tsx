import { useState } from "react"
import { CalendarCheck, Crown } from "lucide-react"

import { DayBars } from "@/components/hobbyhub/charts/DayBars"
import { HeadStartBand } from "@/components/hobbyhub/premium/HeadStartBand"
import { NameMedal } from "@/components/hobbyhub/premium/NameMedal"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { PremiumConfetti } from "@/components/hobbyhub/premium/PremiumConfetti"
import { PremiumLimitRow } from "@/components/hobbyhub/premium/PremiumLimitRow"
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
            title="Vlastníte skupinu Volejbal Letná"
            text="Bez Premium můžete mít jednu. Do cizích skupin vstupujete dál bez omezení."
            action={
              <div className="flex flex-wrap items-center gap-2">
                <PremiumButton size="sm">Bez omezení</PremiumButton>
                <Button
                  variant="ghost"
                  size="sm"
                >
                  Najít skupinu
                </Button>
              </div>
            }
          />
        </div>
      </Example>
      <Example label="Řádek okna limitu (PremiumLimitRow): co člověk už má, a ve zlatém rámečku to, co přidává s premiem">
        <ul className="flex w-full max-w-md flex-col gap-2">
          <PremiumLimitRow
            icon={CalendarCheck}
            title="Plavání před prací"
            detail="čt 31. 12. v 6:45"
          />
          <PremiumLimitRow
            icon={Crown}
            title="Nedělní basket"
            detail="ne 17. 1. v 10:00 · zveřejníte s Premium"
            isWaiting
          />
        </ul>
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
