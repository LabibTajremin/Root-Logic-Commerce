import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { landingDesigns } from '@/modules/landing'
import { isUuid } from '@/modules/shared'
import { currentSettings } from '@/server/request'
import { ActionForm } from '@/ui/action-form'
import { Card } from '@/ui/primitives'
import { AiWrite } from '../../ai/ai-write'
import { adminContext } from '../../context'
import { deleteLanding, saveLanding, writeLandingCopy } from '../actions'
import { FieldHint, HintedField } from '../../field-hint'

export const metadata: Metadata = { title: 'Edit landing page' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const small = 'min-h-11 rounded-control border border-line px-3 text-sm font-semibold'
// Datetime-local wants the local wall time without seconds or zone.
const local = (d: Date | null) =>
  d ? new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : ''

type Props = { params: Promise<{ id: string }> }

/** H5: every block of the page in order — show or hide it, move it, change its words. */
export default async function EditLanding({ params }: Props) {
  const { id } = await params
  const [{ t, landing, store, features }, { business }] = await Promise.all([
    adminContext('settings.manage'),
    currentSettings(),
  ])
  if (!isUuid(id)) notFound()
  const page = await landing.list(store.id).then((all) => all.find((p) => p.id === id))
  if (!page) notFound()
  const input = (name: string, label: string, value: string, help?: string, type = 'text') => (
    <HintedField id={name} help={help} label={label}>
      <input id={name} name={name} type={type} defaultValue={value} className={field} />
    </HintedField>
  )
  // I6: "Write another way" under block texts, while "Do it with AI" is on.
  const ai = await features.isOn(store.id, 'aiAdmin')
  const area = (name: string, label: string, value: string, help: string, rewrite = false) => (
    <div className="flex flex-col gap-1.5">
      <HintedField id={name} help={help} label={label}>
        <textarea id={name} name={name} defaultValue={value} rows={3} className={`${field} py-2`} />
      </HintedField>
      {ai && rewrite && (
        <AiWrite
          action={writeLandingCopy}
          task="rewrite"
          text={name}
          targets={[name]}
          label={t('ai.write.rewrite')}
          labels={{ working: t('ai.write.working'), undo: t('ai.write.undo') }}
        />
      )}
    </div>
  )
  const url = `/${business.landing.prefix}/${page.slug}`
  return (
    <>
      <h1 className="font-heading text-3xl">{page.title}</h1>
      <p className="flex flex-wrap gap-4 text-sm">
        <Link href="/admin/landing" className="underline">
          {t('common.back')}
        </Link>
        <a href={url} className="font-semibold underline">
          {t('landing.open', { url })}
        </a>
      </p>
      <ActionForm action={saveLanding} className="flex flex-col gap-4" saved={t('common.saved')}>
        <input type="hidden" name="id" value={page.id} />
        <input type="hidden" name="productId" value={page.productId} />
        <input type="hidden" name="count" value={page.blocks.length} />
        <Card className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {input('title', t('landing.pageTitle'), page.title, 'landing.title')}
          {input(
            'slug',
            t('landing.slug', { prefix: business.landing.prefix }),
            page.slug,
            'landing.slug',
          )}
          <HintedField id="design" help="landing.design" label={t('landing.designLabel')}>
            <select id="design" name="design" defaultValue={page.design} className={field}>
              {landingDesigns.map((d) => (
                <option key={d} value={d}>
                  {t(`landing.design.${d}`)}
                </option>
              ))}
            </select>
          </HintedField>
          <div className="flex flex-col justify-end gap-2 text-sm">
            <div className="flex items-center gap-2">
              <input
                id="siteChrome"
                type="checkbox"
                name="siteChrome"
                defaultChecked={page.siteChrome}
                className="size-5"
              />
              <label htmlFor="siteChrome">{t('landing.siteChrome')}</label>
              <FieldHint id="landing.siteChrome" />
            </div>
            <div className="flex items-center gap-2">
              <input
                id="hidden"
                type="checkbox"
                name="hidden"
                defaultChecked={page.hidden}
                className="size-5"
              />
              <label htmlFor="hidden">{t('landing.hideFromShoppers')}</label>
              <FieldHint id="landing.hidden" />
            </div>
          </div>
        </Card>
        {page.blocks.map((b, i) => {
          const name = t(`landing.kind.${b.kind}`)
          const k = (x: string) => `b${i}.${x}`
          return (
            <Card key={i} className="flex flex-col gap-3">
              <input type="hidden" name={k('kind')} value={b.kind} />
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="flex-1 font-semibold">{name}</h2>
                <div className="flex items-center gap-2 text-sm">
                  <input
                    id={k('on')}
                    type="checkbox"
                    name={k('on')}
                    defaultChecked={b.on}
                    className="size-5"
                  />
                  <label htmlFor={k('on')}>{t('landing.showBlock', { block: name })}</label>
                  <FieldHint id="landing.blockOn" anchor={k('on')} />
                </div>
                <button
                  name="move"
                  value={`${i}:-1`}
                  aria-label={t('landing.up', { block: name })}
                  className={small}
                >
                  ↑
                </button>
                <button
                  name="move"
                  value={`${i}:1`}
                  aria-label={t('landing.down', { block: name })}
                  className={small}
                >
                  ↓
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {input(
                  k('title'),
                  t('landing.blockTitle', { block: name }),
                  b.title,
                  'landing.blockTitle',
                )}
                {b.kind === 'video' &&
                  input(k('url'), t('landing.videoUrl'), b.url ?? '', 'landing.videoUrl', 'url')}
                {b.kind === 'price' &&
                  input(
                    k('endsAt'),
                    t('landing.endsAt'),
                    local(b.endsAt),
                    'landing.endsAt',
                    'datetime-local',
                  )}
              </div>
              {area(
                k('text'),
                t('landing.blockText', { block: name }),
                b.text,
                'landing.blockText',
                true,
              )}
              {['whyUs', 'benefits', 'comparison', 'faq'].includes(b.kind) &&
                area(
                  k('items'),
                  t('landing.items', { block: name }),
                  b.items.join('\n'),
                  'landing.items',
                )}
              {b.kind === 'packs' && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((j) => (
                    <div key={j} className="flex flex-col gap-2">
                      {input(
                        k(`qty${j}`),
                        t('landing.packQty', { n: j + 1 }),
                        String(b.packs[j]?.qty ?? ''),
                        j === 0 ? 'landing.packQty' : undefined,
                        'number',
                      )}
                      {input(
                        k(`price${j}`),
                        t('landing.packPrice', { n: j + 1 }),
                        b.packs[j] ? String(b.packs[j]!.price / 100) : '',
                        j === 0 ? 'landing.packPrice' : undefined,
                        'number',
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )
        })}
        <button className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text">
          {t('common.save')}
        </button>
      </ActionForm>
      <Card>
        <ActionForm action={deleteLanding} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="id" value={page.id} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" required className="size-5" />
            {t('landing.deleteSure')}
          </label>
          <button className="min-h-11 rounded-control border border-danger px-3 text-sm font-semibold text-danger">
            {t('landing.delete')}
          </button>
        </ActionForm>
      </Card>
    </>
  )
}
