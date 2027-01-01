import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { Seo } from "@/components/Seo"

import { AccountDataSection } from "@/features/auth/components/AccountDataSection"
import { AppSettingsForm } from "@/features/auth/components/AppSettingsForm"
import { DeleteAccountSection } from "@/features/auth/components/DeleteAccountSection"
import { LegalLinksSection } from "@/features/legal/components/LegalLinksSection"
import { NotificationSettingsSection } from "@/features/notification/components/NotificationSettingsSection"
import { PremiumSettingsLink } from "@/features/premium/components/membership/PremiumSettingsLink"
import { BlockedUsersSection } from "@/features/user-block/components/BlockedUsersSection"

export const Route = createFileRoute("/_ProtectedPages/profile/settings")({
  component: SettingsPage,
})

// Language and theme, out of the header. Which notifications I want.
// The way to premium.
// The people I blocked. The legal documents. My data to download, and
// deleting the account, last.
function SettingsPage() {
  const { t } = useTranslation()

  return (
    <>
      <Seo title={t("settings.title")} />
      <section className="mx-auto flex w-full max-w-column-2xl flex-col gap-8 px-page py-6 md:py-12">
        <div className="flex flex-col gap-2">
          <BackLink
            to={ROUTES.profile}
            label={t("settings.back")}
          />
          <h1 className="typo-h1 text-foreground">{t("settings.title")}</h1>
          <p className="typo-body text-muted-foreground">{t("settings.description")}</p>
        </div>
        <AppSettingsForm />
        <NotificationSettingsSection />
        <PremiumSettingsLink />
        <BlockedUsersSection />
        <LegalLinksSection />
        <AccountDataSection />
        <DeleteAccountSection />
      </section>
    </>
  )
}
