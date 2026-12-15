import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

import {
  useDeactivateAdministrator,
  useInviteAdministrator,
  useResetAdministratorMfa,
} from "@/features/admin/api/administratorMutations"
import { administratorsQueryOptions } from "@/features/admin/api/adminQueryOptions"
import type { Administrator } from "@/features/admin/api/adminSchemas"
import { AdministratorsTable } from "@/features/admin/components/admins/Administrators/AdministratorsTable"
import { DeactivateAdministratorSheet } from "@/features/admin/components/admins/DeactivateAdministratorSheet"
import { InviteAdministratorSheet } from "@/features/admin/components/admins/InviteAdministratorSheet"
import { ResetMfaSheet } from "@/features/admin/components/admins/ResetMfaSheet"
import { AdminState } from "@/features/admin/components/AdminState"

/**
 * ADR-0024: who runs the platform. Administrators invite colleagues by
 * e-mail, take their access away and give it back. Nobody removes
 * themselves, and the last active administrator stays.
 */
export function Administrators() {
  const { t } = useTranslation()
  const query = useQuery(administratorsQueryOptions())

  const invite = useInviteAdministrator()
  const deactivate = useDeactivateAdministrator()
  const resetMfa = useResetAdministratorMfa()
  const [isInviting, setIsInviting] = useState(false)
  const [toDeactivate, setToDeactivate] = useState<Administrator | null>(null)
  const [toResetMfa, setToResetMfa] = useState<Administrator | null>(null)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="typo-h1 text-foreground">{t("admin.administrators.title")}</h1>
        <Button
          className="h-11 md:h-9"
          onClick={() => {
            invite.reset()
            setIsInviting(true)
          }}
        >
          {t("admin.administrators.invite")}
        </Button>
      </div>
      <p className="typo-body text-muted-foreground">{t("admin.administrators.intro")}</p>

      {query.data ? (
        <AdministratorsTable
          administrators={query.data}
          onDeactivate={(admin) => {
            deactivate.reset()
            setToDeactivate(admin)
          }}
          onResetMfa={(admin) => {
            resetMfa.reset()
            setToResetMfa(admin)
          }}
        />
      ) : (
        <AdminState query={query} />
      )}

      <InviteAdministratorSheet
        isOpen={isInviting}
        onOpenChange={setIsInviting}
        isPending={invite.isPending}
        error={invite.error}
        onSubmit={async (values) => {
          const invited = await invite.mutateAsync(values)
          setIsInviting(false)
          toast.success(t("admin.administrators.invited", { email: invited.email }))
        }}
      />
      <ResetMfaSheet
        administrator={toResetMfa}
        isPending={resetMfa.isPending}
        error={resetMfa.error}
        onClose={() => setToResetMfa(null)}
        onConfirm={(admin) =>
          resetMfa.mutate(admin.id, {
            onSuccess: () => {
              setToResetMfa(null)
              toast.success(t("admin.mfa.reset.done", admin))
            },
          })
        }
      />
      <DeactivateAdministratorSheet
        administrator={toDeactivate}
        isPending={deactivate.isPending}
        error={deactivate.error}
        onClose={() => setToDeactivate(null)}
        onConfirm={(admin) =>
          deactivate.mutate(admin.id, {
            onSuccess: () => {
              setToDeactivate(null)
              toast.success(t("admin.administrators.deactivated", admin))
            },
          })
        }
      />
    </div>
  )
}
