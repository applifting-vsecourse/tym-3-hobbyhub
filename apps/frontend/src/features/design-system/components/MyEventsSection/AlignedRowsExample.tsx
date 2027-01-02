import { Ellipsis } from "lucide-react"

import { EventLinkRow } from "@/components/hobbyhub/cards/EventLinkRow"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { Button } from "@/components/ui/button"

import { Example } from "@/features/design-system/components/Example"

// As far apart as they get, so a column that moves with its content shows here.
const ROWS = [
  {
    day: "Dnes",
    time: "18:00",
    title: "Badminton",
    subtitle: "Hala Jeseniova, Praha 3",
    details: "Pořádá Kateřina Vondráčková Nováková · 150 Kč",
    activity: "badminton",
    taken: 1,
    max: 2,
    badge: <StatusBadge status="approved">Jdu</StatusBadge>,
  },
  {
    day: "15. 10.",
    time: "čt 19:00",
    title: "Přebor Prahy ve volejbale smíšených družstev",
    subtitle: "Sportovní areál Strahov, Praha 6, mírně pokročilí",
    details: "Pořádá Jan Novák · 80 Kč",
    activity: "volejbal",
    taken: 14,
    max: 24,
    badge: <StatusBadge status="pending" />,
    hasMenu: true,
  },
  {
    day: "So 24. 10.",
    time: "9:00",
    title: "Běh Stromovkou",
    subtitle: "Stromovka, Praha 7",
    details: "Zdarma",
    activity: "beh",
    taken: 180,
    max: 250,
    badge: <StatusBadge status="hosting" />,
  },
]

/** Rows of one list, each with its menu or the room for it. */
export function AlignedRowsExample() {
  return (
    <Example label="Řádky s odkazem na akci (EventLinkRow): sloupce drží pod sebou, i když má nabídku jen jeden řádek; nad 30 míst se zbytek sečte do „+N“">
      <ul className="w-full">
        {ROWS.map(({ hasMenu, ...row }) => (
          <EventLinkRow
            key={row.title}
            eventId="demo"
            min={2}
            shouldKeepMenuRoom
            menu={
              hasMenu ? (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Možnosti akce ${row.title}`}
                >
                  <Ellipsis className="size-5" />
                </Button>
              ) : undefined
            }
            {...row}
          />
        ))}
      </ul>
    </Example>
  )
}
