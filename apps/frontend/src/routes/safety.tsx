import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { AppShell } from "@/app/AppShell"
import { Footer } from "@/components/hobbyhub/navigation/Footer"
import { Seo } from "@/components/Seo"

import { AccountLanguageChoice } from "@/features/auth/components/AccountLanguageChoice"
import { SafetyGuidance } from "@/features/legal/components/SafetyGuidance"

export const Route = createFileRoute("/safety")({
  component: SafetyPage,
})

// Public; the footer, Nastavení, the event detail and the join form link here.
function SafetyPage() {
  const { t } = useTranslation()

  return (
    <>
      <Seo
        title={t("safety.title")}
        description={t("safety.description")}
      />
      <AppShell
        className="mx-auto w-full max-w-column-2xl px-page py-6 md:py-12"
        footer={<Footer language={<AccountLanguageChoice />} />}
      >
        <SafetyGuidance />
      </AppShell>
    </>
  )
}
