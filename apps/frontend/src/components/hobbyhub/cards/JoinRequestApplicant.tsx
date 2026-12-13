import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { PremiumAvatar } from "@/components/hobbyhub/premium/PremiumAvatar"
import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

export type JoinRequestApplicantProps = {
  name: string
  /** Photo URL; initials stand in without one. */
  photo?: string | null
  hasVerifiedEmail?: boolean
  bio?: string | null
  /** When set, the name links to this person's profile (F-04.2). */
  profileUserId?: string
  /** #303: the premium badge on the avatar. */
  isPremium?: boolean
}

/**
 * Who asks: all the organiser sees of them. The request form shows the
 * applicant the same block, so they know what the organiser will see.
 */
export function JoinRequestApplicant({
  name,
  photo,
  hasVerifiedEmail = false,
  bio,
  profileUserId,
  isPremium = false,
}: JoinRequestApplicantProps) {
  const { t } = useTranslation()

  return (
    <div className="flex items-start gap-3">
      <PremiumAvatar isPremium={isPremium}>
        <PersonAvatar
          name={name}
          photo={photo}
          size="xl"
        />
      </PremiumAvatar>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="typo-title break-words text-foreground">
            {profileUserId ? (
              <Link
                to="/profile/$userId"
                params={{ userId: profileUserId }}
                className="underline-offset-4 hover:underline"
              >
                {name}
              </Link>
            ) : (
              name
            )}
          </h3>
          {hasVerifiedEmail ? (
            <StatusBadge status="approved">{t("hobbyhub.joinRequest.verified")}</StatusBadge>
          ) : null}
        </div>
        {bio ? (
          <p className="typo-small break-words whitespace-pre-line text-muted-foreground">{bio}</p>
        ) : null}
      </div>
    </div>
  )
}
