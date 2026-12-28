"use client"

import type { GoogleSignUpPrefill } from "@/types/api/auth"
import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { AgreeAndSubmit } from "@/app/(public)/sign-up/agree-and-submit"
import { googleSignUpFailure } from "@/app/(public)/sign-up/google/google-sign-up-failure"
import { StartAgain } from "@/app/(public)/sign-up/google/start-again"
import { signUpDetails } from "@/app/(public)/sign-up/sign-up-details"
import { SignUpResult } from "@/app/(public)/sign-up/sign-up-result"
import { UsernameField } from "@/app/(public)/sign-up/username-field"
import { GoogleStartLink } from "@/components/auth/google-button"
import { Notice } from "@/components/auth/notice"
import { TextField } from "@/components/auth/text-field"
import { MemberAvatar } from "@/components/members/member-avatar"
import { Button, linkClassName } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useFinishGoogleSignUp } from "@/hooks/use-auth"
import { isReplacedGoogleSignUp } from "@/lib/api/errors"
import { newUserSchema } from "@/lib/auth-schemas"
import { focusOnMount } from "@/lib/utils"

type AlmostDoneProps = Readonly<{
  prefill: GoogleSignUpPrefill & { username: string }
  isInvited: boolean
}>

export function AlmostDone({ prefill, isInvited }: AlmostDoneProps) {
  const finish = useFinishGoogleSignUp(prefill)
  const isReplaced = isReplacedGoogleSignUp(finish.error)
  const failure = finish.error === null || isReplaced
    ? null
    : googleSignUpFailure(finish.error)
  if (failure?.status === "dead") {
    return <StartAgain reason={failure.reason} returnTo={prefill.returnTo} />
  }
  return (
    <AlmostDoneForm
      key={prefill.email}
      prefill={prefill}
      isInvited={isInvited}
      finish={finish}
      failure={failure}
      isReplaced={isReplaced}
    />
  )
}

type AlmostDoneFormProps = AlmostDoneProps & Readonly<{
  finish: ReturnType<typeof useFinishGoogleSignUp>
  failure: Exclude<ReturnType<typeof googleSignUpFailure>, { status: "dead" }> | null
  isReplaced: boolean
}>

function AlmostDoneForm({ prefill, isInvited, finish, failure, isReplaced }: AlmostDoneFormProps) {
  const [keepPhoto, setKeepPhoto] = useState(true)
  const form = useForm({
    resolver: zodResolver(newUserSchema),
    defaultValues: {
      firstName: prefill.firstName ?? "",
      lastName: prefill.lastName ?? "",
      username: prefill.username,
      termsAccepted: false,
      ageConfirmed: false,
    },
  })

  return (
    <>
      <h1 ref={focusOnMount} tabIndex={-1} className="text-display text-balance outline-none">Almost done</h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">
        Continuing as
        {" "}
        <strong className="font-semibold break-words text-foreground">{prefill.email}</strong>
      </p>
      {prefill.photoUrl !== null && (
        <GooglePhoto
          prefill={prefill}
          url={prefill.photoUrl}
          kept={keepPhoto}
          onKeptChange={setKeepPhoto}
        />
      )}
      {!prefill.emailTrusted && (
        <Notice className="mt-section-gap">
          We'll email this address a link to confirm it's yours.
          {" "}
          {isInvited
            ? "Your invite goes through once you open it."
            : "You can sign in once you open it."}
        </Notice>
      )}
      {isReplaced && (
        <Notice className="mt-section-gap">
          You picked this Google account in another tab, so we switched to it. Check your details, then sign up.
        </Notice>
      )}
      {failure !== null && <SignUpResult failure={failure} submittedAt={finish.submittedAt} />}
      <FormProvider {...form}>
        <form
          noValidate
          method="post"
          className="mt-section-gap"
          onSubmit={(event) => {
            void form.handleSubmit(({ termsAccepted: _, ...values }) => {
              finish.mutate({
                email: prefill.email,
                ...values,
                ...signUpDetails(),
                keepPhoto,
              }, {
                onError: (error) => {
                  const refusal = googleSignUpFailure(error)
                  if (refusal.status === "staleTerms") {
                    location.reload()
                  }
                  if (refusal.status === "rejected" && refusal.errors.username !== undefined) {
                    form.setError("username", { type: "server", message: refusal.errors.username })
                  }
                },
              })
            })(event)
          }}
        >
          <FieldGroup>
            <div className="grid grid-cols-2 gap-3">
              <TextField name="firstName" label="First name" autoComplete="given-name" maxLength={50} />
              <TextField name="lastName" label="Last name" autoComplete="family-name" maxLength={50} />
            </div>
            <UsernameField />
            <AgreeAndSubmit busy={finish.isPending || finish.isSuccess} />
          </FieldGroup>
        </form>
      </FormProvider>
      <p className="mt-section-gap text-center text-meta text-muted-foreground">
        Not the right Google account?
        {" "}
        <GoogleStartLink className={linkClassName} returnTo={prefill.returnTo}>Pick another</GoogleStartLink>
      </p>
    </>
  )
}

type GooglePhotoProps = Readonly<{
  prefill: GoogleSignUpPrefill
  url: string
  kept: boolean
  onKeptChange: (kept: boolean) => void
}>

function GooglePhoto({ prefill, url, kept, onKeptChange }: GooglePhotoProps) {
  const member = {
    id: prefill.email,
    fullName: `${prefill.firstName ?? prefill.email} ${prefill.lastName ?? ""}`,
  }
  return (
    <div className="mt-3 flex items-center gap-3 text-meta">
      <MemberAvatar
        member={kept
          ? { ...member, pictureUrl: url }
          : member}
      />
      <Button variant="link" size="inline" onClick={() => onKeptChange(!kept)}>
        {kept
          ? "Remove photo"
          : "Use my Google photo"}
      </Button>
    </div>
  )
}
