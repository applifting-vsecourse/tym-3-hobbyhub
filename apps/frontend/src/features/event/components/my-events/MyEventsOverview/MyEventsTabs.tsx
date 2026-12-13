import { useTranslation } from "react-i18next"

import { PageTab } from "@/components/hobbyhub/navigation/PageTab"
import { PageTabs } from "@/components/hobbyhub/navigation/PageTabs"

import type { MyEventsTab } from "@/features/event/components/my-events/MyEventsOverview/myEventsTab"

/**
 * "Přihlášky" / "Pořádám" / "Zajímá mě": links, because the tab lives in the
 * URL (`/my-events`, `?tab=hosted`, `?tab=interested`). Switching keeps the
 * filters.
 */
export function MyEventsTabs({
  active,
  labels,
}: {
  active: MyEventsTab
  labels: Record<MyEventsTab, string>
}) {
  const { t } = useTranslation()

  return (
    <PageTabs label={t("myEvents.tabs.label")}>
      <PageTab
        to="/my-events"
        // The private-only filter belongs to "Pořádám" (#301).
        search={(previous) => ({ ...previous, tab: undefined, private: undefined })}
        isActive={active === "applications"}
      >
        {labels.applications}
      </PageTab>
      <PageTab
        to="/my-events"
        search={(previous) => ({ ...previous, tab: "hosted" as const })}
        isActive={active === "hosted"}
      >
        {labels.hosted}
      </PageTab>
      <PageTab
        to="/my-events"
        search={(previous) => ({ ...previous, tab: "interested" as const, private: undefined })}
        isActive={active === "interested"}
      >
        {labels.interested}
      </PageTab>
    </PageTabs>
  )
}
