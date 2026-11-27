import { getImageProps } from "next/image"
import { cn } from "@/lib/utils"

export const MASCOT_SIZES = {
  hero: {
    className: "size-[min(8rem,30svh)] sm:size-[min(12rem,30svh)]",
    sizes: "(min-width: 40rem) 12rem, 8rem",
    widths: [384, 768],
  },
  small: {
    className: "size-30",
    sizes: "7.5rem",
    widths: [384, 768],
  },
  panel: {
    className: "aspect-square h-auto max-h-full w-[min(28rem,50svh)]",
    sizes: "min(28rem, 50svh)",
    widths: [384, 768, 1024],
  },
} as const

export type MascotSize = keyof typeof MASCOT_SIZES

export type MascotBoxProps = Readonly<{ size: MascotSize, className?: string }>

export function MascotStill({ file, size, className }: MascotBoxProps & Readonly<{ file: string }>) {
  const { className: boxClassName, sizes, widths } = MASCOT_SIZES[size]
  const largest = Math.max(...widths)
  const { props: { src, ...props } } = getImageProps({
    src: `/mascot/${largest}/${file}`,
    alt: "",
    width: largest,
    height: largest,
    unoptimized: true,
    loading: "eager",
  })
  return (
    // eslint-disable-next-line next/no-img-element -- next/image builds srcset widths from its own size list and drops a srcSet prop, so it can't point each width at its own folder.
    <img
      {...props}
      alt=""
      aria-hidden
      srcSet={widths.map(width => `/mascot/${width}/${file} ${width}w`).join(", ")}
      sizes={sizes}
      className={cn(boxClassName, className)}
      src={src}
    />
  )
}
