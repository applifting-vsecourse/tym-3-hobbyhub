import { useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import {
  partnerDeckQueryOptions,
  partnerKeys,
  partnerSettingsQueryOptions,
} from "@/features/partner/api/partnerApi"
import type { Gender, PartnerCard } from "@/features/partner/api/partnerSchemas"
import type { ActivityLabel } from "@/features/partner/components/PartnerCardView"
import { PartnerDeck, type RenderSafety } from "@/features/partner/components/PartnerDeck"
import { PartnerFilterSheet } from "@/features/partner/components/PartnerFilterSheet"
import { PartnerLimit } from "@/features/partner/components/PartnerLimit"
import { PartnerMatch } from "@/features/partner/components/PartnerMatch"
import { PartnerOptInSheet } from "@/features/partner/components/PartnerOptInSheet"
import { useSwipePartner } from "@/features/partner/hooks/usePartnerMutations"

type PartnerFinderProps = {
  /** From the address; used only by someone who shows their own gender. */
  gender: Gender | undefined
  onGenderChange: (gender: Gender | undefined) => void
  viewer: { name: string; image: string | null }
  activityLabel: ActivityLabel
  renderSafety: RenderSafety
  premiumBenefits: ReactNode
  /** The offer of premium; the premium feature owns the sheet. */
  renderPremiumOffer: (sheet: {
    isOpen: boolean
    onOpenChange: (open: boolean) => void
  }) => ReactNode
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <Alert variant="destructive">
      <AlertDescription className="flex items-center justify-between gap-3">
        <span>{t("partners.error")}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="max-md:h-11"
          onClick={onRetry}
        >
          <RefreshCw className="size-4" />
          {t("partners.retry")}
        </Button>
      </AlertDescription>
    </Alert>
  )
}

/** A state without cards: what it means and the one thing to do about it. */
function Notice({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-5 py-10 text-center">
      <h2 className="typo-h3 text-foreground">{title}</h2>
      <p className="max-w-prose typo-body text-muted-foreground">{text}</p>
      {action}
    </section>
  )
}

/**
 * Najdi parťáka (#302, ADR-0044, varianta A): people near me with my
 * activities, one card at a time. "Chci hrát spolu" on both sides makes friends.
 */
export function PartnerFinder({
  gender,
  onGenderChange,
  viewer,
  activityLabel,
  renderSafety,
  premiumBenefits,
  renderPremiumOffer,
}: PartnerFinderProps) {
  const { t } = useTranslation()
  const settingsQuery = useQuery(partnerSettingsQueryOptions())
  const settings = settingsQuery.data
  // The filter counts only for someone who shows their own gender.
  const deckGender = settings?.showsGender ? gender : undefined
  const isReady = Boolean(settings?.isEnabled && settings.hasHome)
  const deckQuery = useQuery(partnerDeckQueryOptions(deckGender, isReady))
  const swipe = useSwipePartner(partnerKeys.deck(deckGender))
  // Off: the consent comes up by itself until the person answers it.
  const [isOptInOpenByChoice, setIsOptInOpen] = useState<boolean | null>(null)
  const isOptInOpen = isOptInOpenByChoice ?? settings?.isEnabled === false
  const [match, setMatch] = useState<PartnerCard | null>(null)
  // #302: premium is the limit, not the search. The offer comes up the moment
  // a like uses today's last one, after the match if that like made one.
  const [isOfferOpen, setIsOfferOpen] = useState(false)
  const isAtLimit = deckQuery.data?.allowance.likesLeft === 0

  const header = (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="typo-h1 text-foreground">{t("partners.title")}</h1>
        <p className="typo-body text-muted-foreground">{t("partners.subtitle")}</p>
      </div>
      {settings?.isEnabled ? (
        <PartnerFilterSheet
          settings={settings}
          gender={deckGender}
          onApply={onGenderChange}
        />
      ) : null}
    </div>
  )

  const body = (() => {
    if (settingsQuery.isPending) {
      return (
        <div className="flex justify-center py-10">
          <Loader
            variant="player"
            label={t("partners.loading")}
          />
        </div>
      )
    }
    if (settingsQuery.isError || !settings) {
      return <ErrorState onRetry={() => void settingsQuery.refetch()} />
    }
    if (!settings.isEnabled) {
      return (
        <Notice
          title={t("partners.off.title")}
          text={t("partners.off.text")}
          action={
            <Button
              type="button"
              onClick={() => setIsOptInOpen(true)}
            >
              {t("partners.off.cta")}
            </Button>
          }
        />
      )
    }
    if (!settings.hasHome) {
      return (
        <Notice
          title={t("partners.noHome.title")}
          text={t("partners.noHome.text")}
          action={
            <Button asChild>
              <Link to={ROUTES.profileEdit}>{t("partners.noHome.cta")}</Link>
            </Button>
          }
        />
      )
    }
    if (match) {
      return (
        <PartnerMatch
          partner={match}
          viewer={viewer}
          onContinue={() => {
            setMatch(null)
            if (isAtLimit) setIsOfferOpen(true)
          }}
        />
      )
    }
    if (deckQuery.isPending) {
      return (
        <div className="flex justify-center py-10">
          <Loader
            variant="player"
            label={t("partners.loading")}
          />
        </div>
      )
    }
    if (deckQuery.isError) {
      return <ErrorState onRetry={() => void deckQuery.refetch()} />
    }
    const deck = deckQuery.data
    if (deck.allowance.likesLeft === 0) {
      return (
        <PartnerLimit
          allowance={deck.allowance}
          premiumBenefits={premiumBenefits}
          onOpenOffer={() => setIsOfferOpen(true)}
        />
      )
    }
    if (deck.cards.length === 0) {
      return (
        <Notice
          title={t("partners.empty.title")}
          text={t(deckGender ? "partners.empty.filtered" : "partners.empty.text")}
          action={
            <Button
              asChild
              variant="outline"
            >
              <Link to={ROUTES.profileEdit}>{t("partners.empty.cta")}</Link>
            </Button>
          }
        />
      )
    }
    return (
      <PartnerDeck
        cards={deck.cards}
        allowance={deck.allowance}
        activityLabel={activityLabel}
        isSwiping={swipe.isPending}
        onSwipe={(card, direction) =>
          swipe.mutate(
            { userId: card.id, direction },
            {
              onSuccess: ({ result, allowance }) => {
                if (result === "MATCHED") setMatch(card)
                else if (allowance.likesLeft === 0) setIsOfferOpen(true)
              },
            },
          )
        }
        renderSafety={renderSafety}
        onSafetyDone={() => void deckQuery.refetch()}
        premiumLink={
          <Link
            to={ROUTES.premium}
            className="text-foreground underline underline-offset-4"
          >
            {t("partners.unlimited")}
          </Link>
        }
      />
    )
  })()

  return (
    <div className="flex flex-col gap-6">
      {header}
      {body}
      {renderPremiumOffer({ isOpen: isOfferOpen, onOpenChange: setIsOfferOpen })}
      {settings ? (
        <PartnerOptInSheet
          key={String(isOptInOpen)}
          settings={settings}
          isOpen={isOptInOpen}
          onOpenChange={setIsOptInOpen}
        />
      ) : null}
    </div>
  )
}
