import { useState } from "react"
import { Link } from "@tanstack/react-router"
import { PencilLine, Users } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { PremiumNotice } from "@/components/hobbyhub/premium/PremiumNotice"
import { Button } from "@/components/ui/button"

import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"

type GroupLimitNoticeProps = {
  /** The groups the person owns already. */
  groups: { id: string; name: string }[]
  /** The typed group, given back after paying. */
  getDraft: () => unknown
  /** Right before leaving for the payment. */
  onLeave: () => void
}

/**
 * Over the form of a new group, for someone without premium who owns one
 * already: the way to more, and the way that costs nothing, joining a group of
 * someone else.
 */
export function GroupLimitNotice({ groups, getDraft, onLeave }: GroupLimitNoticeProps) {
  const { t } = useTranslation()
  const [isOfferOpen, setIsOfferOpen] = useState(false)

  return (
    <>
      <PremiumNotice
        title={t("premium.limits.groups.title", { count: groups.length, name: groups[0]?.name })}
        text={t("premium.limits.groups.text")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <PremiumButton
              type="button"
              size="sm"
              onClick={() => setIsOfferOpen(true)}
            >
              {t("premium.limits.unlimited")}
            </PremiumButton>
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="max-md:h-11"
            >
              <Link to={ROUTES.groups}>{t("premium.limits.groups.find")}</Link>
            </Button>
          </div>
        }
      />
      <PremiumOfferSheet
        isOpen={isOfferOpen}
        onOpenChange={setIsOfferOpen}
        feature="groups"
        title={t("premium.limits.groups.offerTitle")}
        figure={t("premium.limits.unlimited")}
        text={t("premium.limits.groups.offerText")}
        facts={[
          { icon: Users, text: t("premium.limits.groups.facts.unlimited") },
          { icon: PencilLine, text: t("premium.limits.groups.facts.kept") },
        ]}
        getDraft={getDraft}
        onLeave={onLeave}
      />
    </>
  )
}
