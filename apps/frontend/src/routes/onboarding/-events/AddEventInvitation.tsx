import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import PlusIcon from "@/assets/ui-icons/plus.svg?react"
import { Button } from "@/components/ui/button"

/** An empty place to take, as in the roster: host an event of your own. */
export function AddEventInvitation({ text }: { text: string }) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-3 rounded-lg border-2 border-dashed border-primary bg-accent p-4 md:flex-row md:items-center md:gap-6">
      <p className="flex-1 typo-body text-pretty text-foreground">{text}</p>
      <Button
        asChild
        variant="outline"
        className="bg-card"
      >
        <Link to={ROUTES.newEvent}>
          <PlusIcon aria-hidden />
          {t("onboarding.end.add")}
        </Link>
      </Button>
    </div>
  )
}
