import { ROUTES } from "@/app/routes"

/** The lists the event detail leads back to, with the filters they had. */
const LISTS = [
  ROUTES.events,
  ROUTES.myEvents,
  ROUTES.myEventsHistory,
  ROUTES.myEventsSaved,
] as const

export type EventList = (typeof LISTS)[number]
export type EventOrigin = { to: EventList; search: object }

const DEFAULT_ORIGIN: EventOrigin = { to: ROUTES.events, search: {} }

// For this visit only: after a reload the detail leads to the list of events.
let origin = DEFAULT_ORIGIN

const isEventPage = (pathname: string) =>
  pathname.startsWith(`${ROUTES.events}/`) && pathname !== ROUTES.newEvent

/**
 * Called after every navigation. The detail and the pages under it (requests,
 * ratings, the edit) keep the list the person came from; any other page forgets
 * it, or an event opened from there would lead back to a list left long ago.
 */
export function rememberEventOrigin({ pathname, search }: { pathname: string; search: object }) {
  if (isEventPage(pathname)) return
  const list = LISTS.find((path) => path === pathname)
  origin = list ? { to: list, search } : DEFAULT_ORIGIN
}

/** Where the back button of the event detail leads. */
export const eventOrigin = (): EventOrigin => origin
