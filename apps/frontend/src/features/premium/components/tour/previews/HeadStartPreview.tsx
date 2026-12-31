import { useTranslation } from "react-i18next"

import { HeadStartAxis } from "@/components/hobbyhub/premium/page/HeadStartAxis"

// Only the time of day shows; the 15 minutes between them are the head start.
const MEMBER_HEARS_AT = new Date(2026, 0, 1, 18, 30)
const OTHERS_HEAR_AT = new Date(2026, 0, 1, 18, 45)

export function HeadStartPreview() {
  const { t, i18n } = useTranslation()
  const time = (date: Date) =>
    new Intl.DateTimeFormat(i18n.language, { hour: "numeric", minute: "2-digit" }).format(date)

  return (
    <HeadStartAxis
      start={{ time: time(MEMBER_HEARS_AT), text: t("premium.tour.samples.headStart.member") }}
      end={{ time: time(OTHERS_HEAR_AT), text: t("premium.tour.samples.headStart.others") }}
      lead={t("premium.tour.samples.headStart.lead")}
    />
  )
}
