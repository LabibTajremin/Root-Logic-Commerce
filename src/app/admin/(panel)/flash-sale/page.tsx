import type { Metadata } from 'next'
import { currentSettings } from '@/server/request'
import { ActionForm } from '@/ui/action-form'
import { Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { endFlashSale, saveFlashSale } from '../deals-actions'
import { Locked } from '../locked'
import { FieldHint, HintedField } from '../field-hint'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Flash sale' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
// Shown in Bangladesh time (UTC+6), the way it was typed.
const dhaka = (d: Date | undefined) =>
  d ? new Date(d.getTime() + 6 * 3_600_000).toISOString().slice(0, 16) : ''

/** B11: one sale at a time; prices go back by themselves when it ends or a product's cap sells. */
export default async function FlashSaleAdmin() {
  const [{ t, features, catalog, store, money }, { business }] = await Promise.all([
    adminContext('products.manage'),
    currentSettings(),
  ])
  if (!(await features.isOn(store.id, 'flashSales')))
    return <Locked title={t('flash.title')} text={t('flash.locked')} t={t} />
  const sale = business.flashSale
  const products = await catalog.listProducts(store.id, { status: 'active' })
  const input = (
    name: string,
    label: string,
    value: string,
    type: string,
    help: string | undefined,
    required = false,
  ) => (
    <HintedField id={`flash-${name}`} help={help} label={label}>
      <input
        id={`flash-${name}`}
        name={name}
        type={type}
        defaultValue={value}
        required={required}
        className={field}
      />
    </HintedField>
  )
  return (
    <>
      <PageTitle id="flash" />
      <ActionForm action={saveFlashSale} className="flex flex-col gap-4" saved={t('common.saved')}>
        <Card className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {input('name', t('flash.name'), sale?.name ?? '', 'text', 'flash.name', true)}
          {input(
            'cap',
            t('flash.capLabel'),
            sale?.cap ? String(sale.cap) : '',
            'number',
            'flash.cap',
          )}
          {input(
            'startsAt',
            t('flash.starts'),
            dhaka(sale?.startsAt),
            'datetime-local',
            'flash.startsAt',
            true,
          )}
          {input(
            'endsAt',
            t('flash.ends'),
            dhaka(sale?.endsAt),
            'datetime-local',
            'flash.endsAt',
            true,
          )}
          <div className="flex items-center gap-2 text-sm">
            <input
              id="flash-on"
              type="checkbox"
              name="on"
              defaultChecked={sale?.on ?? true}
              className="size-5"
            />
            <label htmlFor="flash-on">{t('flash.running')}</label>
            <FieldHint id="flash.on" />
          </div>
        </Card>
        <Card className="flex flex-col gap-3">
          <h2 className="font-semibold">{t('flash.products')}</h2>
          <p className="text-sm text-muted">{t('flash.productsHelp')}</p>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const item = sale?.items[i]
            return (
              <div key={i} className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_8rem_6rem]">
                <HintedField
                  id={`flash-product${i}`}
                  help={i === 0 ? 'flash.product' : undefined}
                  label={t('flash.product', { n: i + 1 })}
                >
                  <select
                    id={`flash-product${i}`}
                    name={`product${i}`}
                    defaultValue={item?.productId ?? ''}
                    className={field}
                  >
                    <option value="">—</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({money(p.price)})
                      </option>
                    ))}
                  </select>
                </HintedField>
                {input(
                  `price${i}`,
                  t('flash.price', { n: i + 1 }),
                  item?.price ? String(item.price / 100) : '',
                  'number',
                  i === 0 ? 'flash.price' : undefined,
                )}
                {input(
                  `percent${i}`,
                  t('flash.percent', { n: i + 1 }),
                  item?.percent ? String(item.percent) : '',
                  'number',
                  i === 0 ? 'flash.percent' : undefined,
                )}
              </div>
            )
          })}
        </Card>
        <button className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text">
          {t('common.save')}
        </button>
      </ActionForm>
      {sale && (
        <ActionForm action={endFlashSale}>
          <button className="min-h-11 rounded-control border border-danger px-3 text-sm font-semibold text-danger">
            {t('flash.end')}
          </button>
        </ActionForm>
      )}
    </>
  )
}
