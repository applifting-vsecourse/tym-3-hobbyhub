import { ArrowLeft, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery"

import { ActionBar } from "@/features/onboarding/components/ActionBar"

type StepActionsProps = {
  isSaving: boolean
  /** Nothing is filled in on the step: the same button then skips it. */
  isEmpty?: boolean
  /** The last step: the way on ends the wizard. */
  isLast: boolean
  /** The wizard was opened from a page to return to, e.g. an event. */
  isReturningToEvent: boolean
  /** How many things are picked on the step and how many it asks for; the way on says it. */
  chosen?: { count: number; min: number }
  /** Why the way on did not go through. */
  error?: string
  /** Passes an empty step; a step that is never empty has none. */
  onSkip?: () => void
  onSkipAll: () => void
  /** The previous step, without saving; absent on the first one. */
  onBack?: () => void
}

/**
 * One button for the way on, always the same: it saves what is filled in and
 * continues, and an empty step is simply passed (counted as skipped).
 */
export function StepActions({
  isSaving,
  isEmpty = false,
  isLast,
  isReturningToEvent,
  chosen,
  error,
  onSkip,
  onSkipAll,
  onBack,
}: StepActionsProps) {
  const { t } = useTranslation()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)

  let label = t("onboarding.next")
  if (isLast) label = t(isReturningToEvent ? "onboarding.finishReturn" : "onboarding.finish")
  else if (chosen && chosen.count < chosen.min) label = t("onboarding.nextOf", chosen)
  else if (chosen && chosen.count > 0) label = t("onboarding.nextChosen", { count: chosen.count })

  return (
    <ActionBar>
      {error ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {error}
        </p>
      ) : null}
      <div className="flex w-full gap-2 md:max-w-96">
        {onBack ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isSaving}
            onClick={onBack}
          >
            <ArrowLeft className="size-4" />
            {t("onboarding.back")}
          </Button>
        ) : null}
        <Button
          type={isEmpty ? "button" : "submit"}
          size="lg"
          className="min-w-0 flex-1"
          disabled={isSaving}
          onClick={isEmpty ? onSkip : undefined}
        >
          {isSaving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : null}
          {label}
        </Button>
      </div>
      {isDesktop ? null : (
        <Button
          type="button"
          variant="ghost"
          className="text-muted-foreground"
          disabled={isSaving}
          onClick={onSkipAll}
        >
          {t("onboarding.skipAll")}
        </Button>
      )}
    </ActionBar>
  )
}
