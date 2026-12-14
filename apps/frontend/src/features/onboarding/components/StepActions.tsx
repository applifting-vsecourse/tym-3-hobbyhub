import { ArrowLeft, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

type StepActionsProps = {
  isSaving: boolean
  /** Nothing is filled in on the step: the same button then skips it. */
  isEmpty: boolean
  /** The last step: the way on ends the wizard. */
  isLast: boolean
  /** The wizard was opened from a page to return to, e.g. an event. */
  isReturningToEvent: boolean
  onSkip: () => void
  /** The previous step, without saving; absent on the first one. */
  onBack?: () => void
}

/**
 * One button for the way on, always the same: it saves what is filled in and
 * continues, and an empty step is simply passed (counted as skipped).
 */
export function StepActions({
  isSaving,
  isEmpty,
  isLast,
  isReturningToEvent,
  onSkip,
  onBack,
}: StepActionsProps) {
  const { t } = useTranslation()

  let label = t("onboarding.next")
  if (isLast) label = t(isReturningToEvent ? "onboarding.finishReturn" : "onboarding.finish")

  return (
    // On a phone fixed to the bottom, under the BottomNav (z-40) so its raised
    // "Přidat akci" stays on top, and padded clear of it: the way on stays at the
    // bottom of the screen for a short step as for a long one. The page keeps
    // room for it (see the onboarding route).
    <div className="flex gap-2 pt-3 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:border-t max-md:border-border max-md:bg-background max-md:px-4 max-md:pb-above-bottom-nav md:pb-3">
      {onBack ? (
        <Button
          type="button"
          variant="outline"
          disabled={isSaving}
          onClick={onBack}
        >
          <ArrowLeft className="size-4" />
          {t("onboarding.back")}
        </Button>
      ) : null}
      <Button
        type={isEmpty ? "button" : "submit"}
        className="flex-1"
        disabled={isSaving}
        onClick={isEmpty ? onSkip : undefined}
      >
        {isSaving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : null}
        {label}
      </Button>
    </div>
  )
}
