import { Crown } from "lucide-react"
import { toast } from "sonner"

// Twice sonner's default: two sentences, over a sheet that has just changed too.
const DURATION_MS = 8000

/** A toast with the gold crown: premium has just got the member something. */
export const premiumToast = ({ title, text }: { title: string; text: string }) =>
  toast(title, {
    description: text,
    duration: DURATION_MS,
    icon: (
      <Crown
        aria-hidden
        className="size-4 text-premium"
      />
    ),
  })
