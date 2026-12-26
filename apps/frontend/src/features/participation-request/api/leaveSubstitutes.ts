import { api } from "@/lib/api-client"

/** Leave the substitutes of an event (ADR-0051): no message, the organizers are not told. */
export async function leaveSubstitutes(eventId: string): Promise<void> {
  await api.post(`events/${eventId}/participations/mine/leave-substitutes`)
}
