import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { Seo } from "@/components/Seo"
import { GivenTab } from "@/routes/_ProtectedPages/profile/-ratings/GivenTab"
import { ReceivedTab } from "@/routes/_ProtectedPages/profile/-ratings/ReceivedTab"

import { useSession } from "@/features/auth/hooks/useSession"
import { MyRatingsTabs, type MyRatingsTab } from "@/features/rating/components/MyRatingsTabs"

// "Jako organizátor" is the default and has no param; anything unknown falls
// back to it.
const myRatingsSearchSchema = z.object({
  tab: z.enum(["participant", "given"]).optional().catch(undefined),
})

// #234: "Moje hodnocení", reached from one's own profile. Only ever the
// signed-in person's own ratings (visibility matrix).
export const Route = createFileRoute("/_ProtectedPages/profile/ratings")({
  component: MyRatingsPage,
  validateSearch: myRatingsSearchSchema,
})

function MyRatingsPage() {
  const { t } = useTranslation()
  const { user } = useSession()
  const search = Route.useSearch()
  const tab: MyRatingsTab = search.tab ?? "organizer"

  return (
    <>
      <Seo title={t("rating.mine.title")} />
      {/* More room under the page on a phone: "Načíst další" ends the list, and
          the raised "Přidat akci" of the BottomNav would sit on it. */}
      <section className="mx-auto flex w-full max-w-column-2xl flex-col gap-6 px-page pt-6 pb-16 md:py-12">
        <div className="flex flex-col">
          <BackLink
            to={ROUTES.profile}
            label={t("rating.mine.back")}
          />
          <h1 className="typo-h1 text-foreground">{t("rating.mine.title")}</h1>
        </div>
        <MyRatingsTabs active={tab} />
        {user === null ? null : tab === "given" ? (
          <GivenTab userId={user.id} />
        ) : (
          // Keyed, so switching roles starts from that role's own loading state.
          <ReceivedTab
            key={tab}
            userId={user.id}
            direction={tab === "organizer" ? "TO_ORGANIZER" : "TO_PARTICIPANT"}
          />
        )}
      </section>
    </>
  )
}
