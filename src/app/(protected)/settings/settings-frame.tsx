"use client"

import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Delete02Icon,
  LaptopIcon,
  LockPasswordIcon,
  Mail01Icon,
  PaintBoardIcon,
  UserCircleIcon,
} from "@hugeicons/core-free-icons"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const GROUPS = [
  {
    name: "You",
    sections: [
      { href: "/settings/profile", label: "Profile", icon: UserCircleIcon },
      { href: "/settings/appearance", label: "Appearance", icon: PaintBoardIcon },
    ],
  },
  {
    name: "Sign-in and security",
    sections: [
      { href: "/settings/email", label: "Email", icon: Mail01Icon },
      { href: "/settings/password", label: "Password and Google", icon: LockPasswordIcon },
      { href: "/settings/sessions", label: "Sessions", icon: LaptopIcon },
      { href: "/settings/leave", label: "Leave Laneway", icon: Delete02Icon },
    ],
  },
] as const

/**
 * `/settings` is the list on a phone and Profile beside the nav from 64rem up. A server redirect
 * can't know the viewport, so CSS picks which half shows.
 */
export function SettingsFrame({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname()
  const onIndex = pathname === "/settings"
  const current = onIndex ? "/settings/profile" : pathname

  return (
    <div className="mx-auto flex w-full max-w-240 gap-8 px-4 pt-4 pb-40 sm:px-6">
      <nav aria-label="Settings" className={cn("w-56 shrink-0", onIndex ? "max-lg:w-full" : "max-lg:hidden")}>
        {GROUPS.map(group => (
          <section key={group.name} className="mb-5">
            <h2 className="mb-1 px-3 text-meta text-muted-foreground">{group.name}</h2>
            <ul className="flex flex-col gap-1">
              {group.sections.map(section => (
                <li key={section.href}>
                  <Link
                    href={section.href}
                    aria-current={current === section.href
                      ? "page"
                      : undefined}
                    className="flex h-control w-full items-center gap-2 rounded-control px-3 text-card-title outline-none hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:aria-[current=page]:bg-sidebar-accent lg:aria-[current=page]:text-sidebar-accent-foreground"
                  >
                    <Icon icon={section.icon} size="nav" />
                    <span className="flex-1">{section.label}</span>
                    <Icon icon={ArrowRight01Icon} className="lg:hidden" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      <div className={cn("min-w-0 flex-1", onIndex && "max-lg:hidden")}>
        {!onIndex && (
          <Button variant="ghost" className="-ms-2 mb-2 lg:hidden" nativeButton={false} render={<Link href="/settings" />}>
            <Icon icon={ArrowLeft01Icon} />
            Settings
          </Button>
        )}
        {children}
      </div>
    </div>
  )
}
