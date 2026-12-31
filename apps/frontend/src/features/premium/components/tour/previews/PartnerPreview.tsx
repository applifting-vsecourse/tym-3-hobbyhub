import { Check, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ActivityAvatar } from "@/components/hobbyhub/profile/ActivityAvatar"
import { OverCover } from "@/components/hobbyhub/profile/OverCover"
import { ProfileCover } from "@/components/hobbyhub/profile/ProfileCover"
import { Button } from "@/components/ui/button"

import { PreviewPanel } from "@/features/premium/components/tour/previews/PreviewPanel"

export function PartnerPreview() {
  const { t } = useTranslation()

  return (
    <PreviewPanel className="gap-0 p-0">
      <ProfileCover
        cover="beh"
        className="h-24 rounded-none md:h-28"
      />
      <div className="flex flex-col gap-3 px-4 pb-4">
        <OverCover
          avatarSize="xl"
          className="relative flex items-end gap-4"
        >
          <ActivityAvatar
            avatar="joginka"
            size="xl"
            className="bg-accent"
          />
          <p className="typo-h3">{t("premium.tour.samples.partner.name")}</p>
        </OverCover>
        <p className="typo-body">{t("premium.tour.samples.partner.bio")}</p>
        <div className="flex items-center justify-center gap-6">
          <Button
            type="button"
            variant="outline"
            className="size-12 rounded-full"
          >
            <X className="size-6" />
          </Button>
          <Button
            type="button"
            className="size-14 rounded-full"
          >
            <Check className="size-7" />
          </Button>
        </div>
      </div>
    </PreviewPanel>
  )
}
