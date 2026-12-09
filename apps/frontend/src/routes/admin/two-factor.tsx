import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { AuthLayout } from "@/components/AuthLayout"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"

import { adminSessionQueryOptions } from "@/features/admin/api/adminSessionQueryOptions"
import { MfaCodeForm } from "@/features/admin/components/MfaCodeForm"
import { codeErrorOf } from "@/features/admin/components/MfaSetup"
import { AdminAuthError, useAdminVerifyCode } from "@/features/admin/hooks/useAdminSignIn"

// ADR-0046: after the password, the code from the app or a backup code. The
// sign-in left a short-lived cookie for this step; no session exists yet.
export const Route = createFileRoute("/admin/two-factor")({
  component: AdminTwoFactorPage,
  loader: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(adminSessionQueryOptions())
    if (session) throw redirect({ to: ROUTES.adminUsers })
  },
})

function AdminTwoFactorPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const verify = useAdminVerifyCode()
  // The step outlived its 10 minutes, or nobody signed in with a password.
  const isExpired =
    verify.error instanceof AdminAuthError && verify.error.code === "INVALID_TWO_FACTOR_COOKIE"

  if (isExpired) {
    return (
      <>
        <Seo title={t("admin.mfa.signIn.expiredTitle")} />
        <AuthLayout
          isAdministration
          title={t("admin.mfa.signIn.expiredTitle")}
          description={t("admin.mfa.signIn.expiredText")}
          footer={null}
        >
          <Button
            asChild
            size="lg"
            className="w-full"
          >
            <Link to={ROUTES.adminLogin}>{t("admin.mfa.signIn.again")}</Link>
          </Button>
        </AuthLayout>
      </>
    )
  }

  return (
    <>
      <Seo title={t("admin.mfa.signIn.title")} />
      <AuthLayout
        isAdministration
        title={t("admin.mfa.signIn.title")}
        description={t("admin.mfa.signIn.description")}
        footer={t("admin.mfa.signIn.footer")}
      >
        <MfaCodeForm
          canUseBackupCode
          isLoading={verify.isPending}
          errorMessage={verify.error ? codeErrorOf(t, verify.error) : null}
          submitLabel={t("admin.mfa.signIn.submit")}
          onSubmit={async (values) => {
            await verify.mutateAsync(values)
            await navigate({ to: ROUTES.adminUsers })
          }}
        />
      </AuthLayout>
    </>
  )
}
