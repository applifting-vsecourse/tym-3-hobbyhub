import type { FriendGoing } from "@/components/hobbyhub/cards/FriendsGoing"

export type ViewerState = "JOINED" | "PENDING" | null

export type LandingCardBase = {
  title: string
  /** Icon key of the activity (`ACTIVITIES`); unknown keys show no icon. */
  activity?: string
  taken: number
  /** People needed for the event to happen. */
  min: number
  /** Seats on the roster. */
  max: number
  /** The viewer's friends going who allowed it (ADR-0026). */
  friends?: FriendGoing[]
  /** What the viewer already is on the event: a seat, or a request. */
  viewerState?: ViewerState
  /** #300, #298: promoted or topped; the gold crown after the title. */
  isPromoted?: boolean
  className?: string
}
