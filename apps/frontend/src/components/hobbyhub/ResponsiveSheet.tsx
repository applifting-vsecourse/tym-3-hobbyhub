import { useEffect, useRef, type ReactNode, type RefObject } from "react"
import { Crown, XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumFigure } from "@/components/hobbyhub/ResponsiveSheet/PremiumFigure"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery"
import { useVisibleViewport } from "@/hooks/useVisibleViewport"
import { cn } from "@/lib/utils"

/** What stays visible of the page above a phone drawer, so it still reads as a sheet. */
const DRAWER_TOP_GAP_PX = 16

type ResponsiveSheetProps = {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  /** Optional element that opens the sheet (rendered with asChild). */
  trigger?: ReactNode
  title: string
  description?: string
  /** Small action next to the title, e.g. a ghost "Vymazat". */
  headerAction?: ReactNode
  /** Sticky bottom area, usually the one primary action. */
  footer?: ReactNode
  /** A close button on the phone drawer too; the desktop dialog always has one. */
  hasCloseButton?: boolean
  /**
   * On phones, put the footer at the end of the content instead of pinning it.
   * For sheets with a text field: the on-screen keyboard leaves the drawer so
   * little room that a pinned footer covers the field.
   */
  isFooterScrolling?: boolean
  /**
   * The sheet of a HobbyHub Premium feature: a gold header with the
   * crown, the title and, when there is one, the fact that matters most, big,
   * with a line under it. Pass `{}` while it is not known. It takes the place
   * of `description` and `headerAction`, and always has a close button.
   */
  premium?: { figure?: string; text?: string }
  /**
   * What gets the focus back when the sheet closes. Radix returns it only to
   * `trigger`; a sheet opened from elsewhere drops it on the page.
   */
  returnFocusRef?: RefObject<HTMLElement | null>
  children?: ReactNode
}

// The gold of the header, the same for the dialog and the drawer.
const PREMIUM_HEADER =
  "items-center gap-2 bg-premium-surface pb-6 text-center text-premium-surface-foreground"

/**
 * Spodní panel — a bottom drawer on phones, a dialog from `md` up. Every modal
 * in a feature goes through it: a confirmation, a short form, filters, sharing
 * an event. Never use the kit's `Dialog` on its own.
 */
