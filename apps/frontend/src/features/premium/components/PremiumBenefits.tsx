import { useId } from "react"
import { Ban, Bell, HeartHandshake, MapPin, Megaphone, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumFacts } from "@/components/hobbyhub/premium/PremiumFacts"

// Only what premium can do today; a new premium feature adds its lines here.
const BENEFITS: {
  icon: LucideIcon
  key: "promotions" | "people" | "channels" | "partners" | "adFree"
}[] = [
  { icon: Megaphone, key: "promotions" },
  { icon: MapPin, key: "people" },
  { icon: Bell, key: "channels" },
  { icon: HeartHandshake, key: "partners" },
  { icon: Ban, key: "adFree" },
]

/** What premium unlocks, for someone who does not have it. */
export function PremiumBenefits() {
  const { t } = useTranslation()
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("premium.benefits.title")}
      </h2>
      <PremiumFacts
        facts={BENEFITS.map(({ icon, key }) => ({ icon, text: t(`premium.benefits.${key}`) }))}
      />
    </section>
  )
}
