import { useId } from "react"
import { Lock } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { CoverTile } from "@/components/hobbyhub/profile/ProfileCoverPicker/CoverTile"
import { PREMIUM_COVER_IDS, PREMIUM_COVERS } from "@/components/hobbyhub/profile/profileCovers"

type GoldCoversProps = {
  value: string | null
  onSelect: (cover: string) => void
  /** Without premium the covers are only shown, with the way to unlock them. */
  isUnlocked: boolean
  onUnlock: () => void
}

/** Zlaté obálky — the covers of HobbyHub Premium, a group of their own under the others. */
export function GoldCovers({ value, onSelect, isUnlocked, onUnlock }: GoldCoversProps) {
  const { t } = useTranslation()
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 pt-4 pb-2"
    >
      <div className="flex items-center justify-between gap-3">
        <h3
          id={headingId}
          className="typo-title text-foreground"
        >
          {t("hobbyhub.profileCover.gold.title")}
        </h3>
        {isUnlocked ? null : (
          <p className="inline-flex items-center gap-1 typo-small text-muted-foreground">
            <Lock
              aria-hidden
              className="size-4"
            />
            {t("hobbyhub.profileCover.gold.locked")}
          </p>
        )}
      </div>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {PREMIUM_COVER_IDS.map((id) => (
          <li key={id}>
            <CoverTile
              src={PREMIUM_COVERS[id]}
              name={t(`hobbyhub.profileCover.gold.names.${id}`)}
              isSelected={value === id}
              onSelect={isUnlocked ? () => onSelect(id) : undefined}
            />
          </li>
        ))}
      </ul>
      {isUnlocked ? null : (
        <PremiumButton
          type="button"
          className="self-start"
          onClick={onUnlock}
        >
          {t("hobbyhub.profileCover.gold.unlock")}
        </PremiumButton>
      )}
    </section>
  )
}
