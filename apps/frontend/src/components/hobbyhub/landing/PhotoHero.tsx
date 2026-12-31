import type { ReactNode } from "react"

type PhotoHeroProps = {
  photo: { src: string; alt: string }
  /** What the `h1` says. */
  title: ReactNode
  /** The sentence under the title. */
  text: string
  /** The search under it (`HeroSearch` in its form). */
  search: ReactNode
}

/**
 * The opening of the landing page: one photo over the whole width, darkened so
 * the white text in its middle reads, the same in both themes. The page's
 * header lies over its top (`AppShell` with `isHeaderOnPhoto`), so the column
 * starts under it.
 */
export function PhotoHero({ photo, title, text, search }: PhotoHeroProps) {
  return (
    <section className="relative flex min-h-150 flex-col overflow-hidden bg-photo-ink text-photo-foreground md:min-h-205">
      <img
        src={photo.src}
        alt={photo.alt}
        className="absolute inset-0 size-full object-cover object-[62%_50%] md:object-[50%_40%]"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-photo-ink/58"
      />
      <div className="relative mx-auto flex w-full max-w-column-5xl flex-1 flex-col items-center justify-center gap-5 px-page pt-28 pb-12 text-center md:gap-7 md:pt-37 md:pb-20">
        <h1 className="typo-poster">{title}</h1>
        <p className="max-w-[32em] typo-lead">{text}</p>
        <div className="w-full max-w-170 md:pt-2">{search}</div>
      </div>
    </section>
  )
}
