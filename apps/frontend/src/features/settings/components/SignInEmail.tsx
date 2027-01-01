import { useId } from "react"
import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

type SignInEmailProps = {
  email: string
  isVerified: boolean
}

/** The address the person signs in with. Only shown: the app cannot change it. */
export function SignInEmail({ email, isVerified }: SignInEmailProps) {
  const { t } = useTranslation()
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h2
          id={headingId}
          className="typo-h3 text-foreground"
        >
          {t("settings.email.title")}
        </h2>
        <p className="typo-small text-muted-foreground">{t("settings.email.description")}</p>
      </div>
      <p className="flex flex-wrap items-center gap-3 typo-body text-foreground">
        <span className="break-all">{email}</span>
        <StatusBadge status={isVerified ? "approved" : "pending"}>
          {t(isVerified ? "settings.email.verified" : "settings.email.unverified")}
        </StatusBadge>
      </p>
    </section>
  )
}
