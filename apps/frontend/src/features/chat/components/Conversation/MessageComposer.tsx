import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { SendHorizontal } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"
import { FINE_POINTER_QUERY, useMediaQuery } from "@/hooks/useMediaQuery"
import { errorText } from "@/lib/apiError"

import { DIRECT_MESSAGE_MAX_LENGTH } from "@/features/chat/api/chatSchemas"
import { useSendDirectMessage } from "@/features/chat/hooks/useSendDirectMessage"
import { chatDrafts } from "@/features/chat/lib/chatPanel"

// Characters as the server and the database count them: code points, after
// the same `trim()` the server does.
const charCount = (value: string) => [...value].length

// Built per render so validation messages follow the current language. An
// empty message is no mistake worth a sentence: it just does not go.
const createSchema = (t: TFunction) =>
  z.object({
    body: z
      .string()
      .trim()
      .refine((body) => charCount(body) > 0)
      .refine((body) => charCount(body) <= DIRECT_MESSAGE_MAX_LENGTH, {
        message: t("chat.composer.tooLong", { count: DIRECT_MESSAGE_MAX_LENGTH }),
      }),
  })

type FormValues = z.infer<ReturnType<typeof createSchema>>

/**
 * Where a message is written. The text is kept per friend until it is sent,
 * so it survives another page; a refused or failed message stays in the
 * field to be sent again. With a keyboard Enter sends and Ctrl+Enter (or
 * Shift+Enter) breaks the line, whatever the width of the window; a phone's
 * Enter breaks the line and the button sends.
 */
export function MessageComposer({ friendId }: { friendId: string }) {
  const { t } = useTranslation()
  const hasKeyboard = useMediaQuery(FINE_POINTER_QUERY)
  const send = useSendDirectMessage(friendId)
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { body: chatDrafts.get(friendId) },
  })

  return (
    <AppForm
      form={form}
      // The draft is kept anyway; leaving the page loses nothing.
      isGuarded={false}
      onSubmit={async (values) => {
        await send.mutateAsync(values.body)
        chatDrafts.set(friendId, "")
        form.reset({ body: "" })
      }}
      className="flex flex-col gap-2 border-t border-border p-3"
    >
      {send.isError ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {errorText(t, send.error, "chat.refused")}
        </p>
      ) : null}
      <FormField
        control={form.control}
        name="body"
        render={({ field }) => (
          <FormItem className="gap-1">
            <FormLabel className="sr-only">{t("chat.composer.label")}</FormLabel>
            <div className="flex items-end gap-2">
              <FormControl>
                <Textarea
                  rows={1}
                  placeholder={t("chat.composer.placeholder")}
                  className="max-h-40 min-h-11 resize-none py-2"
                  {...field}
                  onChange={(event) => {
                    field.onChange(event)
                    chatDrafts.set(friendId, event.target.value)
                  }}
                  onKeyDown={(event) => {
                    if (!hasKeyboard || event.key !== "Enter" || event.shiftKey) return
                    // A letter still being composed (an IME) is not a send.
                    if (event.nativeEvent.isComposing) return
                    event.preventDefault()
                    if (event.ctrlKey || event.metaKey) {
                      // A textarea ignores Ctrl+Enter, so the break is typed here.
                      const textarea = event.currentTarget
                      textarea.setRangeText(
                        "\n",
                        textarea.selectionStart,
                        textarea.selectionEnd,
                        "end",
                      )
                      field.onChange(textarea.value)
                      chatDrafts.set(friendId, textarea.value)
                      return
                    }
                    event.currentTarget.form?.requestSubmit()
                  }}
                />
              </FormControl>
              <Button
                type="submit"
                size="icon"
                aria-label={t("chat.composer.send")}
                disabled={send.isPending}
              >
                <SendHorizontal aria-hidden />
              </Button>
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
    </AppForm>
  )
}
