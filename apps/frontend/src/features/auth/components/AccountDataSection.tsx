import { useId } from "react"
import { Download, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { useDownloadAccountData } from "@/features/auth/hooks/useAccountMutations"

/**
 * #307: "Stáhnout moje data", a ZIP with one CSV per area (profile, groups,
 * events, texts). Only the person's own data (visibility matrix).
 */
export function AccountDataSection() {
  const { t } = useTranslation()
  const headingId = useId()
  const download = useDownloadAccountData()

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 border-t border-border pt-8"
    >
      <div className="flex flex-col gap-1">
        <h2
          id={headingId}
          className="typo-h3 text-foreground"
        >
          {t("account.data.title")}
        </h2>
        <p className="typo-small text-muted-foreground">{t("account.data.description")}</p>
      </div>
      <div className="flex flex-col items-start gap-2">
        <Button
          type="button"
          variant="outline"
          className="max-md:h-11"
          disabled={download.isPending}
          onClick={() => download.mutate()}
        >
          {download.isPending ? (
            <Loader2
              aria-hidden="true"
              className="size-4 animate-spin"
            />
          ) : (
            <Download aria-hidden="true" />
          )}
          {download.isPending ? t("account.data.downloading") : t("account.data.download")}
        </Button>
        {download.isError ? (
          <p
            role="alert"
            className="typo-small text-destructive"
          >
            {t("account.data.failed")}
          </p>
        ) : null}
      </div>
    </section>
  )
}
