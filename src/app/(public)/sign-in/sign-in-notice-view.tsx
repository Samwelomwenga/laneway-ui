import type { SignInNoticeCopy } from "@/lib/auth/sign-in-notice"
import { Notice } from "@/components/auth/notice"

export function SignInNoticeView({ notice }: Readonly<{ notice: SignInNoticeCopy }>) {
  return (
    <Notice className="mt-section-gap">
      <p className="text-card-title">{notice.title}</p>
      <p className="mt-1 text-muted-foreground">{notice.body}</p>
      {notice.lost && (
        <div className="mt-3">
          <p>{notice.lost.heading}</p>
          <ul className="mt-1 list-disc ps-5 text-muted-foreground">
            {notice.lost.descriptions.map(description => <li key={description}>{description}</li>)}
          </ul>
        </div>
      )}
    </Notice>
  )
}
