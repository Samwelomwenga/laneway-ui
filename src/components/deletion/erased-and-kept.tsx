const ERASED = [
  "Your name, username, email, phone, bio, location, and picture",
  "Your password",
  "Your memberships in workspaces and boards",
  "Workspaces where you're the only member, with their boards",
  "Your name in board activity, which becomes \"Deleted user\"",
]

const KEPT = [
  "Cards, comments, checklists, and files you added to shared boards, shown as \"Deleted user\"",
  "Names typed into cards or comments, by you or anyone else",
  "Sign-in records and logs, for up to 30 days",
  "Backups and the activity history of deleted boards, for up to 90 days",
]

export function ErasedAndKept() {
  return (
    <div className="flex flex-col gap-4">
      <Items id="erased" heading="Erased" items={ERASED} />
      <Items id="kept" heading="Kept" items={KEPT} />
    </div>
  )
}

function Items({ id, heading, items }: Readonly<{ id: string, heading: string, items: readonly string[] }>) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-heading">{heading}</h2>
      <ul className="mt-1 flex list-disc flex-col gap-1 ps-5 text-body text-muted-foreground">
        {items.map(item => <li key={item}>{item}</li>)}
      </ul>
    </section>
  )
}
