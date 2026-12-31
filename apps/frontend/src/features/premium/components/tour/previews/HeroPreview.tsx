import { useState } from "react"
import { useTranslation } from "react-i18next"

import florbalPhoto from "@/assets/event-photos/florbal.jpg"
import { HeadStartBand } from "@/components/hobbyhub/premium/HeadStartBand"
import { Button } from "@/components/ui/button"

import { limitEventTime } from "@/features/premium/lib/limitEvent"
import { sampleStart } from "@/features/premium/lib/sampleEvents"

/** The detail of an event at the moment premium pays off: a seat freed up. */
export function HeroPreview() {
  const { t, i18n } = useTranslation()
  const [now] = useState(() => new Date())

  return (
    <div className="flex flex-col gap-4">
      <img
        src={florbalPhoto}
        alt=""
        className="h-32 w-full rounded-md object-cover lg:h-40"
      />
      <div className="flex flex-col gap-1">
        <p className="typo-h2">{t("premium.tour.samples.events.floorball")}</p>
        <p className="typo-body text-muted-foreground">
          {limitEventTime(t, sampleStart("floorball", now), i18n.language)}
          {" · "}
          {t("premium.tour.samples.places.hall")}
        </p>
      </div>
      <HeadStartBand
        title={t("interest.headStart.title")}
        figure={t("interest.headStart.minutes", { count: 12 })}
        text={t("interest.headStart.text")}
        action={<Button type="button">{t("events.detail.requestToJoin")}</Button>}
      />
    </div>
  )
}
