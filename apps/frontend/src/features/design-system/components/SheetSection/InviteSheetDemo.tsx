import { useState } from "react"
import { ArrowUpToLine, Megaphone } from "lucide-react"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { PremiumChoice } from "@/components/hobbyhub/premium/PremiumChoice"
import { ShareEventSheet } from "@/components/hobbyhub/ShareEventSheet"
import { Button } from "@/components/ui/button"

const RENEWS_AT = new Date(2027, 0, 20)

/** "Pozvat lidi" of Moje akce: the message for friends, and under it the people around. */
export function InviteSheetDemo({ isMember }: { isMember: boolean }) {
  const [isOpen, setIsOpen] = useState(false)
  const close = () => setIsOpen(false)
  const forMember = (label: string) =>
    isMember
      ? {
          allowance: { remaining: 2, limit: 3, renewsAt: RENEWS_AT },
          action: (
            <Button
              variant="outline"
              className="w-full"
              onClick={close}
            >
              {label}
            </Button>
          ),
        }
      : {}

  return (
    <ShareEventSheet
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button variant="outline">{isMember ? "Pozvat lidi, s Premium" : "Pozvat lidi"}</Button>
      }
      title="Pozvat lidi"
      description="Začíná zítra a do minima chybí 2 lidé."
      message="Nedělní deskovky (neděle 14:00), chybí 2. Potvrď, jestli jdeš:"
      url="https://hobbyhub.cz/akce/nedelni-deskovky"
      more={
        <div className="flex flex-col gap-4">
          <h3 className="typo-h3 text-foreground">Nestačí známí? Oslovte lidi z okolí</h3>
          <div className="flex flex-col gap-6">
            <PremiumChoice
              icon={Megaphone}
              title="Propagovat akci"
              text="Pozvánku může dostat až 50 lidí z okolí, e-mailem a do zvonečku."
              {...forMember("Propagovat")}
            />
            <PremiumChoice
              icon={ArrowUpToLine}
              title="Topovat akci"
              text="V seznamech bude akce mezi prvními až do svého začátku."
              {...forMember("Topovat")}
            />
            {isMember ? null : (
              <PremiumButton
                hasHint={false}
                className="w-full"
                onClick={close}
              >
                Odemknout s Premium
              </PremiumButton>
            )}
          </div>
        </div>
      }
    />
  )
}
