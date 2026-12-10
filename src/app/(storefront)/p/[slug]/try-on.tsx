'use client'

import Image from 'next/image'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { shrinkImages } from '@/ui/fit-upload'

export type TryOnLabels = {
  open: string
  title: string
  consent: string
  photo: string
  make: string
  wait: string
  result: string
  close: string
}

/**
 * I3: "How will it look on me?" — the shopper agrees, picks a photo and gets an AI preview.
 * The photo goes to the shop for this one picture only; nothing is saved.
 */
export const TryOn = ({ productId, labels }: { productId: string; labels: TryOnLabels }) => {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [image, setImage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    if (!busy) return
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [busy])
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = await shrinkImages(new FormData(e.currentTarget))
    form.set('productId', productId)
    setBusy(true)
    setSeconds(0)
    setError('')
    setImage('')
    const r = (await (await fetch('/api/ai/try-on', { method: 'POST', body: form })).json()) as {
      image?: string
      error?: string
    }
    setBusy(false)
    if (r.error) setError(r.error)
    else setImage(r.image!)
  }
  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current!.showModal()}
        className="min-h-11 w-full rounded-control border border-line px-4 font-semibold"
      >
        {labels.open}
      </button>
      <dialog
        ref={dialog}
        aria-label={labels.title}
        className="m-auto w-full max-w-md rounded-card border border-line bg-surface p-6 text-text backdrop:bg-black/50"
      >
        <form onSubmit={submit} className="flex flex-col gap-4">
          <h2 className="font-heading text-xl">{labels.title}</h2>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="consent" required className="mt-0.5 size-5" />
            {labels.consent}
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {labels.photo}
            <input name="photo" type="file" accept="image/*" capture="user" required />
          </label>
          <button
            disabled={busy}
            className="min-h-11 rounded-control bg-button px-4 font-semibold text-button-text disabled:opacity-60"
          >
            {labels.make}
          </button>
          {busy && (
            <div role="status" className="flex flex-col gap-2 text-sm">
              <p>{labels.wait.replace('{{s}}', String(seconds))}</p>
              <progress
                aria-label={labels.wait.replace('{{s}}', String(seconds))}
                className="w-full"
              />
            </div>
          )}
          {error && (
            <p role="alert" className="rlc-note" data-tone="danger">
              {error}
            </p>
          )}
          {image && (
            <figure className="flex flex-col gap-2">
              {/* A one-off data URL: nothing to optimise or cache. */}
              <Image
                src={image}
                alt={labels.result}
                width={1024}
                height={1024}
                unoptimized
                className="h-auto w-full rounded-card"
              />
              <figcaption className="text-xs font-semibold uppercase text-muted">
                {labels.result}
              </figcaption>
            </figure>
          )}
        </form>
        <form method="dialog">
          <button className="mt-3 min-h-11 w-full rounded-control border border-line font-semibold">
            {labels.close}
          </button>
        </form>
      </dialog>
    </>
  )
}
