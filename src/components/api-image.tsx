"use client"

import type { ImageProps } from "next/image"
import Image from "next/image"
import { createContext, use, useState } from "react"
import { contentUrl, refreshAttachmentAccess } from "@/lib/api/attachments"
import { cn } from "@/lib/utils"

type ApiImageProps = Omit<ImageProps, "src" | "alt" | "unoptimized" | "loading" | "onError"> & {
  attachmentId: string
  alt: string
  fallback?: React.ReactNode
}

export const ContentUrlContext = createContext(contentUrl)

export function ApiImage(props: Readonly<ApiImageProps>) {
  return <Attempts key={props.attachmentId} {...props} />
}

function Attempts({ attachmentId, alt, fallback, className, ...image }: Readonly<ApiImageProps>) {
  const urlFor = use(ContentUrlContext)
  const [attempt, setAttempt] = useState<"first" | "refreshing" | "retry" | "failed">("first")

  if (attempt === "failed")
    return <>{fallback}</>

  return (
    <Image
      {...image}
      // The browser sends the access cookie and follows the redirect to a signed URL. Next's optimizer would fetch without the cookie.
      src={attempt === "retry"
        ? `${urlFor(attachmentId)}?r=1`
        : urlFor(attachmentId)}
      alt={alt}
      className={cn(className, attempt === "refreshing" && "invisible")}
      unoptimized
      loading="lazy"
      onError={() => {
        if (attempt !== "first") {
          setAttempt("failed")
          return
        }
        setAttempt("refreshing")
        refreshAttachmentAccess(attachmentId).then(
          () => setAttempt("retry"),
          () => setAttempt("failed"),
        )
      }}
    />
  )
}
