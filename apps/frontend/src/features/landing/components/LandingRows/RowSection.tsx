import { useId, type CSSProperties, type ReactNode } from "react"
import { Link, type LinkProps } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui/button"

type SeeAll = { label: string; link: LinkProps } | null

/** A row's heading, its line under it, its cards and "Zobrazit vše". */
export function RowSection({
  title,
  subtitle,
  seeAll,
  index,
  children,
}: {
  title: string
  subtitle: ReactNode
  seeAll: SeeAll
  index: number
  children: ReactNode
}) {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className="flex reveal flex-col gap-4"
      style={{ "--reveal-index": Math.min(index, 2) } as CSSProperties}
    >
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2
            id={headingId}
            className="typo-h2"
          >
            {title}
          </h2>
          {typeof subtitle === "string" ? (
            <p className="typo-small text-muted-foreground">{subtitle}</p>
          ) : (
            subtitle
          )}
        </div>
        {seeAll ? (
          <Button
            asChild
            variant="link"
            className="group shrink-0 max-md:hidden"
          >
            <Link {...seeAll.link}>
              {seeAll.label}
              <ArrowRight
                aria-hidden
                className="transition-transform duration-200 motion-safe:group-hover:translate-x-1"
              />
            </Link>
          </Button>
        ) : null}
      </div>
      {children}
      {seeAll ? (
        <Button
          asChild
          variant="outline"
          className="md:hidden"
        >
          <Link {...seeAll.link}>{seeAll.label}</Link>
        </Button>
      ) : null}
    </section>
  )
}
