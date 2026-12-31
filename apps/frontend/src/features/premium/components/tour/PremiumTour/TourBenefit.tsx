import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import { TOUR_LINKS, tourAnchor, type TourBenefitKey } from "@/features/premium/lib/premiumTour"

const SIZES = {
  /** The whole width: the text beside the picture on a computer. */
  lead: "md:col-span-2 lg:col-span-12 lg:grid-cols-12 lg:items-center lg:gap-x-12",
  wide: "md:row-span-2 md:grid-rows-subgrid lg:col-span-7",
  narrow: "md:row-span-2 md:grid-rows-subgrid lg:col-span-5",
} as const

const TONES = {
  player: "bg-accent",
  organizer: "bg-muted",
} as const

type TourBenefitProps = {
  benefit: TourBenefitKey
  /** Two beside each other share their rows, so their pictures are equally tall. */
  size: keyof typeof SIZES
  tone: keyof typeof TONES
  /** A piece of the app with made-up people and events. */
  preview: ReactNode
  /** A member gets the way to the feature, the others what they have without premium. */
  isMember: boolean
}

/**
 * One benefit of premium: a picture from the app and what it brings. The
 * picture is hidden from screen readers and nothing in it can be used: the
 * words under it say the same.
 */
export function TourBenefit({ benefit, size, tone, preview, isMember }: TourBenefitProps) {
  const { t } = useTranslation()
  const isLead = size === "lead"

  return (
    <article
      id={tourAnchor(benefit)}
      // Under the header, which stays at the top of the window.
      className={cn("grid scroll-mt-24 gap-4", SIZES[size])}
    >
      <div
        aria-hidden
        inert
        className={cn(
          "flex items-center justify-center rounded-xl px-4 py-6 md:px-6",
          TONES[tone],
          isLead && "lg:order-2 lg:col-span-7 lg:min-h-72",
        )}
      >
        {preview}
      </div>
      <div
        className={cn(
          "flex flex-col items-start gap-2 self-start",
          isLead && "lg:col-span-5 lg:self-center",
        )}
      >
        <h3 className={cn("typo-h3 text-foreground", isLead && "lg:typo-h2")}>
          {t(`premium.tour.${benefit}.title`)}
        </h3>
        <p className="max-w-prose typo-body text-muted-foreground">
          {t(`premium.tour.${benefit}.text`)}
        </p>
        {isMember ? (
          <Link
            {...TOUR_LINKS[benefit]}
            className="inline-flex min-h-11 items-center gap-1 rounded-sm typo-label-lg text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring md:min-h-9"
          >
            {t(`premium.tour.${benefit}.link`)}
            <ChevronRight
              aria-hidden
              className="size-4"
            />
          </Link>
        ) : (
          <p className="max-w-prose border-l-2 border-border pl-3 typo-small text-muted-foreground">
            {t(`premium.tour.${benefit}.without`)}
          </p>
        )}
      </div>
    </article>
  )
}
