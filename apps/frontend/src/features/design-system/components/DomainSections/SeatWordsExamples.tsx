import { FreeSeatsLabel } from "@/components/hobbyhub/seats/FreeSeatsLabel"
import { MinimumLabel } from "@/components/hobbyhub/seats/MinimumLabel"
import { RosterSummary } from "@/components/hobbyhub/seats/RosterSummary"

import { Example } from "@/features/design-system/components/Example"

/** What the seats say in words: to a player, and to the organizer. */
export function SeatWordsExamples() {
  return (
    <>
      <Example label="Volná místa pro hráče: počet, poslední místa, plno, probíhá; souhrn velké soupisky">
        <div className="flex w-full flex-col gap-3">
          <div className="flex flex-wrap items-center gap-6">
            {[2, 5, 7, 8].map((taken) => (
              <FreeSeatsLabel
                key={taken}
                taken={taken}
                max={8}
              />
            ))}
            <FreeSeatsLabel
              taken={5}
              max={8}
              phase="running"
            />
          </div>
          <RosterSummary
            taken={9}
            min={12}
            max={20}
          />
        </div>
      </Example>
      <Example label="Minimum pro organizátora: jen u vlastních akcí">
        <div className="flex flex-wrap items-center gap-6">
          {[2, 7, 8].map((taken) => (
            <MinimumLabel
              key={taken}
              taken={taken}
              min={6}
              max={8}
            />
          ))}
        </div>
      </Example>
    </>
  )
}
