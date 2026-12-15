import { CookieBanner } from "@/components/hobbyhub/CookieBanner"

import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

/** The cookie banner, which nobody sees in the app while it has no optional cookies. */
export function CookieBannerSection() {
  return (
    <ShowcaseSection
      id="cookie-lista"
      title="Cookie lišta"
      description="Ukáže se nad stránkou jen tehdy, když aplikace používá nepovinné cookies a člověk na ně ještě neodpověděl. Dnes žádné nejsou, takže ji nikdo nevidí. Odmítnout jde stejně snadno jako souhlasit."
    >
      <CookieBanner
        className="max-w-md"
        purposes={["Měření návštěvnosti (ukázka)"]}
        onAccept={() => undefined}
        onReject={() => undefined}
      />
    </ShowcaseSection>
  )
}
