import { useEffect, useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { BallIllustration } from "@/components/hobbyhub/Loader/BallIllustration"
import { BikeIllustration } from "@/components/hobbyhub/Loader/BikeIllustration"
import { DiceIllustration } from "@/components/hobbyhub/Loader/DiceIllustration"
import { PlayerIllustration } from "@/components/hobbyhub/Loader/PlayerIllustration"
import { SeatsIllustration } from "@/components/hobbyhub/Loader/SeatsIllustration"
import { VolleyballIllustration } from "@/components/hobbyhub/Loader/VolleyballIllustration"
import { cn } from "@/lib/utils"

/** Loaders appear only after 300 ms of waiting; quick responses never flash one. */
const SHOW_AFTER_MS = 300

export type LoaderVariant = "ball" | "volleyball" | "dice" | "seats" | "bike" | "player"

const LOADERS: Record<LoaderVariant, () => ReactNode> = {
  ball: BallIllustration,
  volleyball: VolleyballIllustration,
  dice: DiceIllustration,
  seats: SeatsIllustration,
  bike: BikeIllustration,
  player: PlayerIllustration,
}

type LoaderProps = {
  /**
   * ball — event listing (default) · volleyball — sending, e.g. a join request ·
   * dice — evaluating, picking a substitute · seats — roster and capacity ·
   * bike — map and surroundings · player — looking for players, chat sharing.
   */
  variant?: LoaderVariant
  /** Overrides the default text; a loader always has one. */
  label?: string
  /** Skip the 300 ms delay (design-system page only). */
  isImmediate?: boolean
  className?: string
}

/**
 * Loader — one at a time, with a text label, only after 300 ms, and still
 * under reduced motion.
 */
export function Loader({ variant = "ball", label, isImmediate = false, className }: LoaderProps) {
  const { t } = useTranslation()
  const [isVisible, setIsVisible] = useState(isImmediate)

  useEffect(() => {
    if (isImmediate) return
    const timer = window.setTimeout(() => setIsVisible(true), SHOW_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [isImmediate])

  const Illustration = LOADERS[variant]

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex w-40 flex-col items-center", className)}
    >
      {isVisible ? (
        <>
          <div
            aria-hidden
            className="relative h-20 w-40"
          >
            <Illustration />
          </div>
          <p className="text-center typo-small text-muted-foreground">
            {label ?? t(`hobbyhub.loader.${variant}`)}
          </p>
        </>
      ) : null}
    </div>
  )
}
