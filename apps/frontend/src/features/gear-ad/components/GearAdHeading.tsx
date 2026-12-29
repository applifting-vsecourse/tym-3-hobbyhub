import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

type GearAdHeadingProps = {
  id: string
  title: string
  /** `title` inside a sheet, under the sheet's own title. */
  size?: "h3" | "title"
}

/** The ad's heading, always with the label that says it is an ad. */
export function GearAdHeading({ id, title, size = "h3" }: GearAdHeadingProps) {
  const { t } = useTranslation()

  return (
    <div className="flex items-center justify-between gap-3">
      <h2
        id={id}
        className={cn("text-foreground", size === "h3" ? "typo-h3" : "typo-title")}
      >
        {title}
      </h2>
      <Badge variant="secondary">{t("gearAd.label")}</Badge>
    </div>
  )
}
