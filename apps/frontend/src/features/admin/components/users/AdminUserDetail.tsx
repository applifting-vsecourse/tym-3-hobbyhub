import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { adminUserQueryOptions } from "@/features/admin/api/adminQueryOptions"
import { AdminFacts } from "@/features/admin/components/AdminFacts"
import { AdminSection } from "@/features/admin/components/AdminSection"
import { AdminState } from "@/features/admin/components/AdminState"
import { AdminUserBlocks } from "@/features/admin/components/users/AdminUserBlocks"
import { AdminUserReports } from "@/features/admin/components/users/AdminUserDetail/AdminUserReports"
import { UserEvents } from "@/features/admin/components/users/AdminUserDetail/UserEvents"
import { UserStatusBadge } from "@/features/admin/components/users/UserStatusBadge"
import { useAdminFormat } from "@/features/admin/lib/format"

/** #238: an account with its whole profile (visibility matrix: Superadmin). */
export function AdminUserDetail({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const query = useQuery(adminUserQueryOptions(userId))
  if (!query.data) return <AdminState query={query} />

  const { account, profile } = query.data
  const address = profile.address

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h1 className="typo-h1 text-foreground">{account.name}</h1>
        <UserStatusBadge status={account.status} />
      </div>

      <AdminSection title={t("admin.user.account")}>
        <AdminFacts
          facts={[
            { label: t("admin.users.email"), value: account.email },
            {
              label: t("admin.users.emailVerified"),
              value: account.emailVerified ? t("admin.yes") : t("admin.no"),
            },
            { label: t("admin.users.createdAt"), value: format.dateTime(account.createdAt) },
          ]}
        />
      </AdminSection>

      <AdminSection title={t("admin.user.profile")}>
        <AdminFacts
          facts={[
            { label: t("admin.user.bio"), value: profile.bio },
            {
              label: t("admin.user.gender"),
              value: profile.gender ? t(`admin.gender.${profile.gender}`) : null,
            },
            { label: t("admin.user.birthYear"), value: profile.birthYear },
            {
              label: t("admin.user.address"),
              value: address
                ? `${address.street}, ${address.postalCode} ${address.city}, ${address.country}`
                : null,
            },
            {
              label: t("admin.user.interests"),
              value:
                profile.interests.length > 0
                  ? profile.interests
                      .map(({ activity, level }) =>
                        level ? `${activity.name} (${level.name})` : activity.name,
                      )
                      .join(", ")
                  : null,
            },
          ]}
        />
      </AdminSection>

      <AdminUserBlocks user={{ id: userId, name: account.name }} />

      <AdminUserReports userId={userId} />

      <UserEvents userId={userId} />
    </div>
  )
}
