import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

type DoneFooterProps = {
  /** The quiet second way: withdraw the request, or close. */
  label: string
  onClick: () => void
}

/** Under a sent request or a taken place: more events, or the quiet way. */
export function DoneFooter({ label, onClick }: DoneFooterProps) {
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
