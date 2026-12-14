import { useTranslation } from "react-i18next"

import type { ViewerState } from "@/components/hobbyhub/cards/landingCard"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

/** "Jdeš" or "Žádost odeslána" in place of the free seats, once the viewer is in. */
export function ViewerStateBadge({ state }: { state: ViewerState }) {
  const { t } = useTranslation()
  if (state === "JOINED") {
    return <StatusBadge status="approved">{t("hobbyhub.viewerState.joined")}</StatusBadge>
  }
  if (state === "PENDING") {
    return <StatusBadge status="pending">{t("hobbyhub.viewerState.pending")}</StatusBadge>
  }
  return null
}
