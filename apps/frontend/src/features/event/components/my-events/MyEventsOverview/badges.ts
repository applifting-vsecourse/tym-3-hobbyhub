import type { Status } from "@/components/hobbyhub/StatusBadge"

import type { ApplicationStatus } from "@/features/event/api/myEventsSchemas"

export const BADGES: Record<ApplicationStatus, Status> = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  WITHDRAWN: "neutral",
  EVENT_CANCELLED: "rejected",
}
