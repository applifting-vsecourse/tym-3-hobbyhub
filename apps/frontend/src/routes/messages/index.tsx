import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { AppShell } from "@/app/AppShell"
import { Seo } from "@/components/Seo"

import { requireSession } from "@/features/auth/lib/requireSession"
import { ConversationList } from "@/features/chat/components/ConversationList"

// ADR-0049: the overview of messages, the way in on a phone (the header's
// icon). Outside _ProtectedPages only so it sits beside the conversation's
// page, which needs a shell of its own; signed-in only all the same.
export const Route = createFileRoute("/messages/")({
  loader: requireSession,
  component: MessagesPage,
})

function MessagesPage() {
  const { t } = useTranslation()
  return (
    <>
      <Seo title={t("chat.title")} />
      <AppShell className="mx-auto flex w-full max-w-column-2xl flex-col gap-4 px-page py-6 md:py-12">
        <h1 className="typo-h1 text-foreground">{t("chat.title")}</h1>
        <ConversationList />
      </AppShell>
    </>
  )
}
