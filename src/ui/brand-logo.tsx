import Image from 'next/image'
import type { ReactNode } from 'react'

/** The owner's logo when uploaded, else the theme's own mark. Alt is empty: the name sits beside it. */
export const BrandLogo = ({ src, fallback }: { src: string | null; fallback: ReactNode }) =>
  src ? (
    <Image
      src={src}
      alt=""
      width={160}
      height={48}
      sizes="160px"
      className="h-10 w-auto max-w-40 object-contain"
    />
  ) : (
    fallback
  )

/**
 * A round badge with the shop's first letter: the mark on invoices and receipts until the
 * owner uploads a logo, so the brand always heads the page.
 */
export const ShopMonogram = ({ name }: { name: string }) => (
  <span
    aria-hidden
    className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-accent font-heading text-2xl text-text"
  >
    {name.trim().charAt(0).toUpperCase()}
  </span>
)
