import { useId } from "react"
import { ExternalLink } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import { GearAdHeading } from "@/features/gear-ad/components/GearAdHeading"
import { ShopLink } from "@/features/gear-ad/components/ShopLink"
import { CONCEALED } from "@/features/gear-ad/lib/concealed"
import type { GearOffer } from "@/features/gear-ad/lib/gearOffers"

/** The ad on the event detail: three pieces of gear and the whole category. */
export function GearAd({
  offer,
  isConcealed = false,
}: {
  offer: GearOffer
  isConcealed?: boolean
}) {
  const { t } = useTranslation()
  const headingId = useId()
  const activity = t(`gearAd.activity.${offer.activity}`)

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex flex-col gap-3 border-t border-border pt-6 lg:border-t-0 lg:pt-4",
        isConcealed && CONCEALED,
      )}
    >
      <GearAdHeading
        id={headingId}
        title={t("gearAd.title", { activity })}
      />
      <ul className="grid grid-cols-3 gap-2 lg:gap-3">
        {offer.products.map(({ name, image, href }) => (
          <li key={name}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="group flex flex-col gap-2 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <img
                src={image}
                alt=""
                className="aspect-square w-full rounded-lg md:w-18"
              />
              <span className="flex flex-col">
                <span className="typo-label text-foreground underline-offset-4 group-hover:underline">
                  {t(`gearAd.products.${name}`)}
                </span>{" "}
                <span className="inline-flex items-center gap-1 typo-small text-muted-foreground">
                  {t("gearAd.shop")}
                  <ExternalLink
                    aria-hidden
                    className="size-3"
                  />
                </span>{" "}
                <span className="sr-only">{t("common.newWindow")}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <div className="flex flex-col">
        <ShopLink href={offer.href}>{t("gearAd.all", { activity })}</ShopLink>
        <p className="typo-small text-muted-foreground">{t("gearAd.disclaimer")}</p>
      </div>
    </section>
  )
}
