import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { AppShell } from "@/app/AppShell"
import { ROUTES } from "@/app/routes"
import { Footer } from "@/components/hobbyhub/navigation/Footer"
import { Seo } from "@/components/Seo"

import { AccountLanguageChoice } from "@/features/auth/components/AccountLanguageChoice"
import { legalSearchSchema } from "@/features/legal/api/legalSchemas"
import { LegalDocumentPage } from "@/features/legal/components/LegalDocumentPage"

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
  validateSearch: legalSearchSchema,
})

// Public; the registration, the footer and Nastavení link here.
function PrivacyPage() {
  const { t } = useTranslation()
  const { version } = Route.useSearch()

  return (
    <>
      <Seo
        title={t("legal.privacy.title")}
        description={t("legal.privacy.description")}
      />
      <AppShell
        className="mx-auto w-full max-w-column-2xl px-page py-6 md:py-12"
        // The whole page depends on the language, so its switch is here too.
        footer={<Footer language={<AccountLanguageChoice />} />}
      >
        <LegalDocumentPage
          type="PRIVACY"
          title={t("legal.privacy.title")}
          route={ROUTES.privacy}
          version={version}
        />
      </AppShell>
    </>
  )
}
