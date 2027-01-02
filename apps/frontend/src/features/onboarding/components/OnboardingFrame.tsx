import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { HeaderLogo } from "@/components/Header/HeaderLogo"
import { Button } from "@/components/ui/button"
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery"
import { cn } from "@/lib/utils"

import { SCREEN_COUNT } from "@/features/onboarding/lib/onboardingLimits"

type OnboardingFrameProps = {
  /** 1-based position of the screen in the wizard; without it there is no progress. */
  screen?: number
  /** The way out of the whole wizard; on a phone it stands under the actions. */
  onSkipAll?: () => void
  isBusy?: boolean
  children: ReactNode
}

/**
 * The page of the onboarding. It stands in place of `AppShell`: the logo, how
 * far you are and nothing that leads elsewhere, so there is one question to
 * answer at a time.
 */
export function OnboardingFrame({
  screen,
  onSkipAll,
  isBusy = false,
  children,
}: OnboardingFrameProps) {
  const { t } = useTranslation()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)

  return (
    <div className="flex min-h-svh flex-col">
      <header className="grid h-14 shrink-0 grid-cols-[1fr_8rem] items-center gap-4 px-page md:h-16 md:grid-cols-[1fr_minmax(0,18rem)_1fr]">
        <HeaderLogo className="justify-self-start" />
        {screen ? (
          <div
            role="progressbar"
            aria-label={t("onboarding.progressLabel")}
            aria-valuemin={1}
            aria-valuemax={SCREEN_COUNT}
            aria-valuenow={screen}
            aria-valuetext={t("onboarding.progress", { current: screen, total: SCREEN_COUNT })}
            className="flex gap-1"
          >
            {Array.from({ length: SCREEN_COUNT }, (_, index) => (
              <span
                key={index}
                className={cn(
                  "h-1 flex-1 rounded-full",
                  index < screen ? "bg-primary" : "bg-border",
                )}
              />
            ))}
          </div>
        ) : null}
        {onSkipAll && isDesktop ? (
          <Button
            type="button"
            variant="ghost"
            className="justify-self-end text-muted-foreground"
            disabled={isBusy}
            onClick={onSkipAll}
          >
            {t("onboarding.skipAll")}
          </Button>
        ) : null}
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-column-2xl flex-1 flex-col px-page pt-6 outline-none md:pt-12"
      >
        {children}
      </main>
    </div>
  )
}
