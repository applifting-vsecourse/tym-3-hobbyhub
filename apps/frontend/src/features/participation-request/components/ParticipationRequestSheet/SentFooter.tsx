import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

type SentFooterProps = {
  /** The quiet second button: withdraw the request, or just close. */
  label: string
  onClick: () => void
}

/** The way on after sending: look for more events, or the quiet second button. */
export function SentFooter({ label, onClick }: SentFooterProps) {
  const { t } = useTranslation()

  return (
    <>
      <Button asChild>
        <Link to={ROUTES.events}>{t("participationRequests.sent.findMore")}</Link>
      </Button>
      <Button
        variant="ghost"
        onClick={onClick}
      >
        {label}
      </Button>
    </>
  )
}
