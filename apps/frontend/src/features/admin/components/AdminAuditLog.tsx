import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { AdminTable } from "@/components/hobbyhub/AdminTable"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { administratorsQueryOptions } from "@/features/admin/api/adminQueryOptions"
import { auditLogQueryOptions } from "@/features/admin/api/auditLogQueryOptions"
import {
  AUDIT_TARGET_TYPES,
  auditTargetTypeSchema,
  type AuditLogEntry,
  type AuditLogFilter,
} from "@/features/admin/api/auditLogSchemas"
import { AdminLink } from "@/features/admin/components/AdminLink"
import { AdminPager } from "@/features/admin/components/AdminPager"
import { AdminState } from "@/features/admin/components/AdminState"
import { useAdminFormat } from "@/features/admin/lib/format"

const ANY = "ANY"

/** What the intervention was about, as a link to it in the administration. */
function AuditTargetLink({ entry }: { entry: AuditLogEntry }) {
  const { t } = useTranslation()
  const label = t(`admin.auditLog.targets.${entry.targetType}`)
  switch (entry.targetType) {
    case "EVENT":
      return <AdminLink to={{ kind: "event", id: entry.targetId }}>{label}</AdminLink>
    case "USER":
      return <AdminLink to={{ kind: "user", id: entry.targetId }}>{label}</AdminLink>
    case "REPORT":
      return <AdminLink to={{ kind: "report", id: entry.targetId }}>{label}</AdminLink>
    case "ADMINISTRATOR":
      return <AdminLink to={{ kind: "administrators" }}>{label}</AdminLink>
  }
}

type AdminAuditLogProps = {
  filter: AuditLogFilter
  /** Puts the filter into the URL; a new filter starts at the first page. */
  onChange: (next: AuditLogFilter) => void
}

/** #70, ADR-0010: who did what and when in the administration, newest first. */
export function AdminAuditLog({ filter, onChange }: AdminAuditLogProps) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const targetId = useId()
  const adminId = useId()
  const query = useQuery(auditLogQueryOptions(filter))
  const administrators = useQuery(administratorsQueryOptions())
  const page = query.data
  const refilter = (next: Partial<AuditLogFilter>) => onChange({ ...filter, ...next, offset: 0 })

  return (
    <div className="flex flex-col gap-6">
      <h1 className="typo-h1 text-foreground">{t("admin.auditLog.title")}</h1>

      <div className="flex flex-col gap-4 md:flex-row md:items-end">
        <div className="flex flex-col gap-2 md:w-48">
          <Label htmlFor={targetId}>{t("admin.auditLog.filter.target")}</Label>
          <Select
            value={filter.targetType ?? ANY}
            onValueChange={(value) =>
              refilter({
                targetType: value === ANY ? undefined : auditTargetTypeSchema.parse(value),
              })
            }
          >
            <SelectTrigger
              id={targetId}
              className="w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>{t("admin.auditLog.filter.anyTarget")}</SelectItem>
              {AUDIT_TARGET_TYPES.map((type) => (
                <SelectItem
                  key={type}
                  value={type}
                >
                  {t(`admin.auditLog.filter.targets.${type}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2 md:w-64">
          <Label htmlFor={adminId}>{t("admin.auditLog.filter.admin")}</Label>
          <Select
            value={filter.adminId ?? ANY}
            onValueChange={(value) => refilter({ adminId: value === ANY ? undefined : value })}
          >
            <SelectTrigger
              id={adminId}
              className="w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>{t("admin.auditLog.filter.anyAdmin")}</SelectItem>
              {administrators.data?.map((administrator) => (
                <SelectItem
                  key={administrator.id}
                  value={administrator.id}
                >
                  {administrator.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {page ? (
        page.items.length === 0 ? (
          <p className="py-8 text-center typo-body text-muted-foreground">
            {t(
              filter.targetType || filter.adminId
                ? "admin.auditLog.noMatch"
                : "admin.auditLog.empty",
            )}
          </p>
        ) : (
          <>
            <AdminTable<AuditLogEntry>
              label={t("admin.auditLog.title")}
              rows={page.items}
              rowKey={(entry) => entry.id}
              primary={{
                key: "action",
                header: t("admin.auditLog.action"),
                cell: (entry) => t(`admin.auditLog.actions.${entry.action}`),
              }}
              columns={[
                {
                  key: "target",
                  header: t("admin.auditLog.target"),
                  cell: (entry) => <AuditTargetLink entry={entry} />,
                },
                {
                  key: "description",
                  header: t("admin.auditLog.description"),
                  cell: (entry) => entry.description ?? t("admin.none"),
                },
                {
                  key: "admin",
                  header: t("admin.auditLog.admin"),
                  cell: (entry) => entry.admin.name,
                },
                {
                  key: "createdAt",
                  header: t("admin.auditLog.createdAt"),
                  cell: (entry) => format.dateTime(entry.createdAt),
                },
              ]}
            />
            <AdminPager
              offset={filter.offset}
              shown={page.items.length}
              total={page.total}
              onOffsetChange={(offset) => onChange({ ...filter, offset })}
            />
          </>
        )
      ) : (
        <AdminState query={query} />
      )}
    </div>
  )
}
