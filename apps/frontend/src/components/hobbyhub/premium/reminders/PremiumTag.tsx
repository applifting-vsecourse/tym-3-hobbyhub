import { Crown } from "lucide-react"
import { useTranslation } from "react-i18next"

/**
 * Štítek Premium — beside the heading of something only a member sees, so they
 * know what they have it for. Never shown to anyone without premium: for them
 * the way in is a `PremiumButton`.
 */
export function PremiumTag() {
  const { t } = useTranslation()

  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-premium px-2.5 py-0.5 typo-caption text-foreground">
      <Crown
        aria-hidden
        className="size-3.5 text-premium"
      />
      {t("hobbyhub.premiumTag")}
    </span>
  )
}
