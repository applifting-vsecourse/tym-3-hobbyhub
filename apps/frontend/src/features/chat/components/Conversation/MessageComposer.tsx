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
import { ReplyBar } from "@/features/chat/components/Conversation/ReplyBar"
import { useSendDirectMessage } from "@/features/chat/hooks/useSendDirectMessage"
import { chatDrafts } from "@/features/chat/lib/chatPanel"
import { chatReplies, useReplyTarget } from "@/features/chat/lib/chatReplies"

// Characters as the server and the database count them: code points, after
// the same `trim()` the server does.
const charCount = (value: string) => [...value].length

// Built per render so validation messages follow the current language. An
// empty message is no mistake worth a sentence, so it is not in here: the
// button is disabled and Enter does nothing.
const createSchema = (t: TFunction) =>
  z.object({
    body: z
      .string()
      .trim()
      .refine((body) => charCount(body) <= DIRECT_MESSAGE_MAX_LENGTH, {
        message: t("chat.composer.tooLong", { count: DIRECT_MESSAGE_MAX_LENGTH }),
      }),
  })

const isBlank = (body: string) => body.trim() === ""

type FormValues = z.infer<ReturnType<typeof createSchema>>

/**
 * Where a message is written. The text is kept per friend until it is sent,
 * so it survives another page; a refused or failed message stays in the
 * field to be sent again. The field empties as a message goes, so what is
 * typed while it is on its way is the next one. The message being answered
 * shows above it.
 * With a keyboard Enter sends and Ctrl+Enter (or
 * Shift+Enter) breaks the line, whatever the width of the window; a phone's
 * Enter breaks the line and the button sends.
 */
export function MessageComposer({
  friendId,
  friendName,
}: {
  friendId: string
  friendName: string
}) {
  const { t } = useTranslation()
  const hasKeyboard = useMediaQuery(FINE_POINTER_QUERY)
  const send = useSendDirectMessage(friendId)
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { body: chatDrafts.get(friendId) },
  })

  // Choosing a message to answer moves the focus here (`chatReplies.start`).
  // Not when the conversation opens with an answer begun before: that would
  // bring up a phone's keyboard uninvited.
  const replyTo = useReplyTarget(friendId)
  const replyToId = replyTo?.id
  const { setFocus } = form

  return (
    <AppForm
      form={form}
      // The draft is kept anyway; leaving the page loses nothing.
      isGuarded={false}
      onSubmit={async (values) => {
        const sentText = form.getValues("body")
        form.setValue("body", "")
        chatDrafts.set(friendId, "")
        try {
          await send.mutateAsync({ body: values.body, replyToId })
        } catch (error) {
          // Back to be sent again, before whatever was typed since.
          const typedSince = form.getValues("body")
          const restored = typedSince === "" ? sentText : `${sentText}\n${typedSince}`
          form.setValue("body", restored)
          chatDrafts.set(friendId, restored)
          throw error
        }
        // Another message chosen to answer meanwhile stays chosen.
        if (replyToId) chatReplies.finish(friendId, replyToId)
        // The button is disabled again and would drop the focus.
        setFocus("body")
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
      {replyTo ? (
        <ReplyBar
          author={replyTo.senderId === friendId ? friendName : t("chat.message.you")}
          body={replyTo.body}
          onCancel={() => {
            chatReplies.cancel(friendId)
            // A refusal of the answer says nothing about a plain message.
            send.reset()
            setFocus("body")
          }}
        />
      ) : null}
      <FormField
        control={form.control}
        name="body"
        render={({ field }) => (
          <FormItem className="gap-1">
            <FormLabel className="sr-only">{t("chat.composer.label")}</FormLabel>
            {/* `min-w-0` here and on the field: it is sized by its content, and a
                long word would push it past the edge of the chat. It only grows
                in height, then scrolls. */}
            <div className="flex min-w-0 items-end gap-2">
              <FormControl>
                <Textarea
                  rows={1}
                  placeholder={t("chat.composer.placeholder")}
                  className="max-h-40 min-h-11 min-w-0 flex-1 resize-none py-2 wrap-anywhere"
                  {...field}
                  ref={(element) => {
                    field.ref(element)
                    chatReplies.setField(friendId, element)
                  }}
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
                    if (isBlank(field.value) || send.isPending) return
                    event.currentTarget.form?.requestSubmit()
                  }}
                />
              </FormControl>
              <Button
                type="submit"
                size="icon"
                aria-label={t("chat.composer.send")}
                disabled={send.isPending || isBlank(field.value)}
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
