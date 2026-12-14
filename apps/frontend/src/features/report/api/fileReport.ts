import { api } from "@/lib/api-client"
import { refusalOf } from "@/lib/apiError"
import { withInvite } from "@/lib/eventInvite"

import {
  filedReportSchema,
  reportViolationSchema,
  type FiledReport,
  type FileReportInput,
  type ReportViolation,
} from "@/features/report/api/reportSchemas"

/** The server refused the report for a reason the sheet can explain. */
export class ReportRefusedError extends Error {
  constructor(readonly violations: ReportViolation[]) {
    super(violations.join(", "))
    this.name = "ReportRefusedError"
  }
}

/** #240: report an event, or a user and ask for the two to be blocked from each other. */
export async function fileReport({
  target,
  reasonId,
  text,
  invite,
}: FileReportInput): Promise<FiledReport> {
  try {
    const json = await api
      .post("reports", {
        json: { targetType: target.type, targetId: target.id, reasonId, text },
        ...withInvite(invite),
      })
      .json()
    return filedReportSchema.parse(json)
  } catch (error) {
    const violations = refusalOf(error, reportViolationSchema)
    if (violations) throw new ReportRefusedError(violations)
    throw error
  }
}
