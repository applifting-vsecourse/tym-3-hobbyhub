import { useCallback } from "react"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { Seo } from "@/components/Seo"
import { genderSchema } from "@/lib/gender"

import { activityName } from "@/features/activity/activityName"
import type { RenderSafety } from "@/features/partner/components/PartnerDeck"
import { PartnerFinder } from "@/features/partner/components/PartnerFinder"
import { PartnerOfferSheet } from "@/features/premium/components/offers/PartnerOfferSheet"
import { PremiumBenefits } from "@/features/premium/components/PremiumBenefits"
import { usePremiumReturn } from "@/features/premium/hooks/usePremiumReturn"
import { profileQueryOptions } from "@/features/profile/api/profileQueryOptions"
import { ReportAction } from "@/features/report/components/ReportAction"
import { BlockUserAction } from "@/features/user-block/components/BlockUserAction"

// Whom the deck shows, kept in the address so it survives a visit to a profile.
const partnersSearchSchema = z.object({
  gender: genderSchema.optional().catch(undefined),
})

export const Route = createFileRoute("/_ProtectedPages/partners")({
  component: PartnersPage,
  validateSearch: partnersSearchSchema,
})

// The report and block features own their sheets; the deck only opens them.
const renderSafety: RenderSafety = (person, kind, sheet) =>
  kind === "report" ? (
    <ReportAction
      target={{ type: "USER", id: person.id }}
      targetName={person.name}
      sheet={sheet}
    />
  ) : (
    <BlockUserAction
      user={{ ...person, isBlockedByMe: false }}
      sheet={sheet}
    />
  )

// Najdi parťáka (ADR-0044): signed-in only.
function PartnersPage() {
  const { t } = useTranslation()
  const { gender } = Route.useSearch()
  const navigate = Route.useNavigate()
  // My own avatar beside the other one when we match.
  const profile = useQuery(profileQueryOptions()).data
  const activityLabel = useCallback(
    (activity: { name: string; icon: string }) => activityName(t, activity),
    [t],
  )
  // Back from paying for premium at the limit; the deck loads anew.
  usePremiumReturn("partner", t("partners.offer.returned"))

  return (
    <>
      <Seo title={t("partners.title")} />
      <section className="mx-auto flex w-full max-w-column-lg flex-col px-page py-6 md:py-12">
        <PartnerFinder
          gender={gender}
          onGenderChange={(next) => void navigate({ search: { gender: next }, replace: true })}
          viewer={{ name: profile?.name ?? "", image: profile?.image ?? null }}
          activityLabel={activityLabel}
          renderSafety={renderSafety}
          premiumBenefits={<PremiumBenefits />}
          renderPremiumOffer={(sheet) => <PartnerOfferSheet {...sheet} />}
        />
      </section>
    </>
  )
}
