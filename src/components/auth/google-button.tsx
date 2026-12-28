import type { ComponentProps } from "react"
import Google from "@thesvg/react/google"
import { Button } from "@/components/ui/button"
import { rememberGoogleStart } from "@/lib/auth/google-start"
import { cn } from "@/lib/utils"

type GoogleButtonProps = Readonly<{
  returnTo: string
  label?: string
  className?: string
  onClick?: () => void
}>

export const googleButtonClassName = "border border-border bg-card"

type GoogleStartLinkProps = ComponentProps<"a"> & { returnTo: string }

/** A plain link, because laneway-api answers with a redirect to Google that only a full page load can follow. */
export function GoogleStartLink({ returnTo, onClick, children, ...props }: Readonly<GoogleStartLinkProps>) {
  return (
    <a
      {...props}
      href={`/api/v1/auth/google/start?${new URLSearchParams({ returnTo })}`}
      onClick={(event) => {
        rememberGoogleStart()
        onClick?.(event)
      }}
    >
      {children}
    </a>
  )
}

export function GoogleButton({ returnTo, label = "Continue with Google", className, onClick }: GoogleButtonProps) {
  return (
    <Button
      variant="secondary"
      className={cn("w-full", googleButtonClassName, className)}
      nativeButton={false}
      render={(
        <GoogleStartLink returnTo={returnTo} onClick={onClick}>
          <GoogleMark />
          {label}
        </GoogleStartLink>
      )}
    />
  )
}

type ConfirmWithGoogleButtonProps = Readonly<{
  isPending: boolean
  disabled?: boolean
  className?: string
  onClick: () => void
}>

export function ConfirmWithGoogleButton({ isPending, disabled = false, className, onClick }: ConfirmWithGoogleButtonProps) {
  return (
    <Button
      variant="secondary"
      className={cn(googleButtonClassName, className)}
      disabled={isPending || disabled}
      onClick={onClick}
    >
      <GoogleMark />
      {isPending
        ? "Opening Google…"
        : "Confirm with Google"}
    </Button>
  )
}

export function GoogleMark() {
  return <Google className="size-4 shrink-0" aria-hidden />
}
