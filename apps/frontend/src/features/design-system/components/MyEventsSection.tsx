import type { ReactNode } from "react"

import { Example } from "@/features/design-system/components/Example"
import { AlignedRowsExample } from "@/features/design-system/components/MyEventsSection/AlignedRowsExample"
import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

type MyEventsSectionProps = {
  reminders: ReactNode
  /** What stands in place of the next event while there is none. */
  noNextEvent: ReactNode
}

/** The rest of Moje akce under the next event; the event feature hands in its own parts. */
export function MyEventsSection({ reminders, noNextEvent }: MyEventsSectionProps) {
  return (
    <ShowcaseSection
      id="moje-akce"
      title="Moje akce"
      description="Pod nejbližší akcí jsou další akce jako řádky, vedle nich K vyřízení a Uložené. Každá akce je na stránce jednou a štítek říká, jestli na ni jdu, pořádám ji, nebo čekám."
    >
      <AlignedRowsExample />
      <Example label="K vyřízení: od šířky lg v postranním sloupci, na telefonu jeden řádek s počtem, který se rozbalí; když se nenačte, řekne to">
        {reminders}
      </Example>
      <Example label="Když nic nečeká: místo nejbližší akce čárkovaná výzva">
        <div className="w-full">{noNextEvent}</div>
      </Example>
    </ShowcaseSection>
  )
}
