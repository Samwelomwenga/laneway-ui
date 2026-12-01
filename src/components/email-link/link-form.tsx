import type { ReactNode, SubmitEventHandler } from "react"
import type { LinkPhase } from "@/components/email-link/use-link-form"
import { Button } from "@/components/ui/button"

type LinkFormProps = Readonly<{
  phase: LinkPhase
  formError?: string
  onSubmit: SubmitEventHandler<HTMLFormElement>
  button: string
  working: string
  lifetime: string
  children?: ReactNode
}>

export function LinkForm({ phase, formError, onSubmit, button, working, lifetime, children }: LinkFormProps) {
  return (
    <>
      <form noValidate method="post" className="flex w-full flex-col gap-form-gap text-left" onSubmit={onSubmit}>
        <fieldset disabled={phase === "working"} className="contents">
          {children}
        </fieldset>
        {formError !== undefined && <p role="alert" className="text-meta text-destructive">{formError}</p>}
        <Button type="submit" disabled={phase !== "ready"} className="w-full">
          {phase === "working"
            ? `${working}…`
            : button}
        </Button>
      </form>
      <p className="text-meta text-muted-foreground">{lifetime}</p>
    </>
  )
}
