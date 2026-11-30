"use client"

import { Menu as MenuPrimitive } from "@base-ui/react/menu"
import { Tick02Icon } from "@hugeicons/core-free-icons"
import { Icon } from "@/components/icon"
import { cn } from "@/lib/utils"

export const MENU_POPUP_CLASS = "z-50 max-h-(--available-height) min-w-32 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-popover bg-popover p-1.5 text-popover-foreground shadow-popover duration-(--duration-fast) ease-enter outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 motion-reduce:data-open:zoom-in-100 data-closed:animate-out data-closed:overflow-hidden data-closed:ease-exit data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:data-closed:zoom-out-100"

function DropdownMenu(props: Readonly<MenuPrimitive.Root.Props>) {
  return <MenuPrimitive.Root data-slot="dropdown-menu" {...props} />
}

function DropdownMenuTrigger(props: Readonly<MenuPrimitive.Trigger.Props>) {
  return <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />
}

function DropdownMenuContent({
  align = "start",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  className,
  ...props
}: Readonly<
  MenuPrimitive.Popup.Props
  & Pick<MenuPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset">
>) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        className="isolate z-50 outline-none"
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
      >
        <MenuPrimitive.Popup
          data-slot="dropdown-menu-content"
          className={cn(
            MENU_POPUP_CLASS,
            className,
          )}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  )
}

const ITEM_CLASS = "relative flex min-h-control-sm cursor-default items-center gap-1.5 rounded-[calc(var(--radius-popover)-0.375rem)] px-2.5 py-1 text-card-title outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0"

function DropdownMenuItem({ className, ...props }: Readonly<MenuPrimitive.Item.Props>) {
  return <MenuPrimitive.Item data-slot="dropdown-menu-item" className={cn(ITEM_CLASS, className)} {...props} />
}

function DropdownMenuLinkItem({ className, ...props }: Readonly<MenuPrimitive.LinkItem.Props>) {
  return <MenuPrimitive.LinkItem data-slot="dropdown-menu-link-item" className={cn(ITEM_CLASS, className)} {...props} />
}

function DropdownMenuGroup(props: Readonly<MenuPrimitive.Group.Props>) {
  return <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />
}

function DropdownMenuGroupLabel({ className, ...props }: Readonly<MenuPrimitive.GroupLabel.Props>) {
  return (
    <MenuPrimitive.GroupLabel
      data-slot="dropdown-menu-group-label"
      className={cn("px-2.5 pt-1 pb-0.5 text-meta text-muted-foreground", className)}
      {...props}
    />
  )
}

function DropdownMenuRadioGroup(props: Readonly<MenuPrimitive.RadioGroup.Props>) {
  return <MenuPrimitive.RadioGroup data-slot="dropdown-menu-radio-group" {...props} />
}

function DropdownMenuRadioItem({ className, children, ...props }: Readonly<MenuPrimitive.RadioItem.Props>) {
  return (
    <MenuPrimitive.RadioItem data-slot="dropdown-menu-radio-item" className={cn(ITEM_CLASS, "pe-8", className)} {...props}>
      {children}
      <MenuPrimitive.RadioItemIndicator className="absolute end-2.5 flex items-center">
        <Icon icon={Tick02Icon} />
      </MenuPrimitive.RadioItemIndicator>
    </MenuPrimitive.RadioItem>
  )
}

function DropdownMenuSeparator({ className, ...props }: Readonly<MenuPrimitive.Separator.Props>) {
  return <MenuPrimitive.Separator data-slot="dropdown-menu-separator" className={cn("-mx-1.5 my-1.5 h-px bg-border", className)} {...props} />
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuGroupLabel,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
}
