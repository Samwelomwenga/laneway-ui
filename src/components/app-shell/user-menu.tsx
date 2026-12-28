"use client"

import { LegalDocument01Icon, Logout03Icon, Settings01Icon, Shield01Icon } from "@hugeicons/core-free-icons"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { useState } from "react"
import { ApiErrorNotice } from "@/components/api-error-notice"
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
import { Skeleton } from "@/components/ui/skeleton"
import { profileQueries } from "@/hooks/use-profile"
import { fullName } from "@/lib/api/profile"

type MenuUser = { id: string, fullName: string, email: string, pictureUrl: string | null }

export function UserMenuSkeleton() {
  return (
    <div role="status" aria-label="Loading your name" className="flex w-full items-center gap-2.5 p-1.5">
      <Skeleton className="size-8 shrink-0 rounded-chip" />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-3 w-4/5" />
      </span>
    </div>
  )
}

export function SignedInUserMenu() {
  const profile = useQuery(profileQueries.me())
  if (profile.isPending) {
    return <UserMenuSkeleton />
  }
  if (profile.isError) {
    return <ApiErrorNotice state={profile.error} onRetry={() => void profile.refetch()} />
  }
  return (
    <UserMenu user={{
      id: profile.data.id,
      fullName: fullName(profile.data),
      email: profile.data.email,
      pictureUrl: profile.data.profilePictureUrl,
    }}
    />
  )
}

function UserMenu({ user }: Readonly<{ user: MenuUser }>) {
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
          <DropdownMenuLinkItem render={<Link href="/terms" />} onClick={() => setOpenMobile(false)}>
            <Icon icon={LegalDocument01Icon} />
            Terms of Service
          </DropdownMenuLinkItem>
          <DropdownMenuLinkItem render={<Link href="/privacy" />} onClick={() => setOpenMobile(false)}>
            <Icon icon={Shield01Icon} />
            Privacy policy
          </DropdownMenuLinkItem>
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
