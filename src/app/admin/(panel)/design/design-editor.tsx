'use client'

import Link from 'next/link'
import { Fragment, useEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import {
  contrastWarnings,
  brandImageSlots,
  cardShapes,
  fontIds,
  footerStyles,
  switchTheme,
  patternIds,
  patternUrl,
  toCssVars,
  type DeepPartial,
  type Design,
} from '@/modules/site-settings'
import { Icon } from '@/ui/icon'
import { Labelled } from '@/ui/primitives'
import { endThemePreview, previewTheme, publishDesign } from './actions'

type Props = {
  initial: Design
  version: number
  /** Theme id → its name, niche and default fonts/colors/style (applied when the owner switches theme). */
  themes: Record<
    string,
    {
      name: string
      niche: string
      defaults: DeepPartial<Design>
      /** Accent, button and header colours, for the picker. */
      swatches: string[]
      /** Heading and body font ids. */
      fonts: string[]
    }
  >
  labels: Record<string, string>
  /** ⓘ help per control id, rendered on the server. */
  hints: Record<string, ReactNode>
}

const sel = 'min-h-11 w-full rounded-control border border-line bg-surface px-3'

export const DesignEditor = ({ initial, version: v0, themes, labels: L, hints: H }: Props) => {
  const [d, setD] = useState(initial)
  // What visitors see now; a different d.themeId is only a preview.
  const [live, setLive] = useState(initial)
  const [version, setVersion] = useState(v0)
  // A logo or announcement saved on this page bumps the stored version: adopt it and the new images,
  // keeping the owner's unsaved edits, so the next Publish doesn't hit a false conflict.
  useEffect(() => {
    if (v0 <= version) return
    setVersion(v0)
    // Parts saved by the forms beside the editor (logos, announcement) come from the server.
    setD((x) => ({
      ...x,
      announcement: initial.announcement,
      heroSlider: initial.heroSlider,
      brand: {
        ...x.brand,
        ...Object.fromEntries(brandImageSlots.map((s) => [s, initial.brand[s]])),
      },
    }))
  }, [v0, version, initial])
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile')
  const [msg, setMsg] = useState('')
  const [reloads, setReloads] = useState(0)
  const [pending, start] = useTransition()
  const frame = useRef<HTMLIFrameElement>(null)
  const css = toCssVars(d)
  const warnings = contrastWarnings(d)

  // Same-origin preview: write the CSS variables straight into the storefront iframe.
  const paint = () => {
    // Same-origin iframe: a document (about:blank before load) always exists,
    // but while the storefront replaces it there is a moment with no <head>; onLoad paints then.
    const doc = frame.current!.contentDocument!
    if (!doc.head) return
    const tag =
      doc.getElementById('rlc-preview') ??
      doc.head.appendChild(Object.assign(doc.createElement('style'), { id: 'rlc-preview' }))
    // The page's own <style> comes later in the document, so equal specificity would lose to it.
    tag.textContent = css.replaceAll(':root{', ':root:root{')
  }
  useEffect(paint)

  const set = <K extends keyof Design>(k: K, patch: Partial<Design[K]>) =>
    setD((x) => ({ ...x, [k]: { ...(x[k] as object), ...patch } }))
  const publish = () =>
    start(async () => {
      const form = new FormData()
      form.set('design', JSON.stringify(d))
      form.set('version', String(version))
      const r = await publishDesign(form)
      setMsg(r.error ?? L.published!)
      if (r.error) return
      setVersion(version + 1)
      setLive(d)
    })
  // The frame renders the previewed theme's own layout (slots, palette) from a signed cookie.
  const showTheme = (themeId: string, next: Design) =>
    start(async () => {
      setD(next)
      const form = new FormData()
      form.set('theme', themeId)
      await (themeId === live.themeId ? endThemePreview() : previewTheme(form))
      // A fresh frame (not location.reload): mid-reload the old document has no <head> to paint.
      setReloads((n) => n + 1)
    })
  const pickTheme = (themeId: string) =>
    showTheme(themeId, switchTheme(d, themeId, themes[themeId]!.defaults))
  const fontName = (id: string) =>
    id
      .split('-')
      .map((w) => w[0]!.toUpperCase() + w.slice(1))
      .join(' ')

  const select = (
    id: string,
    label: string,
    value: string,
    options: readonly string[],
    on: (v: string) => void,
  ) => (
    // Label beside (not around) the select: wrapped, the option texts join its accessible name.
    <Labelled id={id} label={label} hint={H[id]}>
      <select id={id} value={value} onChange={(e) => on(e.target.value)} className={sel}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </Labelled>
  )
  const color = (k: 'accent' | 'button' | 'header' | 'text', label: string) => (
    <label className="flex min-h-11 items-center gap-3 text-sm" htmlFor={`color-${k}`}>
      <input
        id={`color-${k}`}
        type="color"
        value={d.colors[k] ?? '#111111'}
        onChange={(e) => set('colors', { [k]: e.target.value.toUpperCase() })}
        className="size-10 rounded-control border border-line"
      />
      <span className="flex-1">{label}</span>
      <code className="rounded bg-soft px-2 py-1 text-xs">{d.colors[k] ?? 'auto'}</code>
    </label>
  )
  const range = (id: string, label: string, value: number, on: (n: number) => void) => (
    <div className="flex flex-col gap-1.5 text-sm font-semibold">
      <span className="flex items-center gap-1">
        <label htmlFor={id}>{label}</label>
        {H[id]}
        <output htmlFor={id} className="ms-auto">
          {value}%
        </output>
      </span>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => on(Number(e.target.value))}
        className="accent-[var(--color-accent)]"
      />
    </div>
  )
  const check = (id: string, label: string, value: boolean, on: (b: boolean) => void) => (
    <div className="flex min-h-11 items-center gap-1 text-sm">
      <label htmlFor={id}>{label}</label>
      {H[id]}
      <input
        id={id}
        type="checkbox"
        checked={value}
        onChange={(e) => on(e.target.checked)}
        className="ms-auto size-6 accent-[var(--color-accent)]"
      />
    </div>
  )

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[420px_1fr]">
      <div className="flex flex-col gap-5 rounded-card border border-line bg-surface p-5">
        {select('themeId', L.theme!, d.themeId, Object.keys(themes), pickTheme)}
        <div role="group" aria-label={L.themes} className="grid grid-cols-2 gap-2">
          {Object.entries(themes).map(([id, t]) => (
            <button
              key={id}
              type="button"
              aria-pressed={d.themeId === id}
              title={t.niche}
              onClick={() => pickTheme(id)}
              className="flex min-h-11 flex-col items-start gap-1.5 rounded-control border border-line p-2.5 text-left text-xs aria-pressed:border-accent aria-pressed:bg-accent-tint"
            >
              <span className="flex gap-1" aria-hidden>
                {t.swatches.map((c, i) => (
                  <span
                    key={i}
                    className="size-4 rounded-full border border-line"
                    style={{ background: c }}
                  />
                ))}
              </span>
              <span className="text-sm font-semibold">{t.name}</span>
              <span className="text-muted">{t.fonts.map(fontName).join(' · ')}</span>
            </button>
          ))}
        </div>
        <Labelled id="brand-name" label={L.storeName} hint={H['brand-name']}>
          <input
            id="brand-name"
            value={d.brand.name}
            onChange={(e) => set('brand', { name: e.target.value })}
            className={sel}
          />
        </Labelled>
        {check('showName', L.showName!, d.brand.showName, (b) => set('brand', { showName: b }))}
        <div className="grid grid-cols-2 gap-3">
          {select('nameFont', L.nameFont!, d.brand.nameFont, fontIds, (v) =>
            set('brand', { nameFont: v as Design['brand']['nameFont'] }),
          )}
          {select('siteFont', L.siteFont!, d.brand.siteFont, fontIds, (v) =>
            set('brand', { siteFont: v as Design['brand']['siteFont'] }),
          )}
        </div>
        <fieldset id="design-colours" className="flex scroll-mt-20 flex-col gap-1">
          <legend className="mb-1 text-sm font-semibold">{L.colors}</legend>
          {color('accent', L.accent!)}
          {color('button', L.button!)}
          {color('header', L.header!)}
          {color('text', L.text!)}
          {warnings.length > 0 && (
            <p role="alert" className="rlc-note mt-1" data-tone="warning">
              <Icon name="alert" size={18} />
              {L.lowContrast!.replace('{{list}}', warnings.join(', '))}
            </p>
          )}
        </fieldset>
        {select('mode', L.mode!, d.mode.base, ['light', 'dark'], (v) =>
          set('mode', { base: v as 'light' }),
        )}
        {/* Sliders: cream → white, warm ↔ cool (50 = neutral), midnight → black. */}
        {range('lightBg', L.lightBg!, d.mode.light, (n) => set('mode', { light: n }))}
        {range('warmth', L.warmth!, d.mode.warmth, (n) => set('mode', { warmth: n }))}
        {range('darkBg', L.darkBg!, d.mode.dark, (n) => set('mode', { dark: n }))}
        {check('visitorToggle', L.visitorToggle!, d.mode.visitorToggle, (b) =>
          set('mode', { visitorToggle: b }),
        )}
        {/* Swatches, not a list: each pattern is shown as it will look, with its name. */}
        <fieldset id="design-pattern" className="flex scroll-mt-20 flex-col gap-1.5">
          <legend className="mb-1 text-sm font-semibold">{L.pattern}</legend>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
            {['none', ...patternIds].map((id) => {
              const name = id === 'none' ? L.patternNone! : L[`pat_${id}`]!
              return (
                <label
                  key={id}
                  title={name}
                  className="relative flex cursor-pointer flex-col items-center gap-1 rounded-control border border-line p-1 text-center text-xs leading-tight has-[:checked]:border-accent has-[:checked]:bg-accent-tint has-[:focus-visible]:outline-2"
                >
                  <input
                    type="radio"
                    name="pattern"
                    value={id}
                    checked={d.background.pattern === id}
                    onChange={() => set('background', { pattern: id })}
                    className="absolute inset-0 z-10 size-full cursor-pointer opacity-0"
                  />
                  {id === 'none' ? (
                    <span
                      aria-hidden
                      className="block aspect-square w-full rounded-[6px] border border-dashed border-line"
                    />
                  ) : (
                    <span
                      aria-hidden
                      className="block aspect-square w-full rounded-[6px] bg-text/70"
                      style={{ maskImage: patternUrl(id), WebkitMaskImage: patternUrl(id) }}
                    />
                  )}
                  <span className="line-clamp-2 w-full text-[11px] leading-tight tracking-tight">
                    {name}
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>
        {range('patternOpacity', L.patternOpacity!, d.background.patternOpacity, (n) =>
          set('background', { patternOpacity: n }),
        )}
        {range('headerOpacity', L.headerOpacity!, d.header.opacity, (n) =>
          set('header', { opacity: n }),
        )}
        {check('sticky', L.sticky!, d.header.sticky, (b) => set('header', { sticky: b }))}
        <div className="grid grid-cols-2 gap-3">
          {select('card', L.card!, d.style.card, ['flat', 'bordered', 'elevated', 'glass'], (v) =>
            set('style', { card: v as 'flat' }),
          )}
          {select(
            'showcase',
            L.showcase!,
            d.style.showcase,
            ['grid', 'carousel', 'list', 'hero'],
            (v) => set('style', { showcase: v as 'grid' }),
          )}
          {select('hover', L.hover!, d.style.hover, ['none', 'lift', 'zoom', 'glow'], (v) =>
            set('style', { hover: v as 'lift' }),
          )}
          {select(
            'motion',
            L.motion!,
            d.style.motion,
            ['none', 'subtle', 'smooth', 'playful'],
            (v) => set('style', { motion: v as 'subtle' }),
          )}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {select('cols-mobile', L.colsMobile!, String(d.grid.mobile), ['1', '2'], (v) =>
            set('grid', { mobile: Number(v) }),
          )}
          {select(
            'cols-desktop',
            L.colsDesktop!,
            String(d.grid.desktop),
            ['2', '3', '4', '5'],
            (v) => set('grid', { desktop: Number(v) }),
          )}
          {select('card-shape', L.cardShape!, d.grid.shape, cardShapes, (v) =>
            set('grid', { shape: v as 'theme' }),
          )}
        </div>
        <fieldset id="design-product-cards" className="flex scroll-mt-20 flex-col">
          <legend className="mb-1 text-sm font-semibold">{L.productCard}</legend>
          {(['badges', 'oldPrice', 'button'] as const).map((k) => (
            <Fragment key={k}>
              {check(`card-${k}`, L[`card_${k}`]!, d.productCard[k], (b) =>
                set('productCard', { [k]: b }),
              )}
            </Fragment>
          ))}
        </fieldset>
        <fieldset id="design-photos" className="flex scroll-mt-20 flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">{L.gallery}</legend>
          {select('galleryFit', L.galleryFit!, d.gallery.fit, ['cover', 'contain'], (v) =>
            set('gallery', { fit: v as 'cover' }),
          )}
          {select('galleryThumbs', L.galleryThumbs!, d.gallery.thumbs, ['below', 'side'], (v) =>
            set('gallery', { thumbs: v as 'below' }),
          )}
        </fieldset>
        <fieldset id="design-help-button" className="flex scroll-mt-20 flex-col">
          <legend className="mb-1 text-sm font-semibold">{L.floating}</legend>
          {select('floatSide', L.floatSide!, d.floating.side, ['right', 'left'], (v) =>
            set('floating', { side: v as 'right' }),
          )}
          {(['whatsapp', 'messenger', 'call', 'top'] as const).map((k) => (
            <Fragment key={k}>
              {check(`float-${k}`, L[`float_${k}`]!, d.floating[k], (b) =>
                set('floating', { [k]: b }),
              )}
            </Fragment>
          ))}
        </fieldset>
        <fieldset id="design-phone-menu" className="flex scroll-mt-20 flex-col">
          <legend className="mb-1 text-sm font-semibold">{L.mobileNav}</legend>
          {(['search', 'track', 'cart'] as const).map((k) => (
            <Fragment key={k}>
              {check(`mnav-${k}`, L[`mnav_${k}`]!, d.mobileNav[k], (b) =>
                set('mobileNav', { [k]: b }),
              )}
            </Fragment>
          ))}
        </fieldset>
        {/* The footer logo is uploaded with the other logos, on their own page. */}
        <Link
          href="/admin/logo#brand-footerLogo"
          className="min-h-11 content-center text-sm font-semibold underline"
        >
          {L.footerLogo}
        </Link>
        {select('footerStyle', L.footerStyle!, d.footer.style, footerStyles, (v) =>
          set('footer', { style: v as 'classic' }),
        )}
        {(['categories', 'help', 'payments'] as const).map((k) => (
          <Fragment key={k}>
            {check(`footer-${k}`, L[`footer_${k}`]!, d.footer.show[k], (b) =>
              set('footer', { show: { ...d.footer.show, [k]: b } }),
            )}
          </Fragment>
        ))}
        <Labelled id="footer-text" label={L.footer} hint={H['footer-text']}>
          <input
            id="footer-text"
            value={d.footer.text ?? ''}
            onChange={(e) => set('footer', { text: e.target.value })}
            className={sel}
          />
        </Labelled>
        <button
          type="button"
          onClick={publish}
          disabled={pending}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-button px-4 text-sm font-semibold text-button-text"
        >
          <Icon name="check" size={18} />
          {L.publish}
        </button>
        {msg && (
          <p role="status" className="text-sm">
            {msg}
          </p>
        )}
      </div>
      <div className="flex flex-col items-center gap-4 rounded-card bg-soft p-4">
        <div className="flex w-full items-center justify-between">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold">{L.preview}</p>
            {d.themeId !== live.themeId && (
              <p role="status" data-testid="theme-previewing" className="text-sm">
                {L.previewing!.replace('{{name}}', themes[d.themeId]!.name).replace(
                  '{{live}}',
                  themes[live.themeId]!.name,
                )}{' '}
                <button
                  type="button"
                  onClick={() => showTheme(live.themeId, live)}
                  className="min-h-11 font-semibold underline"
                >
                  {L.cancelPreview}
                </button>
              </p>
            )}
          </div>
          <div
            role="group"
            className="inline-flex rounded-control border border-line bg-surface p-0.5 text-sm"
          >
            {(['mobile', 'desktop'] as const).map((x) => (
              <button
                key={x}
                type="button"
                aria-pressed={device === x}
                onClick={() => setDevice(x)}
                className="min-h-10 rounded-control px-3 aria-pressed:bg-accent-tint aria-pressed:text-accent-ink"
              >
                {L[x]}
              </button>
            ))}
          </div>
        </div>
        <iframe
          key={reloads}
          ref={frame}
          onLoad={paint}
          title={L.preview}
          src="/"
          className="h-[720px] max-w-full rounded-card border border-line bg-bg"
          style={{ width: device === 'mobile' ? 390 : 1280 }}
        />
        <pre data-testid="design-css" hidden>
          {css}
        </pre>
      </div>
    </div>
  )
}
