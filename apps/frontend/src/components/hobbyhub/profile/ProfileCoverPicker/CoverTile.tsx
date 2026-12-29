import { Check } from "lucide-react"

import { cn } from "@/lib/utils"

type CoverTileProps = {
  /** Without a picture the tile is a plain band: the choice that draws nothing. */
  src: string | undefined
  name: string
  isSelected: boolean
  /** Without it the tile only shows the cover, it cannot be chosen. */
  onSelect?: () => void
}

const TILE = "relative flex w-full flex-col gap-1 rounded-lg border p-1.5 text-left"

export function CoverTile({ src, name, isSelected, onSelect }: CoverTileProps) {
  const content = (
    <>
      {src ? (
        <img
          src={src}
          alt=""
          className="aspect-[3/1] w-full rounded-md object-cover"
        />
      ) : (
        <span className="block aspect-[3/1] w-full rounded-md bg-muted" />
      )}
      <span className="flex items-center justify-between gap-1 px-1 typo-caption text-foreground">
        {name}
        {isSelected ? (
          <Check
            aria-hidden="true"
            className="size-3.5"
          />
        ) : null}
      </span>
    </>
  )

  if (!onSelect) return <div className={cn(TILE, "border-border bg-card")}>{content}</div>

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onSelect}
      className={cn(
        TILE,
        "outline-none focus-visible:ring-[3px] focus-visible:ring-ring max-md:min-h-11",
        isSelected ? "border-ring bg-accent" : "border-input bg-card hover:bg-accent",
      )}
    >
      {content}
    </button>
  )
}
