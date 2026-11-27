"use client"

import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons"
import { useState } from "react"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type PasswordInputProps = Omit<React.ComponentProps<typeof Input>, "type">

export function PasswordInput({ className, ...props }: Readonly<PasswordInputProps>) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <Input
        {...props}
        type={shown
          ? "text"
          : "password"}
        className={cn("pr-11", className)}
      />
      <div className="absolute inset-y-0 right-1 flex items-center">
        <Button
          variant="ghost"
          size="icon"
          type="button"
          aria-pressed={shown}
          aria-label="Show password"
          onClick={() => setShown(!shown)}
        >
          <Icon icon={shown
            ? ViewOffSlashIcon
            : ViewIcon}
          />
        </Button>
      </div>
    </div>
  )
}
