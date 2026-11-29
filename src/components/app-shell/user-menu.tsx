"use client"

import { Logout03Icon, Settings01Icon } from "@hugeicons/core-free-icons"
import Link from "next/link"
import { useState } from "react"
import { SignOutDialog } from "@/components/app-shell/sign-out-dialog"
import { Icon } from "@/components/icon"
import { MemberAvatar } from "@/components/members/member-avatar"
import { ThemeMenuGroup } from "@/components/theme-choices"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useSidebar } from "@/components/ui/sidebar"

export type MenuUser = { id: string, fullName: string, email: string }

export function UserMenu({ user }: Readonly<{ user: MenuUser }>) {
  const { setOpenMobile } = useSidebar()
  const [confirming, setConfirming] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={(
            <button
              type="button"
              className="flex w-full items-center gap-2.5 rounded-control p-1.5 outline-none hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring data-popup-open:bg-accent"
            />
          )}
        >
          <MemberAvatar member={user} />
          <span className="flex min-w-0 flex-col text-start">
            <span className="truncate text-card-title">{user.fullName}</span>
            <span className="truncate text-meta text-muted-foreground">{user.email}</span>
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-(--anchor-width) min-w-60">
          <DropdownMenuLinkItem render={<Link href="/settings" />} onClick={() => setOpenMobile(false)}>
            <Icon icon={Settings01Icon} />
            Settings
          </DropdownMenuLinkItem>
          <DropdownMenuSeparator />
          <ThemeMenuGroup />
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setConfirming(true)}>
            <Icon icon={Logout03Icon} />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <SignOutDialog open={confirming} onOpenChange={setConfirming} />
    </>
  )
}
