import { useId, useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"
import { errorText } from "@/lib/apiError"

import { editBoardMessage } from "@/features/event-message/api/boardRequests"
import type { BoardMessage } from "@/features/event-message/api/boardSchemas"
import { useBoardMutation } from "@/features/event-message/hooks/useBoardMutation"
import { messageSchema } from "@/features/event-message/lib/eventMessageFormSchema"

export function EditMessageSheet({
  eventId,
  message,
  onClose,
}: {
  eventId: string
  message: BoardMessage
  onClose: () => void
}) {
  const { t } = useTranslation()
  const formId = useId()
  const schema = useMemo(() => z.object({ message: messageSchema(t) }), [t])
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { message: message.body },
  })
  const edit = useBoardMutation(eventId, (body: string) =>
    editBoardMessage(eventId, message.id, body),
  )

  return (
    <ResponsiveSheet
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
      title={t("eventMessage.board.editTitle")}
      hasCloseButton
      isFooterScrolling
      footer={
        <Button
          type="submit"
          form={formId}
          className="w-full"
          disabled={edit.isPending}
        >
          {edit.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          {t("eventMessage.board.save")}
        </Button>
      }
    >
      <AppForm
        id={formId}
        form={form}
        onSubmit={async (values) => {
          await edit.mutateAsync(values.message)
          onClose()
        }}
        className="flex flex-col gap-4 pb-1"
      >
        {edit.error ? (
          <Alert variant="destructive">
            <AlertDescription>
              {errorText(t, edit.error, "eventMessage.board.refused")}
            </AlertDescription>
          </Alert>
        ) : null}
        <FormField
          control={form.control}
          name="message"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("eventMessage.messageLabel")}</FormLabel>
              <FormControl>
                <Textarea
                  rows={5}
                  disabled={edit.isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </AppForm>
    </ResponsiveSheet>
  )
}
