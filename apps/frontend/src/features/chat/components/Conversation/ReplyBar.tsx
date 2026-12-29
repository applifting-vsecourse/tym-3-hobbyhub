import { X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { messageSummary } from "@/features/chat/lib/messageParts"

type ReplyBarProps = {
  /** Whose message is being answered. */
  author: string
  body: string
  onCancel: () => void
}

/** Above the field: which message the one being written answers, and the way out of it. */
export function ReplyBar({ author, body, onCancel }: ReplyBarProps) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-2 border-l-2 border-primary pl-3">
      <div className="min-w-0 flex-1">
        <p className="typo-caption text-foreground">
          {t("chat.composer.replyTo", { name: author })}
        </p>
        <p className="truncate typo-small text-muted-foreground">{messageSummary(t, body)}</p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="max-md:size-11"
        aria-label={t("chat.composer.cancelReply")}
        onClick={onCancel}
      >
        <X aria-hidden />
      </Button>
    </div>
  )
}
