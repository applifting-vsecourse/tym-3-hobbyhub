import { useState } from "react"
import { ArrowUpToLine, Megaphone } from "lucide-react"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { PremiumChoice } from "@/components/hobbyhub/premium/PremiumChoice"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

const RENEWS_AT = new Date(2027, 0, 20)

/** A sheet of premium: the gold header, and two features to choose from with the uses left. */
export function PremiumSheetDemo() {
  const [isOpen, setIsOpen] = useState(false)
  const pick = (label: string) => (
    <Button
      variant="outline"
      className="w-full"
      onClick={() => setIsOpen(false)}
    >
      {label}
    </Button>
  )

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={<PremiumButton>Zviditelnit akci</PremiumButton>}
      title="Zviditelnit akci"
      premium={{ text: "Vyberte, jak akce získá víc hráčů" }}
    >
      <div className="flex flex-col gap-6 pb-1">
        <PremiumChoice
          icon={Megaphone}
          title="Propagovat akci"
          text="Pozvánku může dostat až 50 lidí z okolí, e-mailem a do zvonečku."
          allowance={{ remaining: 2, limit: 3, renewsAt: RENEWS_AT }}
          action={pick("Propagovat")}
        />
        <PremiumChoice
          icon={ArrowUpToLine}
          title="Topovat akci"
          text="V seznamech bude akce mezi prvními až do svého začátku."
          allowance={{ remaining: 0, limit: 3, renewsAt: RENEWS_AT }}
          action={pick("Topovat za 29 Kč")}
        />
      </div>
    </ResponsiveSheet>
  )
}
