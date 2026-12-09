import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { AuthLayout } from "@/components/AuthLayout"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"

import { adminSessionQueryOptions } from "@/features/admin/api/adminSessionQueryOptions"
import { MfaSetup } from "@/features/admin/components/MfaSetup"
import { useAdminSignOut } from "@/features/admin/hooks/useAdminSignOut"

// ADR-0046: signed in with the password alone, an administrator without MFA
// lands here and nowhere else in the administration until it is set up.
export const Route = createFileRoute("/admin/mfa-setup")({
  component: AdminMfaSetupPage,
  loader: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(adminSessionQueryOptions())
    if (!session) throw redirect({ to: ROUTES.adminLogin })
    if (session.mfaEnabled) throw redirect({ to: ROUTES.adminUsers })
  },
})

function AdminMfaSetupPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const signOut = useAdminSignOut()

  return (
    <>
      <Seo title={t("admin.mfa.setup.title")} />
      <AuthLayout
        isAdministration
        title={t("admin.mfa.setup.title")}
        description={t("admin.mfa.setup.description")}
        footer={
          <Button
            type="button"
            variant="link"
            disabled={signOut.isPending}
            onClick={() => signOut.mutate()}
          >
            {t("admin.mfa.setup.signOut")}
          </Button>
        }
      >
        <MfaSetup onDone={() => navigate({ to: ROUTES.adminUsers })} />
      </AuthLayout>
    </>
  )
}
