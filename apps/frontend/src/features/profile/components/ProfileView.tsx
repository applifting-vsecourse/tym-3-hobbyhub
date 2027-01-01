import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { Cake, CalendarClock, CalendarOff, History, Lock, MapPin, Pencil } from "lucide-react"
import { Trans, useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PremiumAvatar } from "@/components/hobbyhub/premium/PremiumAvatar"
import { OverCover } from "@/components/hobbyhub/profile/OverCover"
import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { ProfileCover } from "@/components/hobbyhub/profile/ProfileCover"
import { Button } from "@/components/ui/button"

import type { Profile } from "@/features/profile/api/profileSchemas"
import { ActivityChip } from "@/features/profile/components/ActivityChip"
import { ProfileRatings } from "@/features/profile/components/ProfileRatings"
import { WaitingCoverNote } from "@/features/profile/components/ProfileView/WaitingCoverNote"
import { firstSportIcon } from "@/features/profile/lib/firstSport"

type ProfileViewProps = {
  profile: Profile
  /** Display name of an activity; the activity feature owns the translation. */
  activityLabel: (activity: { name: string; icon: string }) => string
  /**
   * Beside the profile on a large screen, level with the name: the
   * cover runs over both columns above them.
   */
  aside?: ReactNode
  isPremium?: boolean
  /** More of the page under the profile, in its column (changing the password). */
  children?: ReactNode
}

/**
 * Můj profil — the profile as others see it: a tinted cover with the photo on
 * its edge, the nickname, the bio and what I play. What only I see (the home
 * city, the year of birth and what friends see of my events) is set apart and
 * marked as private. Editing is one tap away.
 */
export function ProfileView({
  profile,
  activityLabel,
  aside,
  isPremium = false,
  children,
}: ProfileViewProps) {
  const { t, i18n } = useTranslation()
  const joined = new Intl.DateTimeFormat(i18n.language, { month: "long", year: "numeric" }).format(
    profile.joinedAt,
  )

  return (
    <div className="flex flex-col">
      <div className="flex flex-col">
        <ProfileCover
          cover={profile.cover}
          firstActivityIcon={firstSportIcon(profile.interests.map(({ activity }) => activity))}
        />
        <OverCover
          avatarSize="2xl"
          className="flex items-end justify-between gap-3 px-4 md:px-6"
        >
          {/* ADR-0041: the owner sees their badge as others do. */}
          <PremiumAvatar
            isPremium={isPremium}
            size="lg"
          >
            <PersonAvatar
              name={profile.name}
              photo={profile.image}
              size="2xl"
              className="ring-4 ring-background"
            />
          </PremiumAvatar>
          {/* 8px under the cover at both avatar sizes: the phone's avatar is
              smaller, so the button sits a little below its bottom edge. */}
          <Button
            asChild
            className="-mb-1 md:mb-1"
          >
            <Link to={ROUTES.profileEdit}>
              <Pencil aria-hidden="true" />
              {t("profile.view.edit")}
            </Link>
          </Button>
        </OverCover>
      </div>
      <div className="mt-4 flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-x-8">
        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-col gap-2 px-1">
            <h1 className="typo-h1 text-balance text-foreground">{profile.name}</h1>
            <p className="typo-small text-muted-foreground">
              {t("profile.view.memberSince", { date: joined })}
            </p>
            <WaitingCoverNote cover={profile.waitingCover} />
            {profile.bio ? (
              <p className="mt-1 typo-body-lg whitespace-pre-line text-foreground">{profile.bio}</p>
            ) : (
              <p className="mt-1 typo-body text-muted-foreground">
                {t("profile.view.noBio")}{" "}
                <Link
                  to={ROUTES.profileEdit}
                  className="underline underline-offset-4"
                >
                  {t("profile.view.addBio")}
                </Link>
              </p>
            )}
          </div>

          <ProfileRatings
            ratings={profile.ratings}
            isOwn
          />

          <section
            aria-labelledby="profile-activities"
            className="flex flex-col gap-3 border-t border-border pt-6"
          >
            <h2
              id="profile-activities"
              className="typo-h3 text-foreground"
            >
              {t("profile.interests.title")}
            </h2>
            {profile.interests.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {profile.interests.map(({ activity, level }) => (
                  <ActivityChip
                    key={activity.id}
                    icon={activity.icon}
                    name={activityLabel(activity)}
                    level={level?.name}
                  />
                ))}
              </ul>
            ) : (
              <p className="typo-body text-muted-foreground">
                {t("profile.view.noActivities")}{" "}
                <Link
                  to={ROUTES.profileEdit}
                  className="underline underline-offset-4"
                >
                  {t("profile.view.addActivities")}
                </Link>
              </p>
            )}
          </section>

          <section
            aria-labelledby="profile-private"
            className="flex flex-col gap-3 border-t border-border pt-6"
          >
            <h2
              id="profile-private"
              className="flex items-center gap-2 typo-h3 text-foreground"
            >
              <Lock
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              {t("profile.view.privateTitle")}
            </h2>
            <p className="typo-small text-muted-foreground">{t("profile.view.privateHint")}</p>
            <p className="flex items-center gap-2 typo-body text-foreground">
              <MapPin
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              {profile.address ? profile.address.city : t("profile.view.noAddress")}
            </p>
            <p className="flex items-center gap-2 typo-body text-foreground">
              <Cake
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              {profile.birthYear === null
                ? t("profile.view.noBirthYear")
                : t("profile.view.birthYear", { year: profile.birthYear })}
            </p>
            <p className="flex items-center gap-2 typo-body text-foreground">
              <History
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              {profile.friendsSeeEventHistory
                ? t("profile.view.friendsSeeHistory")
                : t("profile.view.friendsDontSeeHistory")}
            </p>
            <p className="flex items-center gap-2 typo-body text-foreground">
              {profile.friendsSeeUpcomingEvents ? (
                <CalendarClock
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
              ) : (
                <CalendarOff
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
              )}
              {profile.friendsSeeUpcomingEvents
                ? t("profile.view.friendsSeeUpcoming")
                : t("profile.view.friendsDontSeeUpcoming")}
            </p>
            <p className="typo-small text-muted-foreground">
              <Trans
                t={t}
                i18nKey="profile.view.friendVisibilityHint"
                components={{
                  edit: (
                    <Link
                      to={ROUTES.settingsPrivacy}
                      className="underline underline-offset-4"
                    />
                  ),
                }}
              />
            </p>
          </section>
          {children}
        </div>
        {aside}
      </div>
    </div>
  )
}
