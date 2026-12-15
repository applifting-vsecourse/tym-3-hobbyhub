import { useTranslation } from "react-i18next"

import { AdminTable } from "@/components/hobbyhub/AdminTable"
import { Badge } from "@/components/ui/badge"

import type { Administrator, AdministratorStatus } from "@/features/admin/api/adminSchemas"
import { AdministratorActions } from "@/features/admin/components/admins/Administrators/AdministratorActions"
import { useAdminFormat } from "@/features/admin/lib/format"

const STATUS_BADGE: Record<AdministratorStatus, "success" | "pending" | "secondary"> = {
  ACTIVE: "success",
  INVITED: "pending",
  DEACTIVATED: "secondary",
}

type AdministratorsTableProps = {
  administrators: Administrator[]
  onDeactivate: (administrator: Administrator) => void
  onResetMfa: (administrator: Administrator) => void
}

export function AdministratorsTable({
  administrators,
  onDeactivate,
  onResetMfa,
}: AdministratorsTableProps) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const activeCount = administrators.filter((admin) => admin.status === "ACTIVE").length

  return (
    <AdminTable<Administrator>
      label={t("admin.administrators.title")}
      rows={administrators}
      rowKey={(admin) => admin.id}
      primary={{
        key: "name",
        header: t("admin.administrators.name"),
        cell: (admin) => admin.name,
      }}
      columns={[
        {
          key: "email",
          header: t("admin.administrators.email"),
          cell: (admin) => admin.email,
        },
        {
          key: "status",
          header: t("admin.administrators.status"),
          cell: (admin) => (
            <Badge variant={STATUS_BADGE[admin.status]}>
              {t(`admin.administratorStatus.${admin.status}`)}
            </Badge>
          ),
        },
        {
          key: "mfa",
          header: t("admin.mfa.column"),
          cell: (admin) =>
            admin.status === "ACTIVE" ? (
              <Badge variant={admin.mfaEnabled ? "success" : "pending"}>
                {admin.mfaEnabled ? t("admin.mfa.on") : t("admin.mfa.off")}
              </Badge>
            ) : (
              t("admin.none")
            ),
        },
        {
          key: "createdBy",
          header: t("admin.administrators.createdBy"),
          cell: (admin) =>
            t("admin.administrators.byOn", {
              name: admin.createdBy?.name ?? t("admin.administrators.fromServer"),
              date: format.date(admin.createdAt),
            }),
        },
        {
          key: "deactivatedBy",
          header: t("admin.administrators.deactivatedBy"),
          cell: (admin) =>
            admin.deactivatedAt && admin.deactivatedBy
              ? t("admin.administrators.byOn", {
                  name: admin.deactivatedBy.name,
                  date: format.date(admin.deactivatedAt),
                })
              : t("admin.none"),
        },
        {
          key: "actions",
          header: t("admin.administrators.actions"),
          cell: (admin) => (
            <AdministratorActions
              administrator={admin}
              isLastActive={admin.status === "ACTIVE" && activeCount <= 1}
              onDeactivate={() => onDeactivate(admin)}
              onResetMfa={() => onResetMfa(admin)}
            />
          ),
        },
      ]}
    />
  )
}
