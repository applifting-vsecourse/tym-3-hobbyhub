import { useEffect, useRef, type ReactNode } from "react"

import { OnboardingFrame } from "@/features/onboarding/components/OnboardingFrame"

type OnboardingStepLayoutProps = {
  /** 1-based position of the screen in the wizard. */
  screen: number
  title: string
  description: string
  onSkipAll: () => void
  isBusy?: boolean
  /** Moves focus to the heading: a screen change does not move it by itself. */
  shouldFocusHeading?: boolean
  children: ReactNode
}

/** What every screen of the wizard shares: where you are, a way out, the one question. */
export function OnboardingStepLayout({
  screen,
  title,
  description,
  onSkipAll,
  isBusy = false,
  shouldFocusHeading = false,
  children,
}: OnboardingStepLayoutProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (shouldFocusHeading) headingRef.current?.focus()
  }, [shouldFocusHeading])

  return (
    <OnboardingFrame
      screen={screen}
      onSkipAll={onSkipAll}
      isBusy={isBusy}
    >
      <div className="mb-8 flex flex-col gap-2 text-center">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="typo-h1 text-balance text-foreground outline-none md:typo-display"
        >
          {title}
        </h1>
        <p className="typo-body text-pretty text-muted-foreground">{description}</p>
      </div>
      {children}
    </OnboardingFrame>
  )
}
