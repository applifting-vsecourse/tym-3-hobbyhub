import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

type SaveSettingsProps = {
  isSaving: boolean
  isSaved: boolean
}

/** "Uložit" of a group of settings, and the quiet note that it is done: the form stays where it is. */
export function SaveSettings({ isSaving, isSaved }: SaveSettingsProps) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="submit"
        disabled={isSaving}
      >
        {isSaving ? (
          <Loader2
            aria-hidden
            className="size-4 animate-spin"
          />
        ) : null}
        {t("settings.save")}
      </Button>
      {isSaved ? (
        <p
          role="status"
          className="typo-small text-muted-foreground"
        >
          {t("settings.saved")}
        </p>
      ) : null}
    </div>
  )
}
