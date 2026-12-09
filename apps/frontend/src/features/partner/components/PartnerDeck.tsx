import { useRef, useState, type PointerEvent, type ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { Ban, Check, Ellipsis, Flag, UserRound, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

import type {
  PartnerAllowance,
  PartnerCard,
  PartnerSwipeDirection,
} from "@/features/partner/api/partnerSchemas"
import { PartnerCardView, type ActivityLabel } from "@/features/partner/components/PartnerCardView"

/** How far the card has to travel to count as a swipe, in px. */
const SWIPE_DISTANCE_PX = 96

export type SafetyKind = "report" | "block"

/** Report or block from the card; the report and block features own both. */
export type RenderSafety = (
  person: { id: string; name: string },
  kind: SafetyKind,
  sheet: { isOpen: boolean; onOpenChange: (open: boolean) => void; onDone: () => void },
) => ReactNode

type PartnerDeckProps = {
  cards: PartnerCard[]
  allowance: PartnerAllowance
  activityLabel: ActivityLabel
  onSwipe: (card: PartnerCard, direction: PartnerSwipeDirection) => void
  isSwiping: boolean
  renderSafety: RenderSafety
  /** After a report or a block the person leaves the deck. */
  onSafetyDone: () => void
  /** Where "Neomezeně s Premium" leads. */
  premiumLink: ReactNode
}

/**
 * Balíček (#302): the top card, a glimpse of the next, and the two buttons
 * that do what a swipe does, for anyone who cannot or does not drag.
 */
export function PartnerDeck({
  cards,
  allowance,
  activityLabel,
  onSwipe,
  isSwiping,
  renderSafety,
  onSafetyDone,
  premiumLink,
}: PartnerDeckProps) {
  const { t } = useTranslation()
  const [card, next] = cards
  const [offset, setOffset] = useState(0)
  const start = useRef<number | null>(null)
  const [safety, setSafety] = useState<SafetyKind | null>(null)

  if (!card) return null

  const swipe = (direction: PartnerSwipeDirection) => {
    if (!isSwiping) onSwipe(card, direction)
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    // The menu keeps its own clicks. Its items live in a portal, outside the
    // card in the page, yet React still bubbles their events up here:
    // capturing the pointer would swallow the click on "Nahlásit".
    if (!event.currentTarget.contains(target) || target.closest("button, a")) return
    start.current = event.clientX
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (start.current !== null) setOffset(event.clientX - start.current)
  }
  const handlePointerEnd = () => {
    if (start.current === null) return
    start.current = null
    if (Math.abs(offset) >= SWIPE_DISTANCE_PX) swipe(offset > 0 ? "LIKE" : "PASS")
    setOffset(0)
  }

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          size="icon"
          className="rounded-full bg-card"
          aria-label={t("partners.card.menu", { name: card.name })}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-52"
      >
        <DropdownMenuItem asChild>
          <Link
            to="/profile/$userId"
            params={{ userId: card.id }}
          >
            <UserRound aria-hidden />
            {t("partners.card.profile")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setSafety("report")}>
          <Flag aria-hidden />
          {t("partners.card.report")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setSafety("block")}>
          <Ban aria-hidden />
          {t("partners.card.block")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="relative pt-3">
        {next ? (
          <div
            aria-hidden
            className="absolute inset-x-4 top-0 h-12 rounded-xl border border-border bg-muted"
          />
        ) : null}
        <div
          key={card.id}
          className={cn(
            "relative touch-pan-y select-none",
            offset === 0 && "motion-safe:transition-transform",
          )}
          style={
            offset === 0
              ? undefined
              : { transform: `translateX(${offset}px) rotate(${offset / 24}deg)` }
          }
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
        >
          <PartnerCardView
            card={card}
            activityLabel={activityLabel}
            menu={menu}
          />
        </div>
      </div>

      <p className="text-center typo-caption text-muted-foreground">{t("partners.hint")}</p>

      <div className="flex items-center justify-center gap-8">
        <Button
          type="button"
          variant="outline"
          className="size-14 rounded-full"
          aria-label={t("partners.passLabel", { name: card.name })}
          disabled={isSwiping}
          onClick={() => swipe("PASS")}
        >
          <X
            aria-hidden
            className="size-7"
          />
        </Button>
        <Button
          type="button"
          className="size-16 rounded-full"
          aria-label={t("partners.likeLabel", { name: card.name })}
          disabled={isSwiping}
          onClick={() => swipe("LIKE")}
        >
          <Check
            aria-hidden
            className="size-8"
          />
        </Button>
      </div>

      {allowance.likesLeft !== null ? (
        <p className="text-center typo-small text-muted-foreground">
          {t("partners.allowance", { count: allowance.likesLeft, limit: allowance.likesPerDay })}{" "}
          {premiumLink}
        </p>
      ) : null}

      {safety
        ? renderSafety({ id: card.id, name: card.name }, safety, {
            isOpen: true,
            onOpenChange: (isOpen) => {
              if (!isOpen) setSafety(null)
            },
            onDone: () => {
              setSafety(null)
              onSafetyDone()
            },
          })
        : null}
    </div>
  )
}
