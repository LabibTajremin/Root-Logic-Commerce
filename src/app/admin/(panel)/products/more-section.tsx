'use client'

import { useRef, type ReactNode } from 'react'
import { Icon } from '@/ui/icon'

/** Optional fields, folded away. Opens itself when a field inside stops the form from saving. */
export const MoreSection = ({
  title,
  hint,
  children,
}: {
  title: string
  hint: string
  children: ReactNode
}) => {
  const box = useRef<HTMLDetailsElement>(null)
  return (
    <details
      ref={box}
      data-more
      onInvalidCapture={() => (box.current!.open = true)}
      className="group rounded-card border border-line bg-surface"
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
        <span className="flex flex-1 flex-col">
          <span className="font-semibold">{title}</span>
          <span className="text-xs text-muted">{hint}</span>
        </span>
        <Icon
          name="chevronRight"
          size={18}
          className="text-muted transition-transform group-open:rotate-90"
        />
      </summary>
      <div className="flex flex-col gap-4 border-t border-line p-5">{children}</div>
    </details>
  )
}
