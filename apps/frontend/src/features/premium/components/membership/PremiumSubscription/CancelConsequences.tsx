import { useId } from "react"
import {
  Ban,
  BellRing,
  CalendarCheck,
  ChartColumn,
  Check,
  CopyPlus,
  HeartHandshake,
  Image,
  Lock,
  Megaphone,
  Timer,
  Users,
  UsersRound,
} from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumFacts } from "@/components/hobbyhub/premium/PremiumFacts"

import type { CancelFacts } from "@/features/premium/components/membership/PremiumSubscription/cancelFacts"

type CancelConsequencesProps = {
  /** The last day of the paid period, short: "30. ledna". */
  day: string
  facts: CancelFacts
}

/**
 * What ends with premium and what stays. Everything that ends is there, tried
 * or not: whatever the server refuses without premium has a line here, and never how much the member used it: whoever used little would only
 * read a reason to leave (ADR-0057).
 */
export function CancelConsequences({ day, facts }: CancelConsequencesProps) {
  const { t } = useTranslation()
  const endsId = useId()
  const staysId = useId()

  const ends = [
    { icon: Timer, text: t("premium.cancelSheet.ends.headStart") },
    { icon: BellRing, text: t("premium.cancelSheet.ends.watching") },
    { icon: Users, text: t("premium.cancelSheet.ends.composition") },
    {
      icon: Image,
      text: facts.goldCover
        ? t("premium.cancelSheet.ends.cover", { name: facts.goldCover })
        : t("premium.cancelSheet.ends.badge"),
    },
    { icon: ChartColumn, text: t("premium.cancelSheet.ends.statistics") },
    { icon: Megaphone, text: t("premium.cancelSheet.ends.promotions") },
    { icon: CalendarCheck, text: t("premium.cancelSheet.ends.events") },
    { icon: Lock, text: t("premium.cancelSheet.ends.privateEvents") },
    { icon: UsersRound, text: t("premium.cancelSheet.ends.groups") },
    { icon: CopyPlus, text: t("premium.cancelSheet.ends.repeat") },
    { icon: HeartHandshake, text: t("premium.cancelSheet.ends.partners") },
    { icon: Ban, text: t("premium.cancelSheet.ends.ads") },
  ]
  const stays = [
    ...(facts.hasUnusedAllowance ? [t("premium.cancelSheet.stays.allowance", { day })] : []),
    t("premium.cancelSheet.stays.events"),
    ...(facts.hasRunningTopping ? [t("premium.cancelSheet.stays.topping")] : []),
  ].map((text) => ({ icon: Check, text }))

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby={endsId}
        className="flex flex-col gap-3"
      >
        <h3
          id={endsId}
          className="typo-title text-foreground"
        >
          {t("premium.cancelSheet.ends.title", { day })}
        </h3>
        <PremiumFacts facts={ends} />
      </section>
      <section
        aria-labelledby={staysId}
        className="flex flex-col gap-3"
      >
        <h3
          id={staysId}
          className="typo-title text-foreground"
        >
          {t("premium.cancelSheet.stays.title")}
        </h3>
        <PremiumFacts facts={stays} />
      </section>
    </div>
  )
}
