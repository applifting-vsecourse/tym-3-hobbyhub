import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useScrollToHash } from "@/hooks/useScrollToHash"

import { PartnerSettingsLink } from "@/features/partner/components/PartnerSettingsLink"
import { profileQueryOptions } from "@/features/profile/api/profileQueryOptions"
import { PrivacyForm } from "@/features/profile/components/PrivacyForm"
import { SettingsGroup } from "@/features/settings/components/SettingsGroup"
import { BlockedUsersSection } from "@/features/user-block/components/BlockedUsersSection"

export const Route = createFileRoute("/_ProtectedPages/profile/settings/privacy")({
  component: PrivacyPage,
})

// What only I see, what friends see, and whom I blocked. The blocked people
// are no part of the form: unblocking works at once.
function PrivacyPage() {
  const { t } = useTranslation()
  const profile = useQuery(profileQueryOptions())
  useScrollToHash(!profile.isPending)

  return (
    <SettingsGroup group="privacy">
      {profile.isPending ? (
        <Loader
          variant="player"
          label={t("settings.loading")}
        />
      ) : profile.data ? (
        <PrivacyForm profile={profile.data} />
      ) : (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("settings.loadError")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void profile.refetch()}
            >
              <RefreshCw className="size-4" />
              {t("onboarding.reload")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {/* One loader at a time: the lists wait for the form above them. */}
      {profile.isPending ? null : (
        <>
          <BlockedUsersSection />
          <PartnerSettingsLink />
        </>
      )}
    </SettingsGroup>
  )
}
