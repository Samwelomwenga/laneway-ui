import { ThemeRadioGroup } from "@/components/theme-choices"
import { fullName, requireSession } from "@/lib/auth/session"

type PaneProps = Readonly<{ path: string }>

function PaneHeading({ title, description }: Readonly<{ title: string, description: string }>) {
  return (
    <div className="mb-6">
      <h2 className="text-title">{title}</h2>
      <p className="mt-1 max-w-[68ch] text-body text-muted-foreground">{description}</p>
    </div>
  )
}

export async function ProfilePane({ path }: PaneProps) {
  const profile = await requireSession(path)
  const rows = [
    {
      term: "Name",
      detail: fullName(profile),
    },
    { term: "Username", detail: profile.username },
    { term: "Email", detail: profile.email },
  ]

  return (
    <>
      <PaneHeading title="Profile" description="Your name, your username, and the email you sign in with." />
      <dl className="flex flex-col gap-form-gap">
        {rows.map(row => (
          <div key={row.term}>
            <dt className="text-meta text-muted-foreground">{row.term}</dt>
            <dd className="text-body break-words">{row.detail}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

export async function AppearancePane({ path }: PaneProps) {
  await requireSession(path)
  return (
    <>
      <PaneHeading title="Appearance" description="How Laneway looks on this device." />
      <ThemeRadioGroup />
    </>
  )
}
