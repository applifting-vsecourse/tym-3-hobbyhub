import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { errorText } from "@/lib/apiError"

import { deleteBoardMessage } from "@/features/event-message/api/boardRequests"
import { useBoardMutation } from "@/features/event-message/hooks/useBoardMutation"

export function DeleteMessageSheet({
  eventId,
  messageId,
  onClose,
}: {
  eventId: string
  messageId: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const remove = useBoardMutation(eventId, () => deleteBoardMessage(eventId, messageId))

  return (
    <ResponsiveSheet
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
      title={t("eventMessage.board.deleteTitle")}
      description={t("eventMessage.board.deleteDescription")}
      footer={
        <div className="flex w-full flex-col gap-2">
          <Button
            type="button"
            variant="destructive"
            className="w-full max-md:h-11"
            disabled={remove.isPending}
            onClick={() => remove.mutate(undefined, { onSuccess: onClose })}
          >
            {remove.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {t("eventMessage.board.deleteConfirm")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full max-md:h-11"
            onClick={onClose}
          >
            {t("eventMessage.board.cancel")}
          </Button>
        </div>
      }
    >
      {remove.error ? (
        <Alert variant="destructive">
          <AlertDescription>
            {errorText(t, remove.error, "eventMessage.board.refused")}
          </AlertDescription>
        </Alert>
      ) : null}
    </ResponsiveSheet>
  )
}
