import { useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import {
  useAssignReport,
  useReopenReport,
  useResolveReport,
} from "@/features/admin/api/reportMutations"
import type { AdminReportDetail as Detail } from "@/features/admin/api/reportSchemas"
import { AdminSection } from "@/features/admin/components/AdminSection"
import { AssignReportSheet } from "@/features/admin/components/reports/AdminReportDetail/AssignReportSheet"
import { ResolveReportSheet } from "@/features/admin/components/reports/AdminReportDetail/ResolveReportSheet"
import { useAdminSession } from "@/features/admin/hooks/useAdminSession"
import { reportStepErrorOf } from "@/features/admin/lib/reportSteps"

/**
 * #240, #73: take the report over, hand it on, resolve it with a note, or
 * reopen it. Every step goes to the audit log on the server.
 */
export function ReportSteps({ report }: { report: Detail }) {
  const { t } = useTranslation()
  const { administrator } = useAdminSession()
  const [sheet, setSheet] = useState<"assign" | "resolve" | null>(null)
  const assign = useAssignReport(report.id)
  const resolve = useResolveReport(report.id)
  const reopen = useReopenReport(report.id)
  const isMine = report.assignee !== null && report.assignee.id === administrator?.id
  const isResolved = report.status === "RESOLVED"
  // Taking over and reopening have no sheet: their error shows on the page.
  // Handing over shows its own in the sheet, which resets them all on opening.
  const inlineError = sheet === null ? reportStepErrorOf(t, assign.error ?? reopen.error) : null

  const open = (next: "assign" | "resolve") => {
    assign.reset()
    resolve.reset()
    reopen.reset()
    setSheet(next)
  }

  return (
    <AdminSection title={t("admin.reports.steps.title")}>
      {inlineError ? (
        <Alert variant="destructive">
          <AlertDescription>{inlineError}</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {isResolved ? (
          <Button
            variant="outline"
            disabled={reopen.isPending}
            onClick={() => {
              assign.reset()
              reopen.mutate(undefined, {
                onSuccess: () => toast.success(t("admin.reports.steps.reopened")),
              })
            }}
          >
            {t("admin.reports.steps.reopen")}
          </Button>
        ) : (
          <>
            {isMine ? null : (
              <Button
                variant="outline"
                disabled={assign.isPending}
                onClick={() => {
                  reopen.reset()
                  assign.mutate(
                    {},
                    { onSuccess: () => toast.success(t("admin.reports.steps.taken")) },
                  )
                }}
              >
                {t("admin.reports.steps.take")}
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => open("assign")}
            >
              {t("admin.reports.steps.handOver")}
            </Button>
            <Button onClick={() => open("resolve")}>{t("admin.reports.steps.resolve")}</Button>
          </>
        )}
      </div>
      <AssignReportSheet
        isOpen={sheet === "assign"}
        onOpenChange={(isOpen) => setSheet(isOpen ? "assign" : null)}
        excludeIds={report.assignee ? [report.assignee.id] : []}
        isPending={assign.isPending}
        error={assign.error}
        onSubmit={async (values) => {
          await assign.mutateAsync(values)
          setSheet(null)
          toast.success(t("admin.reports.steps.handedOver"))
        }}
      />
      <ResolveReportSheet
        isOpen={sheet === "resolve"}
        onOpenChange={(isOpen) => setSheet(isOpen ? "resolve" : null)}
        isPending={resolve.isPending}
        error={resolve.error}
        onSubmit={async (values) => {
          await resolve.mutateAsync(values)
          setSheet(null)
          toast.success(t("admin.reports.steps.resolved"))
        }}
      />
    </AdminSection>
  )
}
