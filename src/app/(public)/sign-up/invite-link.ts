import { useFragmentParam } from "@/hooks/use-fragment-param"

const FORM_PARAM = "with"

const PASSWORD_FORM = "password"

export function invitedPasswordHref(invitedEmail: string): string {
  return `/sign-up#${new URLSearchParams({ email: invitedEmail, [FORM_PARAM]: PASSWORD_FORM })}`
}

export function useInviteLink(): { invitedEmail: string | null, opensPasswordForm: boolean } {
  const invitedEmail = useFragmentParam("email")
  const form = useFragmentParam(FORM_PARAM)
  return { invitedEmail, opensPasswordForm: form === PASSWORD_FORM }
}
