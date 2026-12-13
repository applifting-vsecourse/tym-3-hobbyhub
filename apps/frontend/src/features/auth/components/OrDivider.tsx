import { useTranslation } from "react-i18next"

/** The "or" between Google and the form. */
export function OrDivider() {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-3 typo-small text-muted-foreground">
      <span
        className="h-px flex-1 bg-border"
        aria-hidden
      />
      {t("auth.google.divider")}
      <span
        className="h-px flex-1 bg-border"
        aria-hidden
      />
    </div>
  )
}
