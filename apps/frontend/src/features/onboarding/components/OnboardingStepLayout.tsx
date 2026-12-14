import { useEffect, useRef, type ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { SCREEN_COUNT } from "@/features/onboarding/lib/onboardingLimits"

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

/** What every screen of the wizard shares: where you are, a way out, the heading. */
export function OnboardingStepLayout({
  screen,
  title,
  description,
  onSkipAll,
  isBusy = false,
  shouldFocusHeading = false,
  children,
}: OnboardingStepLayoutProps) {
  const { t } = useTranslation()
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (shouldFocusHeading) headingRef.current?.focus()
  }, [shouldFocusHeading])

  const progress = t("onboarding.progress", { current: screen, total: SCREEN_COUNT })

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="typo-small text-muted-foreground">{progress}</p>
          <Button
            type="button"
            variant="ghost"
            className="-mr-3 text-muted-foreground max-md:h-11"
            disabled={isBusy}
            onClick={onSkipAll}
          >
            {t("onboarding.skipAll")}
          </Button>
        </div>
        <div
          role="progressbar"
          aria-label={t("onboarding.progressLabel")}
          aria-valuemin={1}
          aria-valuemax={SCREEN_COUNT}
          aria-valuenow={screen}
          aria-valuetext={progress}
          className="flex gap-1"
        >
          {Array.from({ length: SCREEN_COUNT }, (_, index) => (
            <span
              key={index}
              className={cn("h-1 flex-1 rounded-full", index < screen ? "bg-primary" : "bg-muted")}
            />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="typo-h1 text-foreground outline-none"
        >
          {title}
        </h1>
        <p className="typo-body text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  )
}
