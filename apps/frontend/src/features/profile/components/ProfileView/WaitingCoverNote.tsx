import { Link } from "@tanstack/react-router"
import { Trans, useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { isPremiumCoverId } from "@/components/hobbyhub/profile/profileCovers"

/**
 * Under one's own name once premium ended: the gold cover is hidden, not lost.
 * Only the owner is told; everyone else sees an ordinary cover.
 */
export function WaitingCoverNote({ cover }: { cover: string | null | undefined }) {
  const { t } = useTranslation()
  if (!cover || !isPremiumCoverId(cover)) return null

  return (
    <p className="typo-small text-muted-foreground">
      <Trans
        t={t}
        i18nKey="profile.view.waitingCover"
        values={{ cover: t(`hobbyhub.profileCover.gold.names.${cover}`) }}
        components={{
          premium: (
            <Link
              to={ROUTES.premium}
              className="underline underline-offset-4"
            />
          ),
        }}
      />
    </p>
  )
}
