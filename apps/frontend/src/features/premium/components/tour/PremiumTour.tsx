import { useEffect } from "react"
import { useLocation } from "@tanstack/react-router"
import { BellRing, CalendarCheck } from "lucide-react"
import { useTranslation } from "react-i18next"

import { TourBenefit } from "@/features/premium/components/tour/PremiumTour/TourBenefit"
import { TourSection } from "@/features/premium/components/tour/PremiumTour/TourSection"
import { CompositionPreview } from "@/features/premium/components/tour/previews/CompositionPreview"
import { CoverPreview } from "@/features/premium/components/tour/previews/CoverPreview"
import { EventsPreview } from "@/features/premium/components/tour/previews/EventsPreview"
import { HeadStartPreview } from "@/features/premium/components/tour/previews/HeadStartPreview"
import { PartnerPreview } from "@/features/premium/components/tour/previews/PartnerPreview"
import { PrivatePreview } from "@/features/premium/components/tour/previews/PrivatePreview"
import { PromotionPreview } from "@/features/premium/components/tour/previews/PromotionPreview"
import { RepeatPreview } from "@/features/premium/components/tour/previews/RepeatPreview"
import { StatisticsPreview } from "@/features/premium/components/tour/previews/StatisticsPreview"
import { ToppingPreview } from "@/features/premium/components/tour/previews/ToppingPreview"

type PremiumTourProps = {
  /** The viewer's nickname and picture, for the picture of their gold profile. */
  name: string
  image: string | null
  isMember: boolean
}

/**
 * What premium brings, benefit by benefit, each with a picture from the app.
 * The same for a member and for someone without premium; only the line under
 * each differs. A new premium feature adds its benefit here and to
 * `PremiumBenefits`, the short list at the limit of Najdi parťáka.
 */
export function PremiumTour({ name, image, isMember }: PremiumTourProps) {
  const { t } = useTranslation()
  const hash = useLocation({ select: (location) => location.hash })

  // An offer leads to its own benefit. The browser looked for it before the
  // subscription was loaded and this list with it.
  useEffect(() => {
    if (hash) document.getElementById(hash)?.scrollIntoView()
  }, [hash])

  const player = { tone: "player", isMember } as const
  const organizer = { tone: "organizer", isMember } as const

  return (
    <>
      <TourSection
        title={t("premium.benefits.player")}
        note={t("premium.tour.adFree")}
      >
        <TourBenefit
          {...player}
          benefit="headStart"
          size="lead"
          preview={<HeadStartPreview />}
        />
        <TourBenefit
          {...player}
          benefit="composition"
          size="narrow"
          preview={<CompositionPreview />}
        />
        <TourBenefit
          {...player}
          benefit="watching"
          size="wide"
          preview={
            <EventsPreview
              title={t("premium.tour.samples.watched")}
              icon={BellRing}
              events={[{ event: "tennis" }, { event: "floorball" }, { event: "badminton" }]}
            />
          }
        />
        <TourBenefit
          {...player}
          benefit="look"
          size="wide"
          preview={
            <CoverPreview
              name={name}
              image={image}
            />
          }
        />
        <TourBenefit
          {...player}
          benefit="partners"
          size="narrow"
          preview={<PartnerPreview />}
        />
      </TourSection>
      <TourSection title={t("premium.benefits.organizer")}>
        <TourBenefit
          {...organizer}
          benefit="promotions"
          size="lead"
          preview={<PromotionPreview />}
        />
        <TourBenefit
          {...organizer}
          benefit="toppings"
          size="wide"
          preview={<ToppingPreview />}
        />
        <TourBenefit
          {...organizer}
          benefit="statistics"
          size="narrow"
          preview={<StatisticsPreview />}
        />
        <TourBenefit
          {...organizer}
          benefit="repeat"
          size="narrow"
          preview={<RepeatPreview />}
        />
        <TourBenefit
          {...organizer}
          benefit="unlimited"
          size="wide"
          preview={
            <EventsPreview
              title={t("myEvents.title")}
              icon={CalendarCheck}
              events={[
                { event: "volleyball" },
                { event: "swimming" },
                { event: "badminton" },
                { event: "tennis" },
                { event: "volleyball", weeks: 1 },
              ]}
            />
          }
        />
        <TourBenefit
          {...organizer}
          benefit="private"
          size="lead"
          preview={<PrivatePreview />}
        />
      </TourSection>
    </>
  )
}
