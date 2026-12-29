import { useId } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import { GearAdHeading } from "@/features/gear-ad/components/GearAdHeading"
import { ShopLink } from "@/features/gear-ad/components/ShopLink"
import { CONCEALED } from "@/features/gear-ad/lib/concealed"
import type { GearOffer } from "@/features/gear-ad/lib/gearOffers"

/** The short ad in the confirmation of a request or a seat: pictures and one link. */
export function GearPrompt({
  offer,
  isConcealed = false,
}: {
  offer: GearOffer
  isConcealed?: boolean
}) {
  const { t } = useTranslation()
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex w-full flex-col gap-2 border-t border-border pt-4 text-left",
        isConcealed && CONCEALED,
      )}
    >
      <GearAdHeading
        id={headingId}
        title={t("gearAd.prompt", { activity: t(`gearAd.activity.${offer.activity}`) })}
        size="title"
      />
      <div className="flex items-center gap-3">
        {/* The pictures give way on a narrow phone, so the link stays on one line. */}
        <div className="flex min-w-0 gap-2">
          {offer.products.map(({ name, image }) => (
            <img
              key={name}
              src={image}
              alt=""
              className="aspect-square w-14 min-w-0 rounded-md"
            />
          ))}
        </div>
        <div className="shrink-0">
          <ShopLink href={offer.href}>{t("gearAd.choose")}</ShopLink>
        </div>
      </div>
      <p className="typo-small text-muted-foreground">{t("gearAd.disclaimer")}</p>
    </section>
  )
}
