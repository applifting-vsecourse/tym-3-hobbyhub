import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

type GroupsHeaderProps = { /** The page's tabs, for a signed-in viewer. */ tabs?: ReactNode }

// The title, what groups are and the way to a new one; with the tabs under it.
export function GroupsHeader({ tabs }: GroupsHeaderProps) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-4">
          <h1 className="typo-h1 text-foreground">{t("groups.list.title")}</h1>
          <Button asChild>
            <Link to={ROUTES.newGroup}>{t("groups.list.create")}</Link>
          </Button>
        </div>
        <p className="max-w-prose typo-body text-muted-foreground">{t("groups.list.intro")}</p>
      </div>
      {tabs}
    </div>
  )
}
