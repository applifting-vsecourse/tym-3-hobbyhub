import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { FloatingActionBar } from "@/components/form/FloatingActionBar"
import { PremiumHero } from "@/components/hobbyhub/premium/page/PremiumHero"

import { PaymentHistory } from "@/features/premium/components/membership/PaymentHistory"
import { BuyButton } from "@/features/premium/components/membership/PremiumSubscription/BuyButton"
import { PremiumQuestions } from "@/features/premium/components/tour/PremiumQuestions"
import { PremiumTour } from "@/features/premium/components/tour/PremiumTour"
import { HeroPreview } from "@/features/premium/components/tour/previews/HeroPreview"

type PremiumOfferProps = {
  name: string
  image: string | null
  /** In the reader's currency format: "99 Kč". */
  price: string
  /** When the premium of a former member ended. */
  endedOn: string | null
  outcome?: ReactNode
}

/**
 * The page of premium for someone without it: the promise, what premium
 * brings picture by picture, what people ask before paying. It can be bought at
 * the top, at the end and, on a phone, all the way in between.
 */
export function PremiumOffer({ name, image, price, endedOn, outcome }: PremiumOfferProps) {
  const { t } = useTranslation()
  const monthly = t("premium.offer.price", { price })
  const buyLabel = t("premium.offer.buy", { price })

  return (
    <div className="max-md:pb-action-bar">
      {outcome ? (
        <div className="mx-auto w-full max-w-column-6xl px-page py-4">{outcome}</div>
      ) : null}
      <PremiumHero
        back={
          <BackLink
            to={ROUTES.settings}
            label={t("premium.back")}
          />
        }
        title={t("premium.title")}
        claim={t("premium.tour.hero.claim")}
        text={t("premium.tour.hero.text")}
        action={
          <BuyButton
            label={buyLabel}
            surface="gold"
          />
        }
        note={endedOn ? t("premium.offer.ended", { date: endedOn }) : t("premium.offer.anytime")}
        preview={<HeroPreview />}
      />
      <div className="mx-auto flex w-full max-w-column-6xl flex-col gap-16 px-page py-12">
        <PremiumTour
          name={name}
          image={image}
          isMember={false}
        />
        <PremiumQuestions />
        <section
          aria-labelledby="premium-price-heading"
          className="flex flex-col items-start gap-4 border-t border-border pt-8"
        >
          <h2
            id="premium-price-heading"
            className="typo-h2 text-foreground md:typo-h1"
          >
            {monthly}
          </h2>
          <p className="typo-body text-muted-foreground">{t("premium.tour.closing")}</p>
          <BuyButton label={buyLabel} />
          <p className="max-w-prose typo-small text-muted-foreground">{t("premium.offer.terms")}</p>
        </section>
        <PaymentHistory isHiddenWhenEmpty />
      </div>
      <FloatingActionBar className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-border bg-background px-page pt-3 pb-above-bottom-nav md:hidden">
        <div className="flex min-w-0 flex-col">
          <p className="typo-title text-foreground">{monthly}</p>
          <p className="typo-small text-muted-foreground">{t("premium.offer.anytime")}</p>
        </div>
        <BuyButton label={t("premium.tour.buyShort")} />
      </FloatingActionBar>
    </div>
  )
}
