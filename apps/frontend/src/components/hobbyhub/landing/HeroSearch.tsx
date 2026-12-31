import { useId, type ComponentProps } from "react"

import SearchIcon from "@/assets/ui-icons/search.svg?react"
import { Button } from "@/components/ui/button"

type HeroSearchProps = Omit<ComponentProps<"input">, "type"> & {
  /** Accessible name of the field; the design shows no visible label. */
  label: string
  /** What the button that sends the form says. */
  action: string
}

/**
 * The search under the title of the landing page: a field and its button on
 * one piece of white paper, the same in both themes. The button submits the
 * form around it.
 */
export function HeroSearch({ label, action, ...props }: HeroSearchProps) {
  const id = useId()

  return (
    // The ring is for the field alone: the button inside draws its own.
    <div className="flex w-full items-center gap-3 rounded-tile bg-card py-2 pr-2 pl-4 text-left text-foreground photo-paper transition-shadow has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-photo-accent md:pl-5.5">
      <label
        htmlFor={id}
        className="sr-only"
      >
        {label}
      </label>
      <SearchIcon
        aria-hidden
        className="size-5 shrink-0 max-md:hidden"
      />
      <input
        id={id}
        type="search"
        className="h-12 min-w-0 flex-1 bg-transparent typo-body-lg outline-none placeholder:text-muted-foreground"
        {...props}
      />
      <Button
        type="submit"
        size="xl"
        className="max-md:px-4"
      >
        {action}
      </Button>
    </div>
  )
}
