import { useTranslation } from "react-i18next"

import { EventPin } from "@/components/hobbyhub/map/EventPin"
import { FreeSeatsLabel } from "@/components/hobbyhub/seats/FreeSeatsLabel"
import { SeatMeter } from "@/components/hobbyhub/seats/SeatMeter"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { Example } from "@/features/design-system/components/Example"

const SEATS = 10
/** One minimum no row but the full one reaches, and one every row does: the same free seat drawn both ways. */
const MINIMUMS = [10, 5]
const FREE_COUNTS = [5, 4, 3, 2, 1, 0]

/** Every count of free seats as it is drawn and said, the table of DESIGN.md. */
export function SeatCountsExample() {
  const { t } = useTranslation()

  return (
    <Example label="Volná místa podle počtu, akce pro 10 lidí: kroužky se řídí minimem, slova jen počtem volných míst">
      {/* The table clips what hangs over its edge, and the last pin has a shadow. */}
      <Table className="mb-6">
        <TableHeader>
          <TableRow>
            <TableHead>Volná místa</TableHead>
            {MINIMUMS.map((min) => (
              <TableHead key={min}>Kroužky, minimum {min}</TableHead>
            ))}
            <TableHead>Slova pro hráče</TableHead>
            <TableHead>Špendlík na mapě</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {FREE_COUNTS.map((free, index) => (
            <TableRow key={free}>
              <TableCell>{index === 0 ? `${free} a více` : free}</TableCell>
              {MINIMUMS.map((min) => (
                <TableCell key={min}>
                  <SeatMeter
                    size="sm"
                    taken={SEATS - free}
                    min={min}
                    max={SEATS}
                  />
                </TableCell>
              ))}
              <TableCell>
                <FreeSeatsLabel
                  taken={SEATS - free}
                  max={SEATS}
                  size="sm"
                />
              </TableCell>
              <TableCell>
                <EventPin
                  activity="florbal"
                  title="Florbal"
                  seatsLabel={
                    free > 0
                      ? t("events.map.free", { count: free })
                      : t("hobbyhub.capacity.freeNone")
                  }
                  state={free > 0 ? "open" : "closed"}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Example>
  )
}
