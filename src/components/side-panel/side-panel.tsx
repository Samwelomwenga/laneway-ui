"use client"

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { ArrowLeft01Icon, Cancel01Icon } from "@hugeicons/core-free-icons"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { DialogTitle } from "@/components/ui/dialog"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"

type SidePanelProps = Readonly<{
  open: boolean
  title: string
  onBack: (() => void) | undefined
  onOpenChange: (open: boolean) => void
  panelSlot: React.RefObject<HTMLDivElement | null>
  children: React.ReactNode
}>

export function SidePanel({ open, title, onBack, onOpenChange, panelSlot, children }: SidePanelProps) {
  const isMobile = useIsMobile()

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} modal={isMobile} disablePointerDismissal={!isMobile}>
      <DialogPrimitive.Portal container={isMobile ? undefined : panelSlot}>
        <DialogPrimitive.Backdrop
          className="fixed inset-0 z-50 bg-foreground/20 transition-opacity duration-(--duration-base) ease-linear data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:opacity-0 motion-reduce:duration-(--duration-fast) motion-reduce:data-ending-style:duration-(--duration-fast) lg:hidden"
        />
        <DialogPrimitive.Popup
          data-slot="side-panel"
          className={cn(
            "fixed inset-0 z-50 flex flex-col bg-popover text-popover-foreground shadow-popover outline-none sm:start-auto sm:w-96 sm:rounded-s-popover lg:static lg:z-auto lg:h-full",
            "transition-[opacity,translate] duration-(--duration-base) ease-enter data-ending-style:translate-x-full data-ending-style:opacity-0 data-ending-style:duration-150 data-ending-style:ease-exit data-starting-style:translate-x-full data-starting-style:opacity-0",
            "motion-reduce:duration-(--duration-fast) motion-reduce:data-ending-style:translate-x-0 motion-reduce:data-ending-style:duration-(--duration-fast) motion-reduce:data-starting-style:translate-x-0 lg:data-ending-style:translate-x-0 lg:data-starting-style:translate-x-0",
          )}
        >
          <header className="flex items-center gap-1 p-3">
            {onBack
              ? (
                  <Button variant="ghost" size="icon" onClick={onBack}>
                    <Icon icon={ArrowLeft01Icon} />
                    <span className="sr-only">Back to the board menu</span>
                  </Button>
                )
              : <span className="w-3" />}
            <DialogTitle className="min-w-0 flex-1 truncate">{title}</DialogTitle>
            <DialogPrimitive.Close render={<Button variant="ghost" size="icon" />}>
              <Icon icon={Cancel01Icon} />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          </header>
          {children}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
