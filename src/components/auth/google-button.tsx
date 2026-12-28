import type { ComponentProps } from "react"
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
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  )
}
