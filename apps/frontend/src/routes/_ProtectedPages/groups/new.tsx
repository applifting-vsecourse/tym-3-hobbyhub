import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { Seo } from "@/components/Seo"
import { EmailNotVerifiedError } from "@/lib/emailNotVerified"

import { activityName } from "@/features/activity/activityName"
import { activitiesQueryOptions } from "@/features/activity/api/activitiesQueryOptions"
import { VerifyEmailSheet } from "@/features/auth/components/VerifyEmailSheet"
import { GroupLimitError } from "@/features/group/api/createGroup"
import type { CreateGroupInput } from "@/features/group/api/groupSchemas"
import { GroupForm } from "@/features/group/components/manage/GroupForm"
import { useCreateGroup } from "@/features/group/hooks/useCreateGroup"
import { GroupLimitNotice } from "@/features/premium/components/limits/GroupLimitNotice"
import { usePremiumDraftReturn } from "@/features/premium/hooks/usePremiumDraftReturn"

import { useGroupLimit } from "./-new/useGroupLimit"

export const Route = createFileRoute("/_ProtectedPages/groups/new")({
  component: NewGroupPage,
})

function NewGroupPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const activitiesQuery = useQuery(activitiesQueryOptions())
  const createGroup = useCreateGroup()
  const [isVerifySheetOpen, setIsVerifySheetOpen] = useState(false)
  const limitingGroups = useGroupLimit(createGroup.error)
  // Back from paying for premium with the group as it was typed.
  const premiumReturn = usePremiumDraftReturn(
    { groups: t("premium.limits.groups.returned") },
    t("premium.limits.groups.kept"),
  )
  const activityOptions = useMemo(
    () =>
      (activitiesQuery.data ?? []).map((activity) => ({
        id: activity.id,
        label: activityName(t, activity),
        icon: activity.icon,
        category: activity.category,
      })),
    [activitiesQuery.data, t],
  )

  // A failed save throws on purpose: the form then keeps guarding the typed
  // values, and the message comes from the mutation state below.
  const handleSubmit = async (values: CreateGroupInput) => {
    let group
    try {
      group = await createGroup.mutateAsync(values)
    } catch (error) {
      // Not an error of the form but a missing step, which the sheet explains.
      if (error instanceof EmailNotVerifiedError) setIsVerifySheetOpen(true)
      // What keeps the group from being founded is said over the form.
      if (error instanceof GroupLimitError) window.scrollTo({ top: 0 })
      throw error
    }
    toast.success(t("groups.form.created"))
    await navigate({ to: "/groups/$groupId", params: { groupId: group.id } })
  }

  return (
    <>
      <Seo title={t("groups.form.title")} />
      <section className="mx-auto w-full max-w-column-2xl px-page py-6 md:py-12">
        <BackLink
          to={ROUTES.groups}
          label={t("groups.back")}
        />
        <h1 className="typo-h1 text-foreground">{t("groups.form.title")}</h1>
        <VerifyEmailSheet
          isOpen={isVerifySheetOpen}
          onOpenChange={setIsVerifySheetOpen}
        />
        <div className="mt-6 md:mt-8">
          <GroupForm
            activities={activityOptions}
            isActivitiesLoading={activitiesQuery.isPending}
            isActivitiesError={activitiesQuery.isError}
            onRetryActivities={() => void activitiesQuery.refetch()}
            isSubmitting={createGroup.isPending}
            errorMessage={
              createGroup.isError && !(createGroup.error instanceof EmailNotVerifiedError)
                ? t(
                    createGroup.error instanceof GroupLimitError
                      ? "groups.form.limitReached"
                      : "groups.form.createFailed",
                  )
                : null
            }
            restoredDraft={premiumReturn?.draft}
            premiumNotice={
              limitingGroups
                ? (draft) => (
                    <GroupLimitNotice
                      {...draft}
                      groups={limitingGroups}
                    />
                  )
                : undefined
            }
            onSubmit={handleSubmit}
          />
        </div>
      </section>
    </>
  )
}
