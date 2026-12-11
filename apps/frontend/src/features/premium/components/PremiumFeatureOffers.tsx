import { useState } from "react"
import {
  ArrowUpToLine,
  BadgeCheck,
  Bell,
  CalendarClock,
  EyeOff,
  Heart,
  HeartHandshake,
  Link2,
  MapPin,
} from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { PremiumNotice } from "@/components/hobbyhub/premium/PremiumNotice"
import { Button } from "@/components/ui/button"

import { PremiumOfferSheet } from "@/features/premium/components/PremiumOfferSheet"
import { useDismissPremiumTeaser } from "@/features/premium/hooks/usePremium"

type PromotionOfferSheetProps = {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
}

// #303: the offer of premium behind each premium feature, for someone without
// it. The premium feature owns them; the pages compose them where the feature is.

/** The offer behind "Propagovat akci". */
function PromotionOfferSheet({ isOpen, onOpenChange }: PromotionOfferSheetProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      feature="promote"
      title={t("eventPromotion.title")}
      figure={t("eventPromotion.offer.figure")}
      text={t("eventPromotion.offer.text")}
      facts={[
        { icon: Heart, text: t("eventPromotion.facts.who") },
        { icon: Bell, text: t("eventPromotion.facts.how") },
        { icon: BadgeCheck, text: t("eventPromotion.facts.label") },
      ]}
    />
  )
}

/**
 * #303: "Propagovat akci" among the tools of a main organizer without
 * premium. It looks the same as with premium (DESIGN.md) and opens the offer.
 */
export function PromoteEventOffer({ surface }: { surface?: "light" | "dark" }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <PremiumButton
        type="button"
        surface={surface}
        className="w-full"
        onClick={() => setIsOpen(true)}
      >
        {t("eventPromotion.open")}
      </PremiumButton>
      <PromotionOfferSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  )
}

/**
 * #302, ADR-0044: the offer once today's "Chci hrát spolu" are used up in
 * Najdi parťáka. The search itself is free; only the limit is premium.
 */
export function PartnerOfferSheet({ isOpen, onOpenChange }: PromotionOfferSheetProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      feature="partner"
      title={t("partners.title")}
      figure={t("partners.offer.figure")}
      text={t("partners.offer.text")}
      facts={[
        { icon: HeartHandshake, text: t("partners.offer.facts.unlimited") },
        { icon: MapPin, text: t("partners.offer.facts.nearby") },
        { icon: CalendarClock, text: t("partners.offer.facts.tomorrow") },
      ]}
    />
  )
}

/**
 * "Topovat akci" among the tools of a main organizer without premium (#298,
 * #303): the same button as with premium, and the same offer as promoting.
 * The gold header says what the topping sheet says with premium: until when
 * the event would go first.
 */
export function TopEventOffer({ startAt, surface }: { startAt: Date; surface?: "light" | "dark" }) {
  const { t, i18n } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const until = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    day: "numeric",
    month: "numeric",
  }).format(startAt)

  return (
    <>
      <PremiumButton
        type="button"
        surface={surface}
        className="w-full"
        onClick={() => setIsOpen(true)}
      >
        {t("eventTopping.open")}
      </PremiumButton>
      <PremiumOfferSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        feature="top"
        title={t("eventTopping.title")}
        figure={t("eventTopping.until", { date: until })}
        text={t("eventTopping.willBeFirst")}
        facts={[
          { icon: ArrowUpToLine, text: t("eventTopping.facts.first") },
          { icon: CalendarClock, text: t("eventTopping.facts.until") },
          { icon: BadgeCheck, text: t("eventTopping.facts.label") },
        ]}
      />
    </>
  )
}

/**
 * #303, ADR-0041: the quiet card under the roster of one's own upcoming event,
 * for a main organizer without premium. Closed, it stays away from every
 * event for a week, on every device; the button among the tools stays.
 */
export function PromotionTeaser() {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const dismiss = useDismissPremiumTeaser()

  return (
    <>
      <PremiumNotice
        title={t("eventPromotion.teaser.title")}
        text={t("eventPromotion.teaser.text")}
        action={
          <Button
            type="button"
            variant="link"
            className="h-auto p-0"
            onClick={() => setIsOpen(true)}
          >
            {t("eventPromotion.teaser.action")}
          </Button>
        }
        dismissLabel={t("eventPromotion.teaser.dismiss")}
        isDismissing={dismiss.isPending}
        onDismiss={() => dismiss.mutate()}
      />
      <PromotionOfferSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  )
}

type PrivateEventOfferProps = {
  isOpen: boolean
  onOpenChange: (isNextOpen: boolean) => void
  /** The typed event, given back after paying. */
  getDraft: () => unknown
  /** Right before leaving for the payment. */
  onLeave: () => void
}

/** #303: the offer behind "Udělat akci soukromou" in the form of a new event. */
export function PrivateEventOffer({
  isOpen,
  onOpenChange,
  getDraft,
  onLeave,
}: PrivateEventOfferProps) {
  const { t } = useTranslation()

  return (
    <PremiumOfferSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      feature="private"
      title={t("events.privateEvent.title")}
      figure={t("events.privateEvent.figure")}
      text={t("events.privateEvent.text")}
      facts={[
        { icon: EyeOff, text: t("events.privateEvent.facts.hidden") },
        { icon: Link2, text: t("events.privateEvent.facts.link") },
      ]}
      getDraft={getDraft}
      onLeave={onLeave}
    />
  )
}
