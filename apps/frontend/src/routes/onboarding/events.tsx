import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/Seo"
import { OnboardingEnding } from "@/routes/onboarding/-events/OnboardingEnding"

import { requireSession } from "@/features/auth/lib/requireSession"

// An address of its own, so "back" from one of the events returns here.
export const Route = createFileRoute("/onboarding/events")({
  component: OnboardingEventsPage,
  loader: requireSession,
})

function OnboardingEventsPage() {
  const { t } = useTranslation()

  return (
    <>
      <Seo title={t("onboarding.end.seoTitle")} />
      <OnboardingEnding />
    </>
  )
}
