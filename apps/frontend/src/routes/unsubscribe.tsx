import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppShell } from "@/app/AppShell"
import { Seo } from "@/components/Seo"

import { emailTopicSchema } from "@/features/notification/api/emailSettings"
import { UnsubscribePanel } from "@/features/notification/components/UnsubscribePanel"

// A cut or retyped address is a link that does not work, not a crash.
const unsubscribeSearchSchema = z.object({
  topic: emailTopicSchema.optional().catch(undefined),
  token: z.string().min(1).optional().catch(undefined),
})

export const Route = createFileRoute("/unsubscribe")({
  component: UnsubscribePage,
  validateSearch: unsubscribeSearchSchema,
})

// Public: whoever has to look for a password marks the e-mail as spam instead.
function UnsubscribePage() {
  const { t } = useTranslation()
  const { topic, token } = Route.useSearch()

  return (
    <>
      <Seo title={t("notifications.unsubscribe.confirm")} />
      <AppShell className="mx-auto flex w-full max-w-column-md flex-col items-center gap-6 px-page py-12 text-center md:py-16">
        <UnsubscribePanel
          topic={topic}
          token={token}
        />
      </AppShell>
    </>
  )
}
