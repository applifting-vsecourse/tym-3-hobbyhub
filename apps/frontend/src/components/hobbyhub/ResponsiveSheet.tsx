import { useEffect, useRef, type ReactNode } from "react"
import { XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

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
  children?: ReactNode
}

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
          className={cn(
            "max-h-[85vh] sm:max-w-lg",
            children ? "grid-rows-[auto_minmax(0,1fr)_auto]" : "grid-rows-[auto_auto]",
          )}
        >
          <DialogHeader className="pr-8">
            {titleRow(DialogTitle)}
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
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
        // iOS draws its keyboard toolbars as see-through glass outside the
        // visible viewport: where the page reaches under them, the sheet's
        // colour carries on there instead of the page.
        className={cn(
          keyboard && "after:absolute after:inset-x-0 after:top-full after:h-screen after:bg-card",
        )}
        style={
          keyboard
            ? { bottom: keyboard.bottomInset, maxHeight: keyboard.height - DRAWER_TOP_GAP_PX }
            : undefined
        }
      >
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
