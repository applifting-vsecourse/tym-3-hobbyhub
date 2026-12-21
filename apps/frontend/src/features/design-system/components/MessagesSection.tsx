import type { ReactNode } from "react"

import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

/** The messages; the chat feature hands in its demos (ADR-0049, ADR-0050). */
export function MessagesSection({ panel, messages }: { panel: ReactNode; messages: ReactNode }) {
  return (
    <ShowcaseSection
      id="zpravy"
      title="Zprávy"
      description="Na počítači plovoucí tlačítko vpravo dole s počtem nepřečtených otevře nad sebou nemodální panel: bez závoje, stránka pod ním jde dál používat a panel zůstává otevřený i při přechodu na jinou stránku. Escape ho zavře. Na telefonu tlačítko není, zprávy jsou ikonou v hlavičce. Na zprávu jde jednou reagovat a jednou odpovědět tlačítkem vedle ní; odkaz na akci nebo skupinu pod sebou ukáže náhled."
    >
      <div className="flex flex-wrap items-start gap-8">
        {panel}
        {messages}
      </div>
    </ShowcaseSection>
  )
}
