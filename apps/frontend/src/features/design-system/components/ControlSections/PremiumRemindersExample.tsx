import { PremiumIntroBubble } from "@/components/hobbyhub/premium/reminders/PremiumIntroBubble"
import { PremiumReminder } from "@/components/hobbyhub/premium/reminders/PremiumReminder"
import { PremiumTag } from "@/components/hobbyhub/premium/reminders/PremiumTag"
import { premiumToast } from "@/components/hobbyhub/premium/reminders/premiumToast"
import { Button } from "@/components/ui/button"

import { Example } from "@/features/design-system/components/Example"

/** How a member is reminded of what they have thanks to premium. */
export function PremiumRemindersExample() {
  return (
    <>
      <Example label="Štítek Premium (PremiumTag): u nadpisu toho, co vidí jen člen">
        <div className="flex w-full max-w-md flex-wrap items-center justify-between gap-2">
          <p className="typo-h3 text-foreground">Složení účastníků</p>
          <PremiumTag />
        </div>
      </Example>
      <Example label="Připomenutí premia (PremiumReminder): věta u seznamu, jen nad limitem bez premia">
        <PremiumReminder>
          Máte 5 vypsaných akcí. Bez Premium byste jich mohli mít jen 3.
        </PremiumReminder>
      </Example>
      <Example label="Bublina prvního setkání (PremiumIntroBubble): jednou pod tím, co Premium odemklo">
        <PremiumIntroBubble
          title="Tohle vám odemklo Premium"
          text="Každý den vidíte, kolik lidí si vaši akci otevřelo."
          action={
            <Button
              variant="outline"
              size="sm"
            >
              Rozumím
            </Button>
          }
        />
      </Example>
      <Example label="Oznámení premia (premiumToast): náskok právě přinesl místo">
        <Button
          variant="outline"
          onClick={() =>
            premiumToast({
              title: "Místo je vaše",
              text: "Ostatní by se o něm dozvěděli až za 9 minut.",
            })
          }
        >
          Ukázat oznámení
        </Button>
      </Example>
    </>
  )
}
