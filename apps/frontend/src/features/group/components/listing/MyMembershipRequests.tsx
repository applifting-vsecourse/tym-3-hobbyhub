import { useState } from "react"
import { Link } from "@tanstack/react-router"
import { Loader2 } from "lucide-react"
import { Trans, useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Loader } from "@/components/hobbyhub/Loader"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

import type { MyMembershipRequest } from "@/features/group/api/membershipRequestSchemas"
import { linkClassName } from "@/features/group/components/listing/MyMembershipRequests/linkClassName"
import { RequestSection } from "@/features/group/components/listing/MyMembershipRequests/RequestSection"
import { useSectionQuery } from "@/features/group/components/listing/MyMembershipRequests/useSectionQuery"
import { useWithdrawMembershipRequest } from "@/features/group/hooks/useMembershipRequestMutations"

/**
 * "Žádosti" tab: the viewer's requests to join groups in two
 * sections, "Čekající" and "Historie", each newest first. Approved requests
 * are in neither: "Moje skupiny" shows them as memberships.
 */
export function MyMembershipRequests({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const pending = useSectionQuery(userId, "pending")
  const history = useSectionQuery(userId, "history")
  const withdraw = useWithdrawMembershipRequest()
  const [withdrawing, setWithdrawing] = useState<MyMembershipRequest | null>(null)

  const confirmWithdraw = async (groupId: string) => {
    try {
      await withdraw.mutateAsync(groupId)
      setWithdrawing(null)
      toast.success(t("groups.membershipRequest.withdraw.done"))
    } catch {
      toast.error(t("groups.membershipRequest.withdraw.failed"))
    }
  }

  // One loader for the tab, not one per section.
  if (pending.isPending || history.isPending) {
    return (
      <div className="flex justify-center py-8">
        <Loader
          variant="player"
          label={t("groups.myRequests.loading")}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <RequestSection
        section="pending"
        query={pending}
        empty={
          <Trans
            i18nKey="groups.myRequests.pendingEmpty"
            components={{
              discover: (
                <Link
                  to="/groups"
                  search={{}}
                  className={linkClassName}
                />
              ),
            }}
          />
        }
        onWithdraw={(request) => {
          withdraw.reset()
          setWithdrawing(request)
        }}
      />
      <RequestSection
        section="history"
        query={history}
        empty={t("groups.myRequests.historyEmpty")}
      />
      <ResponsiveSheet
        isOpen={withdrawing !== null}
        onOpenChange={(isOpening) => {
          if (!isOpening) setWithdrawing(null)
        }}
        title={t("groups.membershipRequest.withdraw.title")}
        hasCloseButton
        footer={
          <>
            <Button
              disabled={withdraw.isPending}
              onClick={() => {
                if (withdrawing) void confirmWithdraw(withdrawing.group.id)
              }}
            >
              {withdraw.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("groups.membershipRequest.withdraw.confirm")}
            </Button>
            <Button
              variant="outline"
              onClick={() => setWithdrawing(null)}
            >
              {t("groups.membershipRequest.withdraw.keep")}
            </Button>
          </>
        }
      >
        <p className="mb-1 rounded-lg bg-muted p-4 typo-body text-foreground">
          {t("groups.membershipRequest.withdraw.text")}
        </p>
      </ResponsiveSheet>
    </div>
  )
}
