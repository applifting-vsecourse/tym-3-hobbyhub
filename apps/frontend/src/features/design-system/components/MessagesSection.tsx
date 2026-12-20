import type { ReactNode } from "react"

import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

/** The messages on a computer; the chat feature hands in its demo (ADR-0049). */
export function MessagesSection({ demo }: { demo: ReactNode }) {
  return (
    <ShowcaseSection
      id="zpravy"
      title="Zprávy na počítači"
      description="Plovoucí tlačítko vpravo dole s počtem nepřečtených otevře nad sebou nemodální panel: bez závoje, stránka pod ním jde dál používat a panel zůstává otevřený i při přechodu na jinou stránku. Escape ho zavře. Na telefonu tlačítko není, zprávy jsou ikonou v hlavičce."
    >
      {demo}
    </ShowcaseSection>
  )
}
