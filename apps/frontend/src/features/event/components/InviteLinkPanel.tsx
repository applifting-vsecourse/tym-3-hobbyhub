import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Copy, Loader2, Share2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

import type { EventDetail } from "@/features/event/api/eventSchemas"
import { inviteLinkQueryOptions } from "@/features/event/api/inviteLink"
import { ShareEventAction } from "@/features/event/components/ShareEventAction"
import { useChangeInviteLink } from "@/features/event/hooks/useInviteLink"
import { eventUrl } from "@/features/event/lib/eventUrl"
import { OUTLINE_ON_SIGNAL } from "@/features/event/lib/signalSurface"

type InviteLinkPanelProps = {
  readonly event: Pick<EventDetail, "id" | "title" | "startAt" | "takenCount" | "minParticipants">
  readonly userId: string
}

type Change = "renew" | "disable"

const ON_SIGNAL_LINK =
  "text-signal-soft hover:bg-signal-soft/15 hover:text-signal-foreground max-md:h-11"

/**
 * #301, ADR-0035: the invite link of a private event, for its organizers, on
 * the dark roster surface of the detail: copy it, send it to a chat, exchange
 * it for a new one or turn it off. The last two ask first, since the link
 * already sent stops working for good.
 */
export function InviteLinkPanel({ event, userId }: InviteLinkPanelProps) {
  const { t } = useTranslation()
  const linkQuery = useQuery(inviteLinkQueryOptions(event.id, userId))
  const changeLink = useChangeInviteLink(event.id, userId)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  // While the sheet animates out, it keeps showing what it asked about.
  const [asked, setAsked] = useState<Change>("renew")
  const token = linkQuery.data?.token ?? null

  const ask = (change: Change) => {
    setAsked(change)
    setIsSheetOpen(true)
  }

  const change = async (kind: Change) => {
    try {
      await changeLink.mutateAsync(kind)
      setIsSheetOpen(false)
      toast.success(t(`events.inviteLink.${kind}.done`))
    } catch {
      toast.error(t("events.inviteLink.changeFailed"))
    }
  }

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      toast.success(t("hobbyhub.shareSheet.linkCopied"))
    } catch {
      toast.error(t("hobbyhub.shareSheet.copyFailed"))
    }
  }

  return (
    <section
      aria-labelledby="invite-link-heading"
      className="flex flex-col gap-3 border-t border-signal-soft/30 pt-4"
    >
      <h3
        id="invite-link-heading"
        className="typo-title text-signal-foreground"
      >
        {t("events.inviteLink.title")}
      </h3>
      {linkQuery.isPending ? (
        <p className="typo-small text-signal-soft">{t("events.inviteLink.loading")}</p>
      ) : linkQuery.isError ? (
        <>
          <p className="typo-small text-signal-soft">{t("events.inviteLink.loadError")}</p>
          <div className="flex">
            <Button
              type="button"
              variant="outline"
              className={OUTLINE_ON_SIGNAL}
              onClick={() => void linkQuery.refetch()}
            >
              {t("events.list.reload")}
            </Button>
          </div>
        </>
      ) : token ? (
        <>
          <p className="typo-small text-signal-soft">{t("events.inviteLink.on")}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className={OUTLINE_ON_SIGNAL}
              onClick={() => void copy(eventUrl(event.id, token))}
            >
              <Copy aria-hidden />
              {t("events.inviteLink.copy")}
            </Button>
            <ShareEventAction
              event={event}
              invite={token}
              trigger={
                <Button
                  type="button"
                  variant="outline"
                  className={OUTLINE_ON_SIGNAL}
                >
                  <Share2 aria-hidden />
                  {t("events.inviteLink.share")}
                </Button>
              }
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={ON_SIGNAL_LINK}
              onClick={() => ask("renew")}
            >
              {t("events.inviteLink.renew.action")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={ON_SIGNAL_LINK}
              onClick={() => ask("disable")}
            >
              {t("events.inviteLink.disable.action")}
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="typo-small text-signal-soft">{t("events.inviteLink.off")}</p>
          <div className="flex">
            <Button
              type="button"
              variant="outline"
              className={OUTLINE_ON_SIGNAL}
              disabled={changeLink.isPending}
              onClick={() => void change("renew")}
            >
              {changeLink.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("events.inviteLink.create")}
            </Button>
          </div>
        </>
      )}
      <ResponsiveSheet
        isOpen={isSheetOpen}
        onOpenChange={setIsSheetOpen}
        title={t(`events.inviteLink.${asked}.title`)}
        description={t(`events.inviteLink.${asked}.text`)}
        footer={
          <>
            <Button
              type="button"
              variant="destructive"
              disabled={changeLink.isPending}
              onClick={() => void change(asked)}
            >
              {changeLink.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t(`events.inviteLink.${asked}.confirm`)}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsSheetOpen(false)}
            >
              {t("events.inviteLink.keep")}
            </Button>
          </>
        }
      />
    </section>
  )
}
