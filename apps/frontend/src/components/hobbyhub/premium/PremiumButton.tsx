import type { ComponentProps } from "react"
import { Crown } from "lucide-react"
import { Slot } from "radix-ui"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type PremiumButtonProps = Omit<ComponentProps<typeof Button>, "variant" | "size"> & {
  /** M (44 px) or S (36 px), as the kit's button. */
  size?: "default" | "sm"
  /** `dark` on the signal surface, whose colours are the page's turned around. */
  surface?: "light" | "dark"
  /**
   * False where the button leads to premium itself and the text around says
   * so: there it is no premium feature.
   */
  hasHint?: boolean
}

// The kit's button pads both sides less once it has an icon (`has-[>svg]`),
// which would slide the label under the crown: the left stays clear of it.
const SIZES = {
  default: { button: "pr-4 pl-15 has-[>svg]:pr-4 has-[>svg]:pl-15", crown: "w-11.5" },
  sm: { button: "pr-3 pl-12 has-[>svg]:pr-3 has-[>svg]:pl-12 max-md:h-11", crown: "w-9.5" },
} as const

/**
 * Tlačítko premium — the way into any feature of HobbyHub Premium: a
 * gold outline and a crown in its own field. Every such button is this one, so
 * premium always looks the same. With `asChild` the look goes to the link
 * inside. Screen readers hear that the feature is premium after the label (`hasHint`).
 */
export function PremiumButton({
  size = "default",
  surface = "light",
  hasHint = true,
  className,
  children,
  ...props
}: PremiumButtonProps) {
  const { t } = useTranslation()
  const isOnDark = surface === "dark"

  return (
    <Button
      variant="outline"
      size={size}
      className={cn(
        "relative border-2",
        SIZES[size].button,
        isOnDark
          ? "border-premium-inverse text-signal-foreground hover:bg-premium-inverse/15 hover:text-signal-foreground"
          : "border-premium text-foreground hover:bg-premium/15 hover:text-foreground",
        className,
      )}
      {...props}
    >
      {/* The field lies over the outline, not inside it: side by side, a thin
          line of the page shows through between the two. */}
      <span
        aria-hidden
        className={cn(
          "absolute -inset-y-0.5 -left-0.5 flex items-center justify-center rounded-[inherit] rounded-r-none",
          SIZES[size].crown,
          isOnDark
            ? "bg-premium-inverse text-premium-inverse-foreground"
            : "bg-premium text-premium-foreground",
        )}
      >
        <Crown className="size-5" />
      </span>
      <Slot.Slottable>{children}</Slot.Slottable>
      {/* The space keeps the label and the hint apart in the accessible name. */}{" "}
      {hasHint ? <span className="sr-only">{t("hobbyhub.premiumButton.hint")}</span> : null}
    </Button>
  )
}
