'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { ChatAction, ChatProduct, OrderDraft, OrderPreview } from '@/modules/ai'
import { Icon } from '@/ui/icon'
import { added } from './cart-buttons'
import { openCart, useCart } from './cart-store'
import { ChatOrder, type ChatOrderLabels } from './chat-order'

type Turn = {
  role: 'user' | 'assistant'
  text: string
  products?: ChatProduct[]
  order?: { draft: OrderDraft; preview: OrderPreview }
  error?: boolean
}

export type ChatLabels = {
  title: string
  hello: string
  placeholder: string
  send: string
  close: string
  typing: string
  refused: string
  orderNow: string
  choose: string
  person: string
  chips: string[]
  order: ChatOrderLabels
}

const KEY = 'rlc-chat'
/** The help bubble's "Ask us" link opens the chat with this hash. */
export const CHAT_HASH = '#ask'

const load = (): Turn[] => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as Turn[]
  } catch {
    return []
  }
}

/** I1: the shop assistant — streamed replies, product cards, cart and checkout hand-offs. */
export const ShopChat = ({
  labels,
  handoff,
}: {
  labels: ChatLabels
  /** The shop's own channels (WhatsApp, Messenger, call) for a human. */
  handoff: { href: string; label: string }[]
}) => {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const lines = useCart()
  const log = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Opened by the help bubble's link; the chat so far comes back from this tab's storage.
    const sync = () => {
      if (location.hash !== CHAT_HASH) return
      setTurns(load())
      setOpen(true)
    }
    sync()
    // Lives in the layout, which never unmounts: the listener needs no cleanup.
    addEventListener('hashchange', sync)
  }, [])
  useEffect(() => {
    if (!open) return
    sessionStorage.setItem(KEY, JSON.stringify(turns))
    log.current!.lastElementChild!.scrollIntoView({ block: 'end' })
  }, [open, turns])

  const act = (a: ChatAction, reply: Turn) => {
    if (a.type === 'products') reply.products = a.items
    else if (a.type === 'order') reply.order = { draft: a.draft, preview: a.preview }
    else if (a.type === 'cart') {
      added({ ...a.item, productId: a.item.id, variantId: null }, a.qty)
      openCart()
    } else router.push('/checkout')
  }

  const ask = async (text: string) => {
    const history = [...turns.filter((x) => !x.error), { role: 'user' as const, text }]
    setTurns([...turns, { role: 'user', text }, { role: 'assistant', text: '' }])
    setBusy(true)
    const reply: Turn = { role: 'assistant', text: '' }
    const show = () => setTurns([...turns, { role: 'user', text }, { ...reply }])
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        history: history.map(({ role, text: t }) => ({ role, text: t })),
        cart: lines.map((l) => ({
          productId: l.productId,
          variantId: l.variantId,
          quantity: l.qty,
        })),
      }),
    })
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = ''
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      buffer += r.value
      const lines = buffer.split('\n')
      buffer = lines.pop()!
      for (const line of lines) {
        const m = JSON.parse(line) as
          | { t: 'text'; d: string }
          | { t: 'done'; actions: ChatAction[]; refused: boolean }
          | { t: 'error'; message: string }
        if (m.t === 'text') reply.text += m.d
        else if (m.t === 'error') Object.assign(reply, { text: m.message, error: true })
        else if (m.refused) reply.text = labels.refused
        else for (const a of m.actions) act(a, reply)
        show()
      }
    }
    setBusy(false)
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const input = e.currentTarget.elements.namedItem('q') as HTMLInputElement
    const text = input.value.trim()
    // A disabled Send button already blocks Enter while a reply is coming.
    if (!text) return
    input.value = ''
    void ask(text)
  }

  if (!open) return null
  return (
    <section
      role="dialog"
      aria-label={labels.title}
      className="fixed inset-x-2 bottom-2 z-40 flex max-h-[80dvh] flex-col rounded-card border border-line bg-surface text-text shadow-2xl sm:left-auto sm:right-4 sm:w-96"
    >
      <div className="flex items-center gap-2 border-b border-line p-3">
        <Icon name="chat" size={20} />
        <h2 className="flex-1 font-semibold">{labels.title}</h2>
        <button
          type="button"
          aria-label={labels.close}
          onClick={() => (setOpen(false), history.replaceState(null, '', location.pathname))}
          className="inline-flex size-11 items-center justify-center rounded-full"
        >
          <Icon name="x" size={18} />
        </button>
      </div>
      <div
        ref={log}
        role="log"
        aria-live="polite"
        className="flex flex-1 flex-col gap-3 overflow-y-auto p-3"
      >
        <p className="max-w-[85%] rounded-card bg-soft p-3 text-sm">{labels.hello}</p>
        {turns.map((m, i) => (
          <div
            key={i}
            data-role={m.role}
            className="flex max-w-[85%] flex-col gap-2 data-[role=user]:self-end"
          >
            <p
              role={m.error ? 'alert' : undefined}
              className={
                m.role === 'user'
                  ? 'rounded-card bg-button p-3 text-sm text-button-text'
                  : 'rounded-card bg-soft p-3 text-sm'
              }
            >
              {m.text || labels.typing}
            </p>
            {m.order && (
              <ChatOrder
                draft={m.order.draft}
                preview={m.order.preview}
                lines={lines}
                labels={labels.order}
              />
            )}
            {m.products?.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2 rounded-card border border-line p-2 text-sm"
              >
                <Link href={`/p/${p.slug}`} className="flex-1 font-semibold underline">
                  {p.name} · {p.priceText}
                </Link>
                {p.plain ? (
                  <button
                    type="button"
                    onClick={() => (
                      added({ ...p, productId: p.id, variantId: null }, 1),
                      router.push('/checkout')
                    )}
                    className="min-h-11 rounded-control bg-button px-3 font-semibold text-button-text"
                  >
                    {labels.orderNow}
                  </button>
                ) : (
                  <Link
                    href={`/p/${p.slug}`}
                    className="min-h-11 content-center rounded-control border border-line px-3 font-semibold"
                  >
                    {labels.choose}
                  </Link>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
      {turns.length === 0 && (
        <ul className="flex flex-wrap gap-2 px-3 pb-2">
          {labels.chips.map((c) => (
            <li key={c}>
              <button
                type="button"
                onClick={() => void ask(c)}
                className="min-h-11 rounded-full border border-line px-3 text-sm"
              >
                {c}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
        <label htmlFor="shop-chat-q" className="sr-only">
          {labels.placeholder}
        </label>
        <input
          id="shop-chat-q"
          name="q"
          maxLength={2000}
          autoComplete="off"
          placeholder={labels.placeholder}
          className="min-h-11 flex-1 rounded-control border border-line bg-surface px-3"
        />
        <button
          disabled={busy}
          className="min-h-11 rounded-control bg-button px-4 font-semibold text-button-text disabled:opacity-60"
        >
          {labels.send}
        </button>
      </form>
      {handoff.map((h) => (
        <a
          key={h.href}
          href={h.href}
          className="px-3 pb-3 text-center text-sm font-semibold underline"
        >
          {labels.person} — {h.label}
        </a>
      ))}
    </section>
  )
}
