import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"

/** Publishes a new event or saves an edited one. */
export function PublishButton({
  isSubmitting,
  label,
}: {
  readonly isSubmitting: boolean
  readonly label: string
}) {
  return (
    <Button
      type="submit"
      size="lg"
      className="w-full"
      disabled={isSubmitting}
    >
      {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
      {label}
    </Button>
  )
}
