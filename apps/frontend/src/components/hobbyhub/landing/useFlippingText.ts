import { useEffect, useRef, useState } from "react"

import { useMediaQuery } from "@/hooks/useMediaQuery"

const FLIP_OUT_MS = 240
const FLIP_MS = 600
const INTRO_DELAY_MS = 900
const INTRO_STEP_MS = 1500

type Phase = "idle" | "out" | "in"

type FlippingTextOptions = {
  target: string
  /** What the text turns through on the way to the first target; none while it is not known. */
  intro: readonly string[] | null
}

/**
 * The text to show now and the half of the flip it is in. The first target is
 * reached through `intro`, every later one in a single flip. Someone who asked
 * for less motion gets the target straight away.
 */
export function useFlippingText({ target, intro }: FlippingTextOptions) {
  const isStill = useMediaQuery("(prefers-reduced-motion: reduce)")
  const [text, setText] = useState(target)
  const [phase, setPhase] = useState<Phase>("idle")
  const shown = useRef(target)
  // The intro belongs to the first target. Not a plain "has run" flag: in
  // StrictMode the effect runs twice and the second run would skip it.
  const introTarget = useRef<string | null>(null)
  const isIntroOver = useRef(false)
  // The list is a new array on every render; its content is what matters.
  const introKey = intro?.join("\n") ?? null

  useEffect(() => {
    if (introKey === null) return
    const timers: number[] = []
    const later = (run: () => void, ms: number) => timers.push(window.setTimeout(run, ms))
    const show = (next: string) => {
      shown.current = next
      setText(next)
    }
    const flipTo = (next: string) => {
      if (shown.current === next) {
        setPhase("idle")
        return
      }
      if (isStill) {
        show(next)
        return
      }
      setPhase("out")
      later(() => {
        show(next)
        setPhase("in")
      }, FLIP_OUT_MS)
      later(() => setPhase("idle"), FLIP_MS)
    }

    introTarget.current ??= target
    if (introTarget.current !== target) isIntroOver.current = true
    if (isIntroOver.current || isStill) {
      flipTo(target)
    } else {
      const steps = [...introKey.split("\n").filter(Boolean), target]
      steps.forEach((step, index) =>
        later(() => flipTo(step), INTRO_DELAY_MS + index * INTRO_STEP_MS),
      )
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [introKey, isStill, target])

  return { text: isStill ? target : text, phase: isStill ? "idle" : phase } as const
}
