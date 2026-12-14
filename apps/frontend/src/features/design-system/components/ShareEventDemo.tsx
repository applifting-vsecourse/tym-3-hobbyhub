import { useState, type ReactNode } from "react"

import { ShareEventSheet } from "@/components/hobbyhub/ShareEventSheet"

const SAMPLE_EVENT = {
  message: "Čtvrtek florbal, chybí 1. Potvrď, jestli jdeš:",
  url: "https://hobbyhub.cz/akce/ctvrtecni-florbal",
  description:
    "Chybí 1 člověk do minima. Pošli zprávu do skupiny, kde už jste, a zbytek vyřeší odkaz.",
}

/** Share panel behind any trigger, e.g. the "Sdílet do chatu" button of a free seat. */
export function ShareEventDemo({ trigger }: { trigger: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <ShareEventSheet
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={trigger}
      {...SAMPLE_EVENT}
    />
  )
}
