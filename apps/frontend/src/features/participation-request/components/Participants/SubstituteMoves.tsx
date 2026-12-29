import { ArrowDown, ArrowUp } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

import { useMoveSubstitute } from "@/features/participation-request/hooks/useMoveSubstitute"

type SubstituteMovesProps = {
  eventId: string
  participationId: string
  name: string
  /** Where the substitute stands now, 1 being next for a freed seat. */
  position: number
  /** How many substitutes wait; the last one cannot go lower. */
  total: number
}

/** One place up or down the line of substitutes; nobody is told (ADR-0051). */
export function SubstituteMoves({
  eventId,
  participationId,
  name,
  position,
  total,
}: SubstituteMovesProps) {
  const { t } = useTranslation()
  const move = useMoveSubstitute(eventId)

  const moveTo = (to: number) =>
    move.mutate(
      { eventId, participationId, position: to },
      { onError: () => toast.error(t("participationRequests.manage.substitutes.moveFailed")) },
    )

  return (
    <div className="flex gap-2">
      <Button
        variant="outline"
        size="icon-sm"
        className="max-md:size-11"
        aria-label={t("participationRequests.manage.substitutes.moveUp", { name })}
        disabled={move.isPending || position <= 1}
        onClick={() => moveTo(position - 1)}
      >
        <ArrowUp />
      </Button>
      <Button
        variant="outline"
        size="icon-sm"
        className="max-md:size-11"
        aria-label={t("participationRequests.manage.substitutes.moveDown", { name })}
        disabled={move.isPending || position >= total}
        onClick={() => moveTo(position + 1)}
      >
        <ArrowDown />
      </Button>
    </div>
  )
}
