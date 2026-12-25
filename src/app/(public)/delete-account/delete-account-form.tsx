"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { FooterButton } from "@/components/auth/footer-link"
import { EmailRequestFailedNotice } from "@/components/auth/form-notices"
import { Notice } from "@/components/auth/notice"
import { TextField } from "@/components/auth/text-field"
import { ErasedAndKept } from "@/components/deletion/erased-and-kept"
import { Button, linkClassName } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useRequestDeleteLink } from "@/hooks/use-auth"
import { requestDeleteLinkSchema } from "@/lib/auth-schemas"
import { LEGAL_CONTACT } from "@/lib/legal/contact"

export function DeleteAccountForm() {
  const [round, setRound] = useState(0)
  return <AskForLink key={round} onTryAgain={() => setRound(current => current + 1)} />
}

function AskForLink({ onTryAgain }: Readonly<{ onTryAgain: () => void }>) {
  const request = useRequestDeleteLink()
  const form = useForm({
    resolver: zodResolver(requestDeleteLinkSchema),
    defaultValues: { email: "" },
  })

  if (request.isSuccess) {
    return <DeleteLinkSent email={request.variables} onTryAgain={onTryAgain} />
  }

  return (
    <>
      <h1 className="text-display text-balance">Delete your Laneway account</h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">Enter the email you signed up with and we'll send it a link. Once you confirm, you have 14 days to change your mind.</p>
      {request.error !== null && <EmailRequestFailedNotice error={request.error} submittedAt={request.submittedAt} />}
      <FormProvider {...form}>
        <form
          noValidate
          method="post"
          className="mt-section-gap"
          onSubmit={(event) => {
            void form.handleSubmit(({ email }) => request.mutate(email))(event)
          }}
        >
          <FieldGroup>
            <TextField name="email" label="Email" type="email" autoComplete="email" />
            <Button type="submit" className="w-full" disabled={request.isPending}>
              {request.isPending
                ? "One moment…"
                : "Send delete link"}
            </Button>
          </FieldGroup>
        </form>
      </FormProvider>
      <details className="mt-section-gap text-body">
        <summary className="cursor-pointer underline underline-offset-4">What deletion removes and what it keeps</summary>
        <div className="mt-4">
          <ErasedAndKept />
        </div>
      </details>
      <p className="mt-section-gap text-meta text-muted-foreground">
        Can't open that inbox anymore? Write to
        {" "}
        <a className={linkClassName} href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>
        .
      </p>
    </>
  )
}

function DeleteLinkSent({ email, onTryAgain }: Readonly<{ email: string, onTryAgain: () => void }>) {
  return (
    <>
      <h1 className="text-display text-balance">Check your email</h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">{`If someone signed up with ${email}, we sent it a link. Open it within an hour to see what gets deleted and confirm.`}</p>
      <Notice className="mt-section-gap">Nothing is deleted until you open the link and confirm.</Notice>
      <div className="mt-section-gap flex flex-col gap-2 text-meta text-muted-foreground">
        <FooterButton onClick={onTryAgain}>Try a different email</FooterButton>
      </div>
    </>
  )
}
