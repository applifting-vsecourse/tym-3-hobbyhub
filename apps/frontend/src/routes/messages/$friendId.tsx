import { createFileRoute, Link } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"
import { useTranslation } from "react-i18next"

import { AppShell } from "@/app/AppShell"
import { ChatLinkPreview } from "@/app/ChatLinkPreview"
import { ROUTES } from "@/app/routes"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"

import { requireSession } from "@/features/auth/lib/requireSession"
import { Conversation } from "@/features/chat/components/Conversation"

// ADR-0049: one conversation on a phone. The shell is exactly one screen
// tall, so the messages scroll on their own and the field to write in stays
// at the bottom, above the navigation. Signed-in only.
export const Route = createFileRoute("/messages/$friendId")({
  loader: requireSession,
  component: ConversationPage,
})

function ConversationPage() {
  const { t } = useTranslation()
  const { friendId } = Route.useParams()

  return (
    <>
      <Seo title={t("chat.title")} />
      <AppShell
        shellClassName="h-dvh"
        className="mx-auto flex min-h-0 w-full max-w-2xl flex-col"
      >
        <h1 className="sr-only">{t("chat.title")}</h1>
        <Conversation
          key={friendId}
          friendId={friendId}
          renderLinkPreview={(link, fallback) => (
            <ChatLinkPreview
              link={link}
              fallback={fallback}
            />
          )}
          back={
            <Button
              asChild
              variant="ghost"
              size="icon"
            >
              <Link
                to={ROUTES.messages}
                aria-label={t("chat.backToOverview")}
              >
                <ArrowLeft aria-hidden />
              </Link>
            </Button>
          }
        />
      </AppShell>
    </>
  )
}
