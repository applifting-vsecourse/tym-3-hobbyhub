import { Copy, Lock } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { PreviewPanel } from "@/features/premium/components/tour/previews/PreviewPanel"

export function PrivatePreview() {
  const { t } = useTranslation()

  return (
    <PreviewPanel>
      <p className="flex items-center gap-2 typo-h3">
        <Lock className="size-5 shrink-0 text-muted-foreground" />
        {t("events.privateEvent.figure")}
      </p>
      <p className="typo-body text-muted-foreground">{t("events.privateEvent.facts.link")}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button">
          <Copy />
          {t("events.inviteLink.copy")}
        </Button>
        <Button
          type="button"
          variant="outline"
        >
          {t("events.inviteLink.share")}
        </Button>
      </div>
    </PreviewPanel>
  )
}
