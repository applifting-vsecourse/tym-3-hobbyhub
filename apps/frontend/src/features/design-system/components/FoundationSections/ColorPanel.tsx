import { cn } from "@/lib/utils"

import { Swatch } from "@/features/design-system/components/FoundationSections/Swatch"

const COLOR_GROUPS = [
  { label: "Povrchy", tokens: ["background", "card", "popover", "muted", "secondary", "accent"] },
  {
    label: "Text",
    tokens: [
      "foreground",
      "card-foreground",
      "popover-foreground",
      "muted-foreground",
      "secondary-foreground",
      "accent-foreground",
    ],
  },
  {
    label: "Akce a ohraničení",
    tokens: ["primary", "primary-foreground", "ring", "border", "input"],
  },
  {
    label: "Stav: chybí lidé (grafit a čárkování)",
    tokens: [
      "signal",
      "signal-foreground",
      "signal-soft",
      "signal-ink",
      "signal-accent",
      "signal-accent-foreground",
    ],
  },
  {
    label: "Stav: úspěch",
    tokens: ["success", "success-foreground", "success-soft", "success-ink"],
  },
  {
    label: "Úvodní stránka",
    tokens: [
      "hairline",
      "hairline-strong",
      "highlight",
      "photo-foreground",
      "photo-ink",
      "photo-accent",
      "photo-action",
      "photo-action-foreground",
    ],
  },
  { label: "Stav: čeká", tokens: ["pending", "pending-foreground", "pending-soft", "pending-ink"] },
  {
    label: "Stav: chyba, nevratná akce",
    tokens: ["destructive", "destructive-foreground", "destructive-soft", "destructive-ink"],
  },
  {
    label: "Premium (inverse na tmavém povrchu soupisky)",
    tokens: [
      "premium",
      "premium-foreground",
      "premium-inverse",
      "premium-inverse-foreground",
      "premium-surface",
      "premium-surface-foreground",
    ],
  },
]

export function ColorPanel({ mode }: { mode: "light" | "dark" }) {
  return (
    <div
      className={cn(
        mode,
        "flex flex-col gap-6 rounded-xl border border-border bg-background p-6 text-foreground",
      )}
    >
      <h3 className="typo-h3">{mode === "light" ? "Světlý režim" : "Tmavý režim"}</h3>
      {COLOR_GROUPS.map((group) => (
        <div
          key={group.label}
          className="flex flex-col gap-2"
        >
          <p className="typo-label text-muted-foreground">{group.label}</p>
          <div className="flex flex-wrap gap-3">
            {group.tokens.map((token) => (
              <Swatch
                key={token}
                token={token}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
