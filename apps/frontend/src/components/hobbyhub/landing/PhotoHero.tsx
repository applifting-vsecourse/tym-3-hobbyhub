import type { ReactNode } from "react"

type PhotoHeroProps = {
  photo: { src: string; alt: string }
  /** The small line above the title. */
  kicker: ReactNode
  /** What the `h1` says. */
  title: ReactNode
  /** The text and the ways on, beside the title on a wide screen and under it otherwise. */
  children: ReactNode
}

/**
 * The opening of the landing page: one photo over the whole width, darkened so
 * the white text on it reads, the same in both themes. The page's header lies
 * over its top (`AppShell` with `isHeaderOnPhoto`), so nothing starts there.
 */
export function PhotoHero({ photo, kicker, title, children }: PhotoHeroProps) {
  return (
    <section className="relative flex min-h-150 flex-col justify-end overflow-hidden bg-photo-ink text-photo-foreground md:min-h-205">
      <img
        src={photo.src}
        alt={photo.alt}
        className="absolute inset-0 size-full object-cover object-[62%_50%] md:object-[50%_40%]"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-photo-ink/45 md:bg-photo-ink/42"
      />
      <div className="relative mx-auto flex w-full max-w-page flex-col gap-4 px-page pt-24 pb-7 md:flex-row md:flex-wrap md:items-end md:gap-12 md:pt-32 md:pb-16">
        <div className="flex min-w-0 flex-col gap-4 md:flex-[2_1_32.5rem] md:gap-6">
          <p className="flex items-center gap-2 typo-label md:gap-2.5 md:typo-label-lg">
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-full bg-photo-accent"
            />
            {kicker}
          </p>
          <h1 className="typo-poster">{title}</h1>
        </div>
        <div className="flex min-w-0 flex-col gap-4 md:flex-[1_1_20rem] md:items-start md:gap-6 md:pb-3">
          {children}
        </div>
      </div>
    </section>
  )
}
