import { cn } from "@/lib/utils"

// Kept apart from the map itself, so the design system can draw the mark and
// tests can measure without loading Mapbox.

const EARTH_CIRCUMFERENCE_M = 40_075_016.686
// Mapbox GL draws the world on 512px tiles.
const TILE_SIZE_PX = 512

/** How many metres one screen pixel spans at this latitude and zoom. */
export const metresPerPixel = (latitude: number, zoom: number): number =>
  (EARTH_CIRCUMFERENCE_M * Math.cos((latitude * Math.PI) / 180)) / (TILE_SIZE_PX * 2 ** zoom)

type ApproximateAreaMarkProps = {
  /** Diameter in pixels. */
  size: number
  /** What assistive technology announces; without it the mark is decoration. */
  label?: string
  className?: string
}

/**
 * Přibližné místo — the dashed circle of an event whose address waits for
 * approval: "somewhere in here", never a point (ADR-0032).
 */
export function ApproximateAreaMark({ size, label, className }: ApproximateAreaMarkProps) {
  return (
    <span
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className={cn(
        "block rounded-full border-2 border-dashed border-foreground/60 bg-foreground/10",
        className,
      )}
      style={{ width: size, height: size }}
    />
  )
}
