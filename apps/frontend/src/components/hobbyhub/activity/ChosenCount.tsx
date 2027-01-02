import { useTranslation } from "react-i18next"

/** How many activities of a category are chosen; nothing while none is. */
export function ChosenCount({ count }: { readonly count: number }) {
  const { t } = useTranslation()
  if (count === 0) return null

  return (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 typo-caption text-primary-foreground">
      <span aria-hidden>{count}</span>
      <span className="sr-only">{t("hobbyhub.activityCombobox.chosenCount", { count })}</span>
    </span>
  )
}
