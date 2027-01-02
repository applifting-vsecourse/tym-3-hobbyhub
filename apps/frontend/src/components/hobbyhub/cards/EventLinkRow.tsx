import type { ComponentProps, ReactNode } from "react"
import { Link } from "@tanstack/react-router"

import { ScheduleRow } from "@/components/hobbyhub/cards/ScheduleRow"

type EventLinkRowProps = Omit<ComponentProps<typeof ScheduleRow>, "className" | "hasCornerMenu"> & {
  eventId: string
  /** A 44 px menu: over a narrow row's top right corner, beside a wide one. */
  menu?: ReactNode
  /** Another row of the list has a menu, so a wide one without it keeps its room and the seats stay in one column. */
  shouldKeepMenuRoom?: boolean
  /** A button about the event: under the texts of a narrow row, at the end of a wide one. */
  action?: ReactNode
  /** Another row of the list has an action, so a wide one without it keeps its room and the columns line up. */
  shouldKeepActionRoom?: boolean
}

/**
 * A `ScheduleRow` that leads to its event, as an item of a list. What can be
 * done about it stands next to the link, not inside it: a button in an anchor is
 * not valid HTML, and a tap on it must not open the detail. The item measures
 * itself and switches at the same 48rem as the row.
 */
export function EventLinkRow({
  eventId,
  menu,
  shouldKeepMenuRoom = false,
  action,
  shouldKeepActionRoom = false,
  ...row
}: EventLinkRowProps) {
  return (
    <li className="@container relative border-t border-border">
      <div className="flex flex-col @3xl:flex-row @3xl:items-center @3xl:gap-1">
        <Link
          to="/events/$eventId"
          params={{ eventId }}
          className="-ml-3 block min-w-0 flex-1 rounded-lg pr-1 pl-3 transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ScheduleRow
            {...row}
            className="border-t-0"
            hasCornerMenu={Boolean(menu)}
          />
        </Link>
        {action ? (
          // One width for every button: a longer one would push its row out of line.
          <div className="pb-3 pl-27 @3xl:flex @3xl:w-50 @3xl:shrink-0 @3xl:justify-end @3xl:pb-0 @3xl:pl-0">
            {action}
          </div>
        ) : shouldKeepActionRoom ? (
          <span
            aria-hidden
            className="hidden w-50 shrink-0 @3xl:block"
          />
        ) : null}
        {menu ? (
          <div className="absolute top-1 right-0 @3xl:static">{menu}</div>
        ) : shouldKeepMenuRoom ? (
          <span
            aria-hidden
            className="hidden size-11 shrink-0 @3xl:block"
          />
        ) : null}
      </div>
    </li>
  )
}
