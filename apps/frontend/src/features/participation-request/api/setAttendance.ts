import { api } from "@/lib/api-client"

type SetAttendanceInput = {
  eventId: string
  participationId: string
  /** Came, did not come, or null to take the mark back. */
  hasAttended: boolean | null
}

export async function setAttendance({ eventId, participationId, hasAttended }: SetAttendanceInput) {
  await api.put(`events/${eventId}/participations/${participationId}/attendance`, {
    json: { attended: hasAttended },
  })
}
