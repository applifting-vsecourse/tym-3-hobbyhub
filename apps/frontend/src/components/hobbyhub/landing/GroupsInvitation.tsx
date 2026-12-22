import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import PlusIcon from "@/assets/ui-icons/plus.svg?react"
import { LandingSection } from "@/components/hobbyhub/landing/LandingSection"
import { ActivityAvatar, type AvatarKind } from "@/components/hobbyhub/profile/ActivityAvatar"
import { Button } from "@/components/ui/button"

const CREW: AvatarKind[] = ["florbalista", "volejbalistka", "basketbalista", "bezec"]

/** The landing page's invitation to groups: a crew with one place left, on a dashed violet tint. */
export function GroupsInvitation() {
  const { t } = useTranslation()
  return (
    <LandingSection
      headingId="groups-heading"
      title={t("landing.groups.title")}
    >
      <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-6 rounded-frame border border-dashed border-primary bg-primary/10 px-6 py-7 md:p-12">
        <div
          aria-hidden
          className="flex max-w-full flex-wrap items-center justify-center gap-2.5"
        >
          {CREW.map((kind) => (
            <ActivityAvatar
              key={kind}
              avatar={kind}
              className="size-11"
            />
          ))}
          <span className="flex size-11 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground text-muted-foreground">
            <PlusIcon className="size-4" />
          </span>
        </div>
        <div className="flex min-w-0 flex-[0_1_40rem] flex-col items-start gap-3">
          <h3 className="typo-h3 font-semibold text-highlight">{t("landing.groups.seatTitle")}</h3>
          <p className="typo-text text-foreground/87">{t("landing.groups.text")}</p>
          <Button
            asChild
            size="xl"
            className="mt-2"
          >
            <Link to={ROUTES.groups}>{t("landing.groups.browse")}</Link>
          </Button>
        </div>
      </div>
    </LandingSection>
  )
}
