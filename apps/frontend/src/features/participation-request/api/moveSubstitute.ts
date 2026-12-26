import { api } from "@/lib/api-client"

export type MoveSubstituteInput = {
  eventId: string
  participationId: string
  /** 1 is the first in line for a freed seat. */
  position: number
}

/** Put a substitute at another place in the line (ADR-0051); nobody is told. */
export async function moveSubstitute({
  eventId,
  participationId,
  position,
}: MoveSubstituteInput): Promise<void> {
  await api.put(`events/${eventId}/participations/${participationId}/position`, {
    json: { position },
  })
}
