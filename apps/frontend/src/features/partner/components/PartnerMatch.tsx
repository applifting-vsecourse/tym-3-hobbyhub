import { Link } from "@tanstack/react-router"
import { HeartHandshake } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import type { PartnerCard } from "@/features/partner/api/partnerSchemas"

type PartnerMatchProps = {
  /** The person who wanted to play too. */
  partner: Pick<PartnerCard, "id" | "name" | "image">
  viewer: { name: string; image: string | null }
  onContinue: () => void
}

/**
 * Shoda (#302, 3a): both of you want to play together, so you are friends.
 * It takes the deck's place until "Hledat dál".
 */
export function PartnerMatch({ partner, viewer, onContinue }: PartnerMatchProps) {
  const { t } = useTranslation()

  return (
    <section
      aria-live="polite"
      className="flex min-h-[60svh] flex-col items-center justify-center gap-6 rounded-xl bg-signal-soft px-5 py-10 text-center"
    >
      <div className="flex items-center">
        <PersonAvatar
          name={viewer.name}
          photo={viewer.image}
          size="2xl"
          className="ring-4 ring-background"
        />
        <PersonAvatar
          name={partner.name}
          photo={partner.image}
          size="2xl"
          className="-ml-6 ring-4 ring-background"
        />
      </div>
      <Badge
        variant="success"
        className="gap-1.5"
      >
        <HeartHandshake
          aria-hidden
          className="size-4"
        />
        {t("partners.match.badge")}
      </Badge>
      <div className="flex flex-col gap-2">
        <h2 className="typo-h2 text-foreground">{t("partners.match.title")}</h2>
        <p className="typo-body text-muted-foreground">
          {t("partners.match.text", { name: partner.name })}
        </p>
      </div>
      <div className="flex w-full max-w-xs flex-col gap-2">
        <Button asChild>
          <Link
            to="/profile/$userId"
            params={{ userId: partner.id }}
          >
            {t("partners.match.profile")}
          </Link>
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={onContinue}
        >
          {t("partners.match.continue")}
        </Button>
      </div>
    </section>
  )
}
