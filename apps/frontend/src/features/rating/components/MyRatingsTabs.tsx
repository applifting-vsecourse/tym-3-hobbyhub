import { useTranslation } from "react-i18next"

import { PageTab } from "@/components/hobbyhub/navigation/PageTab"
import { PageTabs } from "@/components/hobbyhub/navigation/PageTabs"

/** The three parts of "Moje hodnocení"; the first one has no param in the URL. */
export type MyRatingsTab = "organizer" | "participant" | "given"

/**
 * The parts as links, because the part lives in the URL (`/profile/ratings`,
 * `?tab=participant`, `?tab=given`), so a link can open a given one.
 */
export function MyRatingsTabs({ active }: { active: MyRatingsTab }) {
  const { t } = useTranslation()

  return (
    <PageTabs label={t("rating.mine.tabs.label")}>
      <PageTab
        to="/profile/ratings"
        search={{}}
        isActive={active === "organizer"}
      >
        {t("rating.mine.tabs.asOrganizer")}
      </PageTab>
      <PageTab
        to="/profile/ratings"
        search={{ tab: "participant" }}
        isActive={active === "participant"}
      >
        {t("rating.mine.tabs.asParticipant")}
      </PageTab>
      <PageTab
        to="/profile/ratings"
        search={{ tab: "given" }}
        isActive={active === "given"}
      >
        {t("rating.mine.tabs.given")}
      </PageTab>
    </PageTabs>
  )
}
