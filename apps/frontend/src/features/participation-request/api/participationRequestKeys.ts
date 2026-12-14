import type {
  DecidedStatus,
  SeatStatus,
} from "@/features/participation-request/api/participationRequestSchemas"

export const participationRequestKeys = {
  all: () => ["participation-requests"] as const,
  // Per user too, so the next person signing in on this device never sees the
  // request state of the one before.
  mine: (eventId: string, userId: string) =>
    [...participationRequestKeys.all(), "mine", eventId, userId] as const,
  // And with the invite link a private event was opened with.
  mineWith: (eventId: string, userId: string, invite?: string) =>
    [...participationRequestKeys.mine(eventId, userId), invite ?? null] as const,
  // The organizer's list of waiting requests.
  pending: (eventId: string) => [...participationRequestKeys.all(), "pending", eventId] as const,
  // The rejected and withdrawn under the waiting requests.
  decidedAll: (eventId: string) => [...participationRequestKeys.all(), "decided", eventId] as const,
  decided: (eventId: string, status: DecidedStatus) =>
    [...participationRequestKeys.decidedAll(eventId), status] as const,
  // The seats on the participants tab, taken or given back.
  participantsAll: (eventId: string) =>
    [...participationRequestKeys.all(), "participants", eventId] as const,
  participants: (eventId: string, status: SeatStatus) =>
    [...participationRequestKeys.participantsAll(eventId), status] as const,
}
