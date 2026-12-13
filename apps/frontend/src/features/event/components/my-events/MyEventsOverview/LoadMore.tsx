import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

/** The next page loads by itself when the button scrolls into view; the button also works alone. */
export function LoadMore({
  isLoading,
  onLoadMore,
}: {
  isLoading: boolean
  onLoadMore: () => void
}) {
  const { t } = useTranslation()
  const buttonRef = useRef<HTMLButtonElement>(null)
  // The observer outlives renders; it always calls the latest callback.
  const onLoadMoreRef = useRef(onLoadMore)
  useEffect(() => {
    onLoadMoreRef.current = onLoadMore
  })

  useEffect(() => {
    const button = buttonRef.current
    if (!button || isLoading || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onLoadMoreRef.current()
    })
    observer.observe(button)
    return () => observer.disconnect()
  }, [isLoading])

  return (
    <Button
      ref={buttonRef}
      variant="outline"
      className="mt-4 self-center"
      disabled={isLoading}
      onClick={onLoadMore}
    >
      {t("myEvents.loadMore")}
    </Button>
  )
}
