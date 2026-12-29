import { useState } from "react"

import { DayBars } from "@/components/hobbyhub/charts/DayBars"
import { HeadStartBand } from "@/components/hobbyhub/premium/HeadStartBand"
import { NameMedal } from "@/components/hobbyhub/premium/NameMedal"
import { PremiumConfetti } from "@/components/hobbyhub/premium/PremiumConfetti"
import { Button } from "@/components/ui/button"

import { Example } from "@/features/design-system/components/Example"

const VIEWS = [4, 9, 12, 7, 15, 22, 18, 0, 26, 14]

/** What premium adds around an event, and the confetti after paying for it. */
export function PremiumExtrasExample() {
  // Each click mounts it anew, which fires another shot.
  const [shots, setShots] = useState(0)

  return (
    <>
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