export function ResponsiveSheet({
  isOpen,
  onOpenChange,
  trigger,
  title,
  description,
  headerAction,
  footer,
  hasCloseButton = false,
  isFooterScrolling = false,
  premium,
  returnFocusRef,
  children,
}: ResponsiveSheetProps) {
  const { t } = useTranslation()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const bodyRef = useRef<HTMLDivElement>(null)
  // vaul's own keyboard handling (`repositionInputs`) adds the keyboard's
  // height on top of the panning iOS Safari already does, which pushes the
  // drawer off the screen and its buttons out of reach. The drawer sits on top
  // of what is visible instead, and never grows taller than that.
  const visible = useVisibleViewport(isOpen && !isDesktop)
  const keyboard = visible?.isKeyboardOpen ? visible : null

  // Once the keyboard has opened, keep the field being typed into in view.
  const keyboardHeight = keyboard?.height
  useEffect(() => {
    if (keyboardHeight === undefined) return
    const focused = document.activeElement
    if (focused instanceof HTMLElement && bodyRef.current?.contains(focused)) {
      focused.scrollIntoView({ block: "nearest" })
    }
  }, [keyboardHeight])

  const returnFocus = (event: Event) => {
    if (!returnFocusRef?.current) return
    event.preventDefault()
    returnFocusRef.current.focus()
  }

  const titleRow = (Title: typeof DialogTitle | typeof DrawerTitle, action = headerAction) => (
    <div className="flex items-center justify-between gap-3">
      <Title>{title}</Title>
      {action}
    </div>
  )

  if (isDesktop) {
    return (
      <Dialog
        open={isOpen}
        onOpenChange={onOpenChange}
      >
        {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
        <DialogContent
          onCloseAutoFocus={returnFocus}
          className={cn(
            "max-h-[85vh] sm:max-w-lg",
            premium &&
              "overflow-hidden *:data-[slot=dialog-close]:text-premium-surface-foreground *:data-[slot=dialog-close]:opacity-100",
            children ? "grid-rows-[auto_minmax(0,1fr)_auto]" : "grid-rows-[auto_auto]",
          )}
        >
          {premium ? (
            <DialogHeader className={cn("-mx-6 -mt-6 px-12 pt-6 sm:text-center", PREMIUM_HEADER)}>
              <Crown
                aria-hidden
                className="size-7"
              />
              <DialogTitle className="text-premium-surface-foreground">{title}</DialogTitle>
              <PremiumFigure>{premium.figure}</PremiumFigure>
              {premium.text ? (
                <DialogDescription className="text-premium-surface-foreground">
                  {premium.text}
                </DialogDescription>
              ) : null}
            </DialogHeader>
          ) : (
            <DialogHeader className="pr-8">
              {titleRow(DialogTitle)}
              {description ? <DialogDescription>{description}</DialogDescription> : null}
            </DialogHeader>
          )}
          {children ? <div className="-mx-6 overflow-y-auto px-6">{children}</div> : null}
          {footer ? <DialogFooter className="sm:flex-col">{footer}</DialogFooter> : null}
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Drawer
      open={isOpen}
      onOpenChange={onOpenChange}
      repositionInputs={false}
    >
      {trigger ? <DrawerTrigger asChild>{trigger}</DrawerTrigger> : null}
      <DrawerContent
        onCloseAutoFocus={returnFocus}
        // iOS draws its keyboard toolbars as see-through glass outside the
        // visible viewport: where the page reaches under them, the sheet's
        // colour carries on there instead of the page. A premium sheet's gold
        // reaches the top edge, under the handle, which turns with it.
        className={cn(
          keyboard && "after:absolute after:inset-x-0 after:top-full after:h-screen after:bg-card",
          premium && "*:first:relative *:first:z-10 *:first:bg-premium-surface-foreground/50",
        )}
        style={
          keyboard
            ? { bottom: keyboard.bottomInset, maxHeight: keyboard.height - DRAWER_TOP_GAP_PX }
            : undefined
        }
      >
        {premium ? (
          <DrawerHeader className={cn("relative -mt-4.25 rounded-t-xl px-12 pt-8", PREMIUM_HEADER)}>
            <Crown
              aria-hidden
              className="size-7"
            />
            <DrawerTitle className="text-premium-surface-foreground">{title}</DrawerTitle>
            <PremiumFigure>{premium.figure}</PremiumFigure>
            {premium.text ? (
              <DrawerDescription className="text-premium-surface-foreground">
                {premium.text}
              </DrawerDescription>
            ) : null}
            <DrawerClose asChild>
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-4 right-3 text-premium-surface-foreground hover:bg-premium-surface-foreground/15"
                aria-label={t("common.close")}
              >
                <XIcon />
              </Button>
            </DrawerClose>
          </DrawerHeader>
        ) : (
          <DrawerHeader>
            {titleRow(
              DrawerTitle,
              headerAction ??
                (hasCloseButton ? (
                  <DrawerClose asChild>
                    <Button
                      variant="secondary"
                      size="icon"
                      aria-label={t("common.close")}
                    >
                      <XIcon />
                    </Button>
                  </DrawerClose>
                ) : null),
            )}
            {description ? <DrawerDescription>{description}</DrawerDescription> : null}
          </DrawerHeader>
        )}
        {children || (footer && isFooterScrolling) ? (
          <div
            ref={bodyRef}
            className={cn("overflow-y-auto px-5 pt-3", (!footer || isFooterScrolling) && "pb-6")}
          >
            {children}
            {footer && isFooterScrolling ? (
              <div className="flex flex-col gap-2 pt-4">{footer}</div>
            ) : null}
          </div>
        ) : null}
        {footer && !isFooterScrolling ? <DrawerFooter>{footer}</DrawerFooter> : null}
      </DrawerContent>
    </Drawer>
  )
}
