import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { useResumeSubscription } from "@/features/premium/hooks/usePremium"

export function ResumeButton() {
  const { t } = useTranslation()
  const resume = useResumeSubscription()

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        disabled={resume.isPending}
        onClick={() => resume.mutate()}
      >
        {resume.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
        {t("premium.cancelled.resume")}
      </Button>
      {resume.isError ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {t("premium.cancelled.resumeFailed")}
        </p>
      ) : null}
    </div>
  )
}
