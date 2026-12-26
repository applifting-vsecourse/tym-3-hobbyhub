import { useTranslation } from "react-i18next"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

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
        disabled={save.isPending}
        aria-label={t("participationRequests.attendance.label", { name })}
        onValueChange={(next) =>
          save.mutate({
            eventId,
            participationId,
            hasAttended: next === "" ? null : next === "yes",
          })
        }
      >
        <ToggleGroupItem value="yes">{t("participationRequests.attendance.came")}</ToggleGroupItem>
        <ToggleGroupItem value="no">{t("participationRequests.attendance.missed")}</ToggleGroupItem>
      </ToggleGroup>
      {save.isError ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {t("participationRequests.attendance.error")}
        </p>
      ) : null}
    </div>
  )
}
