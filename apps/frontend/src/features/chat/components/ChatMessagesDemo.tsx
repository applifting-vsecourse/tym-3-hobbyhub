import { useState } from "react"

import { LinkPreviewCard } from "@/components/hobbyhub/cards/LinkPreviewCard"
import { FreeSeatsLabel } from "@/components/hobbyhub/seats/FreeSeatsLabel"

import type { DirectMessage } from "@/features/chat/api/chatSchemas"
import { MessageBubble } from "@/features/chat/components/Conversation/MessageBubble"
import { ReplyBar } from "@/features/chat/components/Conversation/ReplyBar"

const FRIEND_ID = "demo-libor"
const ME = "demo-me"
const at = (minutes: number) => new Date(Date.now() - minutes * 60_000)

const sample = (): DirectMessage[] => [
  {
    id: "demo-1",
    senderId: FRIEND_ID,
    body: `Nechceš jít s námi? ${window.location.origin}/events/demo`,
    createdAt: at(9),
    replyTo: null,
    reactions: [{ userId: ME, reaction: "HEART" }],
  },
  {
    id: "demo-2",
    senderId: ME,
    body: "Jdu, beru míček.",
    createdAt: at(4),
    replyTo: { id: "demo-1", senderId: FRIEND_ID, body: "Nechceš jít s námi?" },
    reactions: [
      { userId: FRIEND_ID, reaction: "THUMBS_UP" },
      { userId: ME, reaction: "THUMBS_UP" },
    ],
  },
]

/** Messages with a reaction, a reply and a preview of a link, for the design-system page. */
export function ChatMessagesDemo() {
  const [messages, setMessages] = useState(sample)
  const [replyTo, setReplyTo] = useState<DirectMessage | null>(null)

  return (
    <div className="flex w-full max-w-sm flex-col gap-3">
      <ol className="flex flex-col gap-3">
        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            friendId={FRIEND_ID}
            friendName="Libor"
            hasMyReply={message.id === "demo-1"}
            onReact={(reaction) =>
              setMessages((all) =>
                all.map((one) =>
                  one.id === message.id
                    ? {
                        ...one,
                        reactions: [
                          ...one.reactions.filter(({ userId }) => userId !== ME),
                          ...(reaction ? [{ userId: ME, reaction }] : []),
                        ],
                      }
                    : one,
                ),
              )
            }
            onReply={() => setReplyTo(message)}
            renderLinkPreview={() => (
              <LinkPreviewCard
                kind="Akce"
                title="Čtvrteční florbal"
                details={["Zítra 18:00", "Florbal · Hala ZŠ Dolní, Praha 8"]}
                activity="florbal"
                foot={
                  <FreeSeatsLabel
                    taken={8}
                    max={10}
                  />
                }
              />
            )}
          />
        ))}
      </ol>
      {replyTo ? (
        <ReplyBar
          author="Ty"
          body={replyTo.body}
          onCancel={() => setReplyTo(null)}
        />
      ) : null}
    </div>
  )
}
