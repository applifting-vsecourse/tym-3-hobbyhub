import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import { chatKeys } from "@/features/chat/api/chatKeys"
import type { ConversationPage } from "@/features/chat/api/chatSchemas"
import { ChatLauncher } from "@/features/chat/components/ChatDock/ChatLauncher"
import { ChatPanel } from "@/features/chat/components/ChatDock/ChatPanel"

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000)

const SAMPLE: ConversationPage = {
  items: [
    {
      friend: { id: "demo-libor", name: "Libor", image: null },
      lastMessage: {
        body: "Beru míček, sraz v šest u vchodu.",
        createdAt: minutesAgo(4),
        isMine: false,
      },
      unreadCount: 2,
    },
    {
      friend: { id: "demo-eva", name: "Eva", image: null },
      lastMessage: { body: "Díky za pozvání!", createdAt: minutesAgo(90), isMine: true },
      unreadCount: 0,
    },
  ],
  nextOffset: null,
}

// The data of the demo, never fetched: the design-system page has no session.
const demoClient = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false, refetchInterval: false } },
  })
  client.setQueryData(chatKeys.unreadCount(), { count: 2 })
  client.setQueryData(chatKeys.conversations(), { pages: [SAMPLE], pageParams: [0] })
  return client
}

/**
 * The floating messages button and its panel with the overview, for the
 * design-system page: the real components, in a box instead of the window's
 * corner, on sample data.
 */
export function ChatDockDemo() {
  const [client] = useState(demoClient)
  const [isOpen, setIsOpen] = useState(true)

  return (
    <QueryClientProvider client={client}>
      <div className="relative h-132 w-full max-w-md">
        {isOpen ? (
          <ChatPanel
            id="chat-demo-panel"
            friendId={null}
            placement="demo"
            onClose={() => setIsOpen(false)}
          />
        ) : null}
        <ChatLauncher
          isOpen={isOpen}
          panelId="chat-demo-panel"
          placement="demo"
          onToggle={() => setIsOpen((isOpenNow) => !isOpenNow)}
        />
      </div>
    </QueryClientProvider>
  )
}
