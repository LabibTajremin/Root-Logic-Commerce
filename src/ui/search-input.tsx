'use client'

import { useRef, useState, type InputHTMLAttributes } from 'react'
import { Icon } from './icon'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'defaultValue'> & {
  clearLabel: string
  /** Controlled mode (e.g. the ⌘K palette); otherwise it keeps its own text inside a GET form. */
  value?: string
  defaultValue?: string
  onValueChange?: (v: string) => void
  wrapperClassName?: string
}

/** Search field with a leading magnifier and a ✕ that empties it. */
export const SearchInput = ({
  clearLabel,
  value,
  defaultValue = '',
  onValueChange,
  wrapperClassName = '',
  className = '',
  ...rest
}: Props) => {
  const ref = useRef<HTMLInputElement>(null)
  const [own, setOwn] = useState(defaultValue)
  const text = value ?? own
  const change = (v: string) => {
    setOwn(v)
    onValueChange?.(v)
  }
  const clear = () => {
    const input = ref.current as HTMLInputElement
    change('')
    input.value = ''
    // The page is already filtered by this text: re-run the search so the full list comes back.
    if (value === undefined && defaultValue) (input.form as HTMLFormElement).requestSubmit()
    input.focus()
  }
  return (
    <div className={`relative flex items-center ${wrapperClassName}`}>
      <span className="pointer-events-none absolute left-3 flex text-muted">
        <Icon name="search" size={18} />
      </span>
      <input
        ref={ref}
        type="search"
        value={text}
        onChange={(e) => change(e.target.value)}
        className={`w-full min-w-0 pl-10 pr-11 [&::-webkit-search-cancel-button]:appearance-none ${className}`}
        {...rest}
      />
      {text && (
        <button
          type="button"
          onClick={clear}
          aria-label={clearLabel}
          className="absolute right-1 flex size-9 items-center justify-center rounded-control text-muted hover:bg-soft hover:text-text"
        >
          <Icon name="x" size={16} />
        </button>
      )}
    </div>
  )
}
