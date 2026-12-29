import { useId } from "react"
import {
  Ban,
  Bell,
  CalendarDays,
  ChartColumn,
  CopyPlus,
  HeartHandshake,
  Image,
  Lock,
  Megaphone,
  Timer,
  TrendingUp,
  Users,
} from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumFacts } from "@/components/hobbyhub/premium/PremiumFacts"

/**
 * What premium unlocks, for someone looking for a game and for someone who runs
 * one. Only what it can do today; a new premium feature adds its line here.
 */
export function PremiumBenefits() {
  const { t } = useTranslation()
  const playerId = useId()
  const organizerId = useId()

  const groups = [
    {
      id: playerId,
      title: t("premium.benefits.player"),
      facts: [
        { icon: Timer, text: t("premium.benefits.headStart") },
        { icon: Users, text: t("premium.benefits.composition") },
        { icon: Bell, text: t("premium.benefits.watching") },
        { icon: HeartHandshake, text: t("premium.benefits.partners") },
        { icon: Image, text: t("premium.benefits.look") },
        { icon: Ban, text: t("premium.benefits.adFree") },
      ],
    },
    {
      id: organizerId,
      title: t("premium.benefits.organizer"),
      facts: [
        { icon: Megaphone, text: t("premium.benefits.promotions") },
        { icon: TrendingUp, text: t("premium.benefits.toppings") },
        { icon: Lock, text: t("premium.benefits.private") },
        { icon: CopyPlus, text: t("premium.benefits.repeat") },
        { icon: ChartColumn, text: t("premium.benefits.statistics") },
        { icon: CalendarDays, text: t("premium.benefits.unlimited") },
      ],
    },
  ]

  return (
    // By its own width, not the window's: it also sits in the narrow column at
    // the limit of Najdi parťáka.
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-8">
      {groups.map(({ id, title, facts }) => (
        <section
          key={id}
          aria-labelledby={id}
          className="flex flex-col gap-4"
        >
          <h2
            id={id}
            className="typo-h3 text-foreground"
          >
            {title}
          </h2>
          <PremiumFacts facts={facts} />
        </section>
      ))}
    </div>
  )
}
