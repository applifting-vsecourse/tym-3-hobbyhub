import { useRef, type ReactNode } from "react"

import { useActionBarHeight } from "@/hooks/useActionBarHeight"

/**
 * The action bar of a form that floats at the bottom of the window (fixed on
 * a phone, sticky or fixed elsewhere; the caller's classes say where). It
 * tells other floating things its height, so the messages button never
 * covers its buttons.
 */
export function FloatingActionBar({
  className,
  children,
}: {
  className: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useActionBarHeight(ref)
  return (
    <div
      ref={ref}
      className={className}
    >
      {children}
    </div>
  )
}
