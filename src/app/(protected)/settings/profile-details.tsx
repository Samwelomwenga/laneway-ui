import type { Profile } from "@/types/api/user"
import { useRef } from "react"
import { MemberAvatar } from "@/components/members/member-avatar"
import { Button } from "@/components/ui/button"
import { useRemovePhoto } from "@/hooks/use-profile"
import { fullName } from "@/lib/api/profile"

export function ProfileDetails({ profile }: Readonly<{ profile: Profile }>) {
  const listRef = useRef<HTMLDListElement>(null)
  const removePhoto = useRemovePhoto()
  const { id, username, email, profilePictureUrl } = profile
  const name = fullName(profile)

  return (
    <dl ref={listRef} tabIndex={-1} className="flex flex-col gap-form-gap outline-none">
      {profilePictureUrl !== null && (
        <Detail term="Photo">
          <span className="mt-1 flex items-center gap-3">
            <MemberAvatar member={{ id, fullName: name, pictureUrl: profilePictureUrl }} />
            <Button
              variant="link"
              size="inline"
              disabled={removePhoto.isPending}
              onClick={() => removePhoto.mutate({ removedUrl: profilePictureUrl }, {
                onSuccess: () => listRef.current?.focus(),
              })}
            >
              {removePhoto.isPending
                ? "Removing…"
                : "Remove photo"}
            </Button>
          </span>
        </Detail>
      )}
      <Detail term="Name">{name}</Detail>
      <Detail term="Username">{username}</Detail>
      <Detail term="Email">{email}</Detail>
    </dl>
  )
}

function Detail({ term, children }: Readonly<{ term: string, children: React.ReactNode }>) {
  return (
    <div>
      <dt className="text-meta text-muted-foreground">{term}</dt>
      <dd className="text-body break-words">{children}</dd>
    </div>
  )
}
