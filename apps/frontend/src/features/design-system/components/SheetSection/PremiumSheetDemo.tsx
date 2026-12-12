import { useState } from "react"

import { PremiumAllowance } from "@/components/hobbyhub/premium/PremiumAllowance"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

/** The sheet of a premium feature: the gold header and the uses left. */
export function PremiumSheetDemo() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={<PremiumButton>Propagovat akci</PremiumButton>}
      title="Propagace akce"
      premium={{ figure: "7", text: "lidí pozveme na vaši akci" }}
      footer={
        <Button
          className="w-full"
          onClick={() => setIsOpen(false)}
        >
          Propagovat akci
        </Button>
      }
    >
      <PremiumAllowance
        remaining={2}
        limit={3}
        label="Do 23. prosince vám zbývají 2 propagace z 3."
      />
    </ResponsiveSheet>
  )
}
