import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { AppShell } from "@/app/AppShell"
import { Footer } from "@/components/hobbyhub/navigation/Footer"
import { Seo } from "@/components/Seo"
import { LandingSearch } from "@/routes/-index/LandingSearch"

import { AccountLanguageChoice } from "@/features/auth/components/AccountLanguageChoice"
import { useSession } from "@/features/auth/hooks/useSession"
import { landingQueryOptions } from "@/features/landing/api/landingQueryOptions"
import { LandingContent } from "@/features/landing/components/LandingContent"
import { readLandingCity, saveLandingCity } from "@/features/landing/lib/landingCity"
import { PremiumInvitation } from "@/features/premium/components/teasers/PremiumInvitation"

export const Route = createFileRoute("/")({
  component: LandingPage,
})

function LandingPage() {
  const { t } = useTranslation()
  const { user, isPending: isSessionPending } = useSession()
  // The visitor's city for "Ve tvém okolí", remembered in this browser.
  const [city, setCity] = useState(readLandingCity)
  // The page depends on who asks: wait for the session, so a signed-in person
  // never first sees what a visitor does.
  const landingQuery = useQuery({
    ...landingQueryOptions(user?.id ?? null, city),
    enabled: !isSessionPending,
    // Another city changes one section only, so the rest stays until it is
    // here; never across a sign-in or a sign-out, which changes it all.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === (user?.id ?? null) ? previous : undefined,
  })

  const changeCity = (next: string) => {
    setCity(next)
    saveLandingCity(next)
  }

  return (
    <>
      <Seo
        title={t("landing.seoTitle")}
        description={t("landing.seoDescription")}
      />
      <AppShell
        isHeaderOnPhoto
        search={<LandingSearch />}
        footer={<Footer language={<AccountLanguageChoice />} />}
      >
        <LandingContent
          landing={landingQuery.data}
          error={landingQuery.error}
          onRetry={() => void landingQuery.refetch()}
          onCityChange={changeCity}
          premiumInvitation={<PremiumInvitation isSignedIn={user !== null} />}
        />
      </AppShell>
    </>
  )
}
