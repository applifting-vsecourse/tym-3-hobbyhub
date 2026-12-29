import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"

import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery"
import {
  createConfetti,
  isConfettiGone,
  moveConfetti,
  type ConfettiPiece,
  type ConfettiShot,
} from "@/lib/confetti"
import { drawConfetti, type ConfettiColors } from "@/lib/confettiDrawing"

/** The sheet slides in first; fired sooner, the shot would leave from below the screen. */
const SHEET_ARRIVES_MS = 450
const STEP_SECONDS = 1 / 120
/** A tab that was in the background goes on where it stopped, without a jump. */
const LONGEST_FRAME_SECONDS = 0.05

/** Straight up from the gold header, with streamers. */
const HEADER_SHOT = { aim: 90, fan: 70, reach: 0.52, pieces: 64, streamers: 9 }

/**
 * Two cannons in the bottom corners, aimed at the middle. Only on a computer:
 * across a phone they would bury the text they celebrate.
 */
const CORNER_SHOTS: ConfettiShot[] = [
  { x: -0.02, y: 0.95, aim: 62, fan: 28, reach: 0.95, pieces: 50 },
  { x: 1.02, y: 0.95, aim: 118, fan: 28, reach: 0.95, pieces: 50 },
]

const goldsOf = (element: Element): ConfettiColors => {
  const styles = getComputedStyle(element)
  const bright = styles.getPropertyValue("--premium-surface")
  const deep = styles.getPropertyValue("--gold-deep")
  const light = styles.getPropertyValue("--gold-deep-ink")
  const mix = (other: string, share: number) => `color-mix(in srgb, ${bright}, ${other} ${share}%)`
  return {
    papers: [
      [bright, mix(deep, 55)],
      [mix(light, 35), mix(deep, 25)],
      [mix(deep, 30), deep],
    ],
    glint: light,
  }
}

function fire(canvas: HTMLCanvasElement, from: DOMRect, hasCorners: boolean) {
  const context = canvas.getContext("2d")
  if (!context) return () => undefined

  const size = { width: window.innerWidth, height: window.innerHeight }
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = size.width * ratio
  canvas.height = size.height * ratio
  context.scale(ratio, ratio)

  const colors = goldsOf(canvas)
  let pieces: ConfettiPiece[] = createConfetti(
    [
      { ...HEADER_SHOT, x: (from.left + from.width / 2) / size.width, y: from.top / size.height },
      ...(hasCorners ? CORNER_SHOTS : []),
    ],
    size,
  )
  let last = performance.now()
  let frame = requestAnimationFrame(function draw(now) {
    let rest = Math.min(LONGEST_FRAME_SECONDS, (now - last) / 1000)
    last = now
    for (; rest > 0; rest -= STEP_SECONDS) {
      for (const piece of pieces) moveConfetti(piece, Math.min(rest, STEP_SECONDS))
    }
    pieces = pieces.filter((piece) => !isConfettiGone(piece, size.height))
    context.clearRect(0, 0, size.width, size.height)
    drawConfetti(context, pieces, colors)
    if (pieces.length > 0) frame = requestAnimationFrame(draw)
  })
  return () => cancelAnimationFrame(frame)
}

/**
 * Zlaté konfety — one shot of gold paper and streamers from the place it stands
 * at, on a computer with two cannons from the corners, when someone becomes a
 * member of HobbyHub Premium, and nowhere else. They fly over the whole window,
 * above the open sheet, out of the way of a click and of a screen reader; none
 * under reduced motion.
 */
export function PremiumConfetti() {
  const isStill = useMediaQuery("(prefers-reduced-motion: reduce)")
  const fromRef = useRef<HTMLSpanElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (isStill) return
    // Asked once: turning a phone around must not fire a second time.
    const isDesktop = window.matchMedia(DESKTOP_QUERY).matches
    let stop: (() => void) | undefined
    const timer = setTimeout(() => {
      if (canvasRef.current && fromRef.current) {
        stop = fire(canvasRef.current, fromRef.current.getBoundingClientRect(), isDesktop)
      }
    }, SHEET_ARRIVES_MS)
    return () => {
      clearTimeout(timer)
      stop?.()
    }
  }, [isStill])

  if (isStill) return null

  return (
    <>
      <span
        ref={fromRef}
        aria-hidden
        className="block h-0"
      />
      {createPortal(
        <canvas
          ref={canvasRef}
          aria-hidden
          data-slot="premium-confetti"
          className="pointer-events-none fixed inset-0 z-60 size-full"
        />,
        document.body,
      )}
    </>
  )
}
