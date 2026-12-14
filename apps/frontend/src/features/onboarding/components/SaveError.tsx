import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"

export function SaveError({ isVisible }: { isVisible: boolean }) {
  const { t } = useTranslation()
  if (!isVisible) return null

  return (
    <Alert variant="destructive">
      <AlertDescription>{t("onboarding.saveError")}</AlertDescription>
    </Alert>
  )
}
