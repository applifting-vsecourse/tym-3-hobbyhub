import { useId, useMemo, useState, type ReactNode } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import type { TFunction } from "i18next"
import { Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import {
  GROUP_INVITATION_EMAIL_MAX,
  INVITE_VIOLATIONS,
  inviteToGroup,
  refusalOf,
  type Invitee,
} from "@/features/group/api/groupInvitation"

/** A person found in the search; the page brings the search from its own feature. */
type FoundPerson = { id: string; name: string }

/** What the admin reads when the server refused, or the sending failed. */
export function inviteErrorMessage(t: TFunction, error: unknown): string {
  const violation = refusalOf(error)?.find((code) =>
    (INVITE_VIOLATIONS as readonly string[]).includes(code),
  )
  return violation
    ? t(`groups.invitation.invite.refused.${violation}`)
    : t("groups.invitation.invite.failed")
}

// Built per render so validation messages follow the current language.
const createSchema = (t: TFunction) =>
  z.object({
    email: z
      .string()
      .trim()
      .min(1, t("groups.invitation.invite.emailRequired"))
      .max(GROUP_INVITATION_EMAIL_MAX, t("groups.invitation.invite.emailInvalid"))
      .pipe(z.email(t("groups.invitation.invite.emailInvalid"))),
  })

type EmailValues = z.infer<ReturnType<typeof createSchema>>

type InviteToGroupSheetProps = {
  groupId: string
  isOpen: boolean
  onOpenChange: (isOpenNow: boolean) => void
  /** The people search, with this sheet's "Pozvat" beside each person found. */
  peopleSearch: (props: {
    label: string
    renderAction: (person: FoundPerson) => ReactNode
  }) => ReactNode
}

/**
 * Pozvat do skupiny (#296): an admin finds a person by nickname, or types the
 * address of someone without an account. Either way the invited person gets
 * an e-mail with a link valid for 7 days.
 */
export function InviteToGroupSheet({
  groupId,
  isOpen,
  onOpenChange,
  peopleSearch,
}: InviteToGroupSheetProps) {
  const { t } = useTranslation()
  const formId = useId()
  // Who was invited while the sheet is open, so their card says so.
  const [invitedIds, setInvitedIds] = useState<string[]>([])

  const invite = useMutation({
    mutationFn: (invitee: Invitee) => inviteToGroup(groupId, invitee),
  })

  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<EmailValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  })

  const close = (isOpenNow: boolean) => {
    onOpenChange(isOpenNow)
    if (!isOpenNow) {
      setInvitedIds([])
      form.reset()
      invite.reset()
    }
  }

  const inviteByEmail = async ({ email }: EmailValues) => {
    await invite.mutateAsync({ email })
    form.reset()
    toast.success(t("groups.invitation.invite.sentToEmail", { email }))
  }

  const pendingUserId =
    invite.isPending && invite.variables && "userId" in invite.variables
      ? invite.variables.userId
      : null

  const inviteByEmailError =
    invite.isError && invite.variables && "email" in invite.variables
      ? inviteErrorMessage(t, invite.error)
      : null

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={close}
      title={t("groups.invitation.invite.title")}
      description={t("groups.invitation.invite.description")}
      hasCloseButton
      isFooterScrolling
      footer={
        <Button
          type="submit"
          form={formId}
          className="w-full"
          disabled={invite.isPending}
        >
          {invite.isPending && invite.variables && "email" in invite.variables ? (
            <Loader2
              aria-hidden
              className="animate-spin"
            />
          ) : null}
          {t("groups.invitation.invite.sendEmail")}
        </Button>
      }
    >
      <div className="flex flex-col gap-6 pb-1">
        <section
          aria-labelledby={`${formId}-search`}
          className="flex flex-col gap-3"
        >
          <h3
            id={`${formId}-search`}
            className="typo-label-lg text-muted-foreground"
          >
            {t("groups.invitation.invite.searchTitle")}
          </h3>
          {peopleSearch({
            label: t("groups.invitation.invite.searchLabel"),
            renderAction: (person) =>
              invitedIds.includes(person.id) ? (
                <StatusBadge status="approved">{t("groups.invitation.invite.invited")}</StatusBadge>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="relative max-md:h-11"
                  aria-label={t("groups.invitation.invite.inviteLabel", { name: person.name })}
                  disabled={invite.isPending}
                  onClick={() =>
                    invite.mutate(
                      { userId: person.id },
                      {
                        onSuccess: () => {
                          setInvitedIds((ids) => [...ids, person.id])
                          toast.success(
                            t("groups.invitation.invite.sentTo", { name: person.name }),
                          )
                        },
                        onError: (error) => toast.error(inviteErrorMessage(t, error)),
                      },
                    )
                  }
                >
                  {pendingUserId === person.id ? (
                    <Loader2
                      aria-hidden
                      className="animate-spin"
                    />
                  ) : null}
                  {t("groups.invitation.invite.invite")}
                </Button>
              ),
          })}
        </section>

        <section
          aria-labelledby={`${formId}-email`}
          className="flex flex-col gap-3 border-t border-border pt-6"
        >
          <h3
            id={`${formId}-email`}
            className="typo-label-lg text-muted-foreground"
          >
            {t("groups.invitation.invite.emailTitle")}
          </h3>
          <AppForm
            id={formId}
            form={form}
            onSubmit={inviteByEmail}
            // An address typed halfway costs nothing to type again.
            isGuarded={false}
            className="flex flex-col gap-3"
          >
            {inviteByEmailError ? (
              <Alert variant="destructive">
                <AlertDescription>{inviteByEmailError}</AlertDescription>
              </Alert>
            ) : null}
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("groups.invitation.invite.emailLabel")}</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      autoComplete="off"
                      placeholder={t("groups.invitation.invite.emailPlaceholder")}
                      disabled={invite.isPending}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <p className="typo-small text-muted-foreground">
              {t("groups.invitation.invite.emailNote")}
            </p>
          </AppForm>
        </section>
      </div>
    </ResponsiveSheet>
  )
}
