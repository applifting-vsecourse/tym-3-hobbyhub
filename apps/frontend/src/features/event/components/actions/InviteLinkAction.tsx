import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { CalendarClock, Copy, EyeOff, Loader2, Share2, UserCheck } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { PremiumFacts } from "@/components/hobbyhub/premium/PremiumFacts"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { inviteLinkQueryOptions } from "@/features/event/api/inviteLink"
import {
  EventShareSheet,
  type SharedEvent,
} from "@/features/event/components/actions/ShareEventAction"
import { useChangeInviteLink } from "@/features/event/hooks/useInviteLink"
import { eventUrl } from "@/features/event/lib/eventUrl"

type InviteLinkActionProps = {
  readonly event: SharedEvent
  readonly userId: string
  /** What the button sits on: the page, or the dark roster surface. */
  readonly surface?: "light" | "dark"
}

type Change = "renew" | "disable"
/** One sheet at a time: the link itself, a question about it, or sending it. */
type View = "link" | "share" | Change

/**
 * #301, ADR-0035: "Zvací odkaz" of a private event, for its organizers, and
 * the premium sheet behind it: copy the link, send it to a chat, exchange it
 * for a new one or turn it off. The last two ask first, since the link already
 * sent stops working for good, and then return to the link.
 */
export function InviteLinkAction({ event, userId, surface }: InviteLinkActionProps) {
  const { t } = useTranslation()
  const [view, setView] = useState<View | null>(null)
  // While a question animates out, it keeps showing what it asked about.
  const [asked, setAsked] = useState<Change>("renew")
  const linkQuery = useQuery({
    ...inviteLinkQueryOptions(event.id, userId),
    enabled: view !== null,
  })
  const changeLink = useChangeInviteLink(event.id, userId)
  const token = linkQuery.data?.token ?? null

  const closeOr = (next: View | null) => (isOpening: boolean) => {
    if (!isOpening) setView(next)
  }

  const ask = (change: Change) => {
    setAsked(change)
    setView(change)
  }

  const change = async (kind: Change) => {
    try {
      await changeLink.mutateAsync(kind)
      setView("link")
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

  const spinner = changeLink.isPending ? <Loader2 className="size-4 animate-spin" /> : null

  return (
    <>
      <PremiumButton
        type="button"
        surface={surface}
        className="w-full"
        onClick={() => setView("link")}
      >
        {t("events.inviteLink.title")}
      </PremiumButton>
      <ResponsiveSheet
        isOpen={view === "link"}
        onOpenChange={closeOr(null)}
        title={t("events.inviteLink.title")}
        premium={
          linkQuery.data
            ? {
                figure: t(token ? "events.inviteLink.on.figure" : "events.inviteLink.off.figure"),
                text: t(token ? "events.inviteLink.on.text" : "events.inviteLink.off.text"),
              }
            : {}
        }
        footer={
          !linkQuery.data ? undefined : token ? (
            <Button
              type="button"
              className="w-full"
              onClick={() => void copy(eventUrl(event.id, token))}
            >
              <Copy aria-hidden />
              {t("events.inviteLink.copy")}
            </Button>
          ) : (
            <Button
              type="button"
              className="w-full"
              disabled={changeLink.isPending}
              onClick={() => void change("renew")}
            >
              {spinner}
              {t("events.inviteLink.create")}
            </Button>
          )
        }
      >
        {linkQuery.data ? (
          <div className="flex flex-col gap-4">
            <PremiumFacts
              facts={[
                { icon: EyeOff, text: t("events.inviteLink.facts.who") },
                { icon: UserCheck, text: t("events.inviteLink.facts.seats") },
                ...(token
                  ? [{ icon: CalendarClock, text: t("events.inviteLink.facts.until") }]
                  : []),
              ]}
            />
            {token ? (
              <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setView("share")}
                >
                  <Share2 aria-hidden />
                  {t("events.inviteLink.share")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="flex-1"
                  onClick={() => ask("renew")}
                >
                  {t("events.inviteLink.renew.action")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="flex-1"
                  onClick={() => ask("disable")}
                >
                  {t("events.inviteLink.disable.action")}
                </Button>
              </div>
            ) : null}
          </div>
        ) : linkQuery.isError ? (
          <Alert variant="destructive">
            <AlertDescription className="flex items-center justify-between gap-3">
              {t("events.inviteLink.loadError")}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="max-md:h-11"
                onClick={() => void linkQuery.refetch()}
              >
                {t("events.list.reload")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <div className="flex justify-center py-4">
            <Loader
              variant="seats"
              label={t("events.inviteLink.loading")}
            />
          </div>
        )}
      </ResponsiveSheet>
      <ResponsiveSheet
        isOpen={view === "renew" || view === "disable"}
        onOpenChange={closeOr("link")}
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
              {spinner}
              {t(`events.inviteLink.${asked}.confirm`)}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setView("link")}
            >
              {t("events.inviteLink.keep")}
            </Button>
          </>
        }
      />
      {token ? (
        <EventShareSheet
          event={event}
          invite={token}
          isOpen={view === "share"}
          onOpenChange={closeOr("link")}
        />
      ) : null}
    </>
  )
}
