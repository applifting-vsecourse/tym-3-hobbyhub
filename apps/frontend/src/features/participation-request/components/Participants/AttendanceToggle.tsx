import { useTranslation } from "react-i18next"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { errorText } from "@/lib/apiError"

import { useSetAttendance } from "@/features/participation-request/hooks/useSetAttendance"

type AttendanceToggleProps = {
  eventId: string
  participationId: string
  name: string
  hasAttended: boolean | null
}

/** ADR-0051: came or did not; pressing the chosen one again takes the mark back. */
export function AttendanceToggle({
  eventId,
  participationId,
  name,
  hasAttended,
}: AttendanceToggleProps) {
  const { t } = useTranslation()
  const save = useSetAttendance(eventId)
  // The choice being saved shows at once.
  const hasShown = save.isPending ? save.variables.hasAttended : hasAttended
  const value = hasShown === null ? "" : hasShown ? "yes" : "no"

  return (
    <div className="flex flex-col gap-2">
      <ToggleGroup
        type="single"
        variant="outline"
        value={value}
        // Not `disabled` while saving: that would drop the keyboard focus.
        aria-disabled={save.isPending || undefined}
        aria-label={t("participationRequests.attendance.label", { name })}
        onValueChange={(next) => {
          if (save.isPending) return
          save.mutate({
            eventId,
            participationId,
            hasAttended: next === "" ? null : next === "yes",
          })
        }}
      >
        <ToggleGroupItem
          value="yes"
          className="h-11 md:h-9"
        >
          {t("participationRequests.attendance.came")}
        </ToggleGroupItem>
        <ToggleGroupItem
          value="no"
          className="h-11 md:h-9"
        >
          {t("participationRequests.attendance.missed")}
        </ToggleGroupItem>
      </ToggleGroup>
      {save.isError ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {errorText(t, save.error, "participationRequests.attendance.refused")}
        </p>
      ) : null}
    </div>
  )
}
