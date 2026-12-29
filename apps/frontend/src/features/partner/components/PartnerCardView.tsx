import type { ReactNode } from "react"
import { MapPin, Users } from "lucide-react"
import { useTranslation } from "react-i18next"

import { isActivityKey } from "@/components/hobbyhub/activity/ActivityIcon"
import { ActivityToken } from "@/components/hobbyhub/activity/ActivityToken"
import { PremiumAvatar } from "@/components/hobbyhub/premium/PremiumAvatar"
import { OverCover } from "@/components/hobbyhub/profile/OverCover"
import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { ProfileCover } from "@/components/hobbyhub/profile/ProfileCover"
import { Badge } from "@/components/ui/badge"

import type { PartnerCard } from "@/features/partner/api/partnerSchemas"

export type ActivityLabel = (activity: { name: string; icon: string }) => string

type PartnerCardViewProps = {
  card: PartnerCard
  activityLabel: ActivityLabel
  /** "⋯" over the cover: report, block, the profile. */
  menu?: ReactNode
}

/**
 * Karta parťáka: only what the card may say (ADR-0044):
 * never the age, the home or an exact distance; the gender only when shown.
 */
export function PartnerCardView({ card, activityLabel, menu }: PartnerCardViewProps) {
  const { t } = useTranslation()

  return (
    <article
      aria-label={card.name}
      className="overflow-hidden rounded-xl border border-border bg-card text-card-foreground"
    >
      <div className="relative">
        <ProfileCover
          cover={card.cover}
          firstActivityIcon={card.sharedActivities[0]?.activity.icon}
          className="h-32 rounded-none md:h-36"
        />
        {menu ? <div className="absolute top-3 left-3">{menu}</div> : null}
        <span className="absolute top-3 right-3 inline-flex h-7 items-center gap-2 rounded-full bg-card px-3 typo-caption text-foreground">
          <MapPin
            aria-hidden
            className="size-3.5"
          />
          {t(`partners.card.distance.${card.distance}`)}
        </span>
      </div>
      <div className="flex flex-col gap-4 px-4 pb-4">
        {/* Only the avatar reaches over the cover; the name starts under it. */}
        <OverCover
          avatarSize="xl"
          className="relative flex items-start gap-3"
        >
          <PremiumAvatar
            isPremium={card.isPremium ?? false}
            size="lg"
          >
            <PersonAvatar
              name={card.name}
              photo={card.image}
              size="xl"
              className="ring-4 ring-card"
            />
          </PremiumAvatar>
          <div className="flex min-w-0 flex-col pt-8">
            <h2 className="typo-h3 break-words text-foreground">{card.name}</h2>
            {card.gender ? (
              <p className="typo-small text-muted-foreground">
                {t(`partners.card.gender.${card.gender}`)}
              </p>
            ) : null}
          </div>
        </OverCover>
        {card.bio ? (
          <p className="line-clamp-3 typo-body break-words whitespace-pre-line text-foreground">
            {card.bio}
          </p>
        ) : null}
        <section className="flex flex-col gap-2">
          <h3 className="typo-label text-muted-foreground">{t("partners.card.shared")}</h3>
          <ul className="flex flex-col gap-2">
            {card.sharedActivities.map(({ activity, level }) => (
              <li
                key={activity.id}
                className="flex items-center gap-3"
              >
                {isActivityKey(activity.icon) ? (
                  <ActivityToken
                    activity={activity.icon}
                    isSelected
                  />
                ) : null}
                <span className="flex-1 typo-label-lg text-foreground">
                  {activityLabel(activity)}
                </span>
                {level ? <Badge variant="secondary">{level.name}</Badge> : null}
              </li>
            ))}
          </ul>
        </section>
        {card.sharedGroups.length > 0 ? (
          <p className="flex items-start gap-2 border-t border-border pt-3 typo-small text-muted-foreground">
            <Users
              aria-hidden
              className="mt-1 size-4 shrink-0"
            />
            <span>
              {t("partners.card.groups", { count: card.sharedGroups.length })}{" "}
              <span className="text-foreground">
                {card.sharedGroups.map((group) => group.name).join(", ")}
              </span>
            </span>
          </p>
        ) : null}
      </div>
    </article>
  )
}
