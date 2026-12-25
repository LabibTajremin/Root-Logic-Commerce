import type { Metadata } from 'next'
import { helpText } from '@/help'
import { currentSettings } from '@/server/request'
import { ActionForm } from '@/ui/action-form'
import { photoTypes } from '@/ui/photo-types'
import { Button, Card, Field } from '@/ui/primitives'
import { adminContext } from '../context'
import { FieldHint, HintedField } from '../field-hint'
import { bdDistricts } from '@/modules/orders'
import { bandsToText } from '@/modules/site-settings'
import {
  addCertificate,
  removeCertificate,
  reorderOrderPaths,
  saveBusiness,
} from '../settings-actions'
import { SortableList } from '@/ui/sortable-list'
import { JumpLinks } from '../jump-links'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Shop info' }

const FIELDS = ['phone', 'whatsapp', 'messenger', 'address', 'mapUrl'] as const

/** Contact details shoppers see (help bubble, contact page, invoices). */
export default async function StorePage() {
  const { allowed, locale, t, catalog, store } = await adminContext('settings.manage')
  if (!allowed) return <p className="text-muted">{t('error.access.denied')}</p>
  const { business, version } = await currentSettings()
  const products = await catalog.listProducts(store.id)
  const taka = (m: number | null) => (m === null ? '' : m / 100)
  const num = (id: string, label: string, value: number | '') => (
    <HintedField id={id} help={`store.${id}`} label={label}>
      <input
        id={id}
        name={id}
        type="number"
        min={1}
        defaultValue={value}
        className="min-h-11 rounded-control border border-line bg-surface px-3 font-normal"
      />
    </HintedField>
  )
  const zoneSelect = (id: string, label: string, value: string, none: string, help?: string) => (
    <HintedField key={id} id={id} help={help} label={label}>
      <select
        id={id}
        name={id}
        defaultValue={value}
        className="min-h-11 rounded-control border border-line bg-surface px-3 font-normal"
      >
        <option value="">{none}</option>
        {business.deliveryZones.map((z) => (
          <option key={z.id} value={z.id}>
            {z.label}
          </option>
        ))}
      </select>
    </HintedField>
  )
  return (
    <>
      <PageTitle id="store" />
      <p className="text-sm text-muted">{t('store.intro')}</p>
      <JumpLinks
        label={t('nav.onPage')}
        links={[
          ['contact', t('store.contact')],
          ['delivery-charge', t('store.charges')],
          ['free-delivery', t('store.freeShipping')],
          ['order-limits', t('store.limits')],
          ['checkout-address', t('store.addressTitle')],
          ['order-buttons', t('store.pathsTitle')],
          ['thank-you', t('store.thanksTitle')],
          ['checkout-fields', t('store.checkoutFields')],
          ['trust', t('trust.title')],
          ['certificates', t('trust.certificates')],
        ]}
      />
      <Card>
        <ActionForm action={saveBusiness} className="flex flex-col gap-4" saved={t('common.saved')}>
          <input type="hidden" name="version" value={version} />
          <h2 id="contact" className="scroll-mt-20 font-semibold">
            {t('store.contact')}
          </h2>
          {FIELDS.map((f) => (
            <Field
              key={f}
              id={`contact.${f}`}
              name={`contact.${f}`}
              defaultValue={business.contact[f]}
              label={t(`store.${f}`)}
              help={helpText(locale, `store.${f}`)}
              helpLabel={t('common.help')}
            />
          ))}
          <div className="flex min-h-11 items-center gap-1 font-semibold">
            <label htmlFor="showStockLeft">{t('stock.showLeft')}</label>
            <FieldHint id="store.showStockLeft" anchor="showStockLeft" />
            <input
              id="showStockLeft"
              type="checkbox"
              name="showStockLeft"
              defaultChecked={business.showStockLeft}
              className="ms-auto size-6 accent-[var(--color-accent)]"
            />
          </div>
          <fieldset id="delivery-charge" className="grid scroll-mt-20 grid-cols-2 gap-3">
            <legend className="mb-1 font-semibold">{t('store.charges')}</legend>
            {business.deliveryZones.map((z) => (
              <HintedField
                key={z.id}
                id={`charge.${z.id}`}
                help="store.charge"
                label={`${z.label} (৳)`}
              >
                <input
                  id={`charge.${z.id}`}
                  name={`charge.${z.id}`}
                  type="number"
                  min={0}
                  required
                  defaultValue={z.charge / 100}
                  className="min-h-11 rounded-control border border-line bg-surface px-3 font-normal"
                />
              </HintedField>
            ))}
          </fieldset>
          <fieldset id="free-delivery" className="flex scroll-mt-20 flex-col gap-3">
            <legend className="mb-1 font-semibold">{t('store.freeShipping')}</legend>
            {num('free.min', t('store.freeMin'), taka(business.freeShipping.minSubtotal))}
            <div className="flex items-center gap-1 text-sm font-semibold">
              {t('store.freeZones')}
              <FieldHint id="store.free.zones" />
            </div>
            {business.deliveryZones.map((z) => (
              <label key={z.id} className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  name="free.zones"
                  value={z.id}
                  defaultChecked={business.freeShipping.zoneIds.includes(z.id)}
                  className="size-5"
                />
                {z.label}
              </label>
            ))}
            <div className="flex flex-col gap-1.5 text-sm font-semibold">
              <div className="flex items-center gap-1">
                <label htmlFor="free.products">{t('store.freeProducts')}</label>
                <FieldHint id="store.free.products" anchor="free.products" />
              </div>
              <select
                id="free.products"
                name="free.products"
                multiple
                defaultValue={business.freeShipping.productIds}
                className="min-h-24 rounded-control border border-line bg-surface p-2 font-normal"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>
          <fieldset id="order-limits" className="grid scroll-mt-20 grid-cols-2 gap-3">
            <legend className="mb-1 font-semibold">{t('store.limits')}</legend>
            {num('limits.min', t('store.minOrder'), taka(business.orderLimits.minOrder))}
            {num('limits.max', t('store.maxOrder'), taka(business.orderLimits.maxOrder))}
          </fieldset>
          <fieldset id="checkout-address" className="flex scroll-mt-20 flex-col gap-3">
            <legend className="mb-1 font-semibold">{t('store.addressTitle')}</legend>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1">
                <label htmlFor="address.mode" className="text-sm font-semibold">
                  {t('store.addressMode')}
                </label>
                <FieldHint id="store.address.mode" anchor="address.mode" />
              </div>
              <select
                id="address.mode"
                name="address.mode"
                defaultValue={business.address.mode}
                className="min-h-11 rounded-control border border-line bg-surface px-3"
              >
                {(['text', 'picker'] as const).map((v) => (
                  <option key={v} value={v}>
                    {t(`store.address_${v}`)}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-sm text-muted">{t('store.zoneHint')}</p>
            {zoneSelect(
              'zone.other',
              t('store.otherZone'),
              business.address.otherZone,
              t('store.noGuess'),
              'store.zone.other',
            )}
            <details className="rounded-control border border-line p-3">
              <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">
                {t('store.zoneByDistrict')}
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {bdDistricts.map((d) =>
                  zoneSelect(
                    `zone.${d.en}`,
                    `${d.en} · ${d.bn}`,
                    business.address.districtZones[d.en] ?? '',
                    t('store.anyOther'),
                  ),
                )}
              </div>
            </details>
          </fieldset>
          <fieldset id="order-buttons" className="flex scroll-mt-20 flex-col gap-3">
            <legend className="mb-1 font-semibold">{t('store.pathsTitle')}</legend>
            <p className="text-sm text-muted">{t('store.pathsHint')}</p>
            <SortableList
              handleLabel={t('common.reorder')}
              onReorder={reorderOrderPaths}
              items={business.orderPaths.buttons.map((b) => ({
                id: b.id,
                content: (
                  <label className="flex min-h-11 flex-1 items-center justify-between gap-3 text-sm font-semibold">
                    {t(`store.path_${b.id}`)}
                    <input
                      type="checkbox"
                      name="paths.on"
                      value={b.id}
                      defaultChecked={b.on}
                      className="size-6 accent-[var(--color-accent)]"
                    />
                  </label>
                ),
              }))}
            />
            <div className="flex min-h-11 items-center gap-1 text-sm font-semibold">
              <label htmlFor="paths.sticky">{t('store.stickyBar')}</label>
              <FieldHint id="store.paths.sticky" anchor="paths.sticky" />
              <input
                id="paths.sticky"
                type="checkbox"
                name="paths.sticky"
                defaultChecked={business.orderPaths.stickyBar}
                className="ms-auto size-6 accent-[var(--color-accent)]"
              />
            </div>
          </fieldset>
          <fieldset id="thank-you" className="flex scroll-mt-20 flex-col gap-3">
            <legend className="mb-1 font-semibold">{t('store.thanksTitle')}</legend>
            <p className="text-sm text-muted">{t('store.thanksHint')}</p>
            {(['heading', 'sub'] as const).map((k) => (
              <Field
                key={k}
                id={`ty.${k}`}
                name={`ty.${k}`}
                defaultValue={business.thankYou[k]}
                label={t(`store.thanks_${k}`)}
                help={helpText(locale, `store.thanks_${k}`)}
                helpLabel={t('common.help')}
              />
            ))}
            <div className="flex flex-col gap-1.5 text-sm font-semibold">
              <div className="flex items-center gap-1">
                <label htmlFor="ty.message">{t('store.thanks_message')}</label>
                <FieldHint id="store.ty.message" anchor="ty.message" />
              </div>
              <textarea
                id="ty.message"
                name="ty.message"
                rows={3}
                maxLength={1000}
                defaultValue={business.thankYou.message}
                className="rounded-control border border-line bg-surface p-3 font-normal"
              />
            </div>
            <Field
              id="ty.accent"
              name="ty.accent"
              defaultValue={business.thankYou.accent}
              label={t('store.thanks_accent')}
              help={helpText(locale, 'store.thanks_accent')}
              helpLabel={t('common.help')}
              placeholder="#1f7a4d"
              pattern="#[0-9a-fA-F]{6}"
            />
            {(['home', 'invoice', 'whatsapp'] as const).map((k) => (
              <div key={k} className="flex min-h-11 items-center gap-1 text-sm font-semibold">
                <label htmlFor={`ty.${k}`}>{t(`store.thanks_${k}`)}</label>
                <FieldHint id={`store.ty.${k}`} anchor={`ty.${k}`} />
                <input
                  id={`ty.${k}`}
                  type="checkbox"
                  name={`ty.${k}`}
                  defaultChecked={business.thankYou[k]}
                  className="ms-auto size-6 accent-[var(--color-accent)]"
                />
              </div>
            ))}
          </fieldset>
          <fieldset id="checkout-fields" className="flex scroll-mt-20 flex-col gap-3">
            <legend className="mb-1 font-semibold">{t('store.checkoutFields')}</legend>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1">
                <label htmlFor="checkout.email" className="text-sm font-semibold">
                  {t('store.emailField')}
                </label>
                <FieldHint id="store.checkout.email" anchor="checkout.email" />
              </div>
              <select
                id="checkout.email"
                name="checkout.email"
                defaultValue={business.checkout.email}
                className="min-h-11 rounded-control border border-line bg-surface px-3"
              >
                {(['off', 'optional', 'required'] as const).map((v) => (
                  <option key={v} value={v}>
                    {t(`store.email_${v}`)}
                  </option>
                ))}
              </select>
            </div>
            {(['altPhone', 'preferredTime', 'giftWrap'] as const).map((k) => (
              <div key={k} className="flex min-h-11 items-center gap-1 text-sm font-semibold">
                <label htmlFor={`checkout.${k}`}>
                  {t(`store.ask${k[0]!.toUpperCase()}${k.slice(1)}`)}
                </label>
                <FieldHint id={`store.checkout.${k}`} anchor={`checkout.${k}`} />
                <input
                  id={`checkout.${k}`}
                  type="checkbox"
                  name={`checkout.${k}`}
                  defaultChecked={business.checkout[k]}
                  className="ms-auto size-6 accent-[var(--color-accent)]"
                />
              </div>
            ))}
          </fieldset>
          <fieldset id="trust" className="flex scroll-mt-20 flex-col gap-3">
            <legend className="mb-1 font-semibold">{t('trust.title')}</legend>
            <p className="text-sm text-muted">{t('trust.hint')}</p>
            <div className="flex min-h-11 items-center gap-1 text-sm font-semibold">
              <label htmlFor="trust.footer">{t('trust.footer')}</label>
              <FieldHint id="store.trust.footer" anchor="trust.footer" />
              <input
                id="trust.footer"
                type="checkbox"
                name="trust.footer"
                defaultChecked={business.trust.footer}
                className="ms-auto size-6 accent-[var(--color-accent)]"
              />
            </div>
            {(['tradeLicence', 'tin', 'bin', 'dbid', 'warranty'] as const).map((k) => (
              <Field
                key={k}
                id={`trust.${k}`}
                name={`trust.${k}`}
                defaultValue={business.trust[k]}
                maxLength={k === 'warranty' ? 200 : 60}
                label={t(`trust.${k}`)}
                help={helpText(locale, `trust.${k}`)}
                helpLabel={t('common.help')}
              />
            ))}
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1">
              <label htmlFor="budgetBands" className="font-semibold">
                {t('home.budget')}
              </label>
              <FieldHint id="store.budgetBands" anchor="budgetBands" />
            </div>
            <p id="budgetBands-hint" className="text-sm text-muted">
              {t('store.budgetHint')}
            </p>
            <textarea
              id="budgetBands"
              name="budgetBands"
              rows={3}
              aria-describedby="budgetBands-hint"
              defaultValue={bandsToText(business.budgetBands)}
              className="rounded-control border border-line bg-surface p-3"
            />
          </div>
          <Button type="submit" icon="check" className="self-start">
            {t('common.save')}
          </Button>
        </ActionForm>
      </Card>
      {/* B6: certificate photos for the trust strip (their own forms: files can't ride the big one). */}
      <Card className="flex flex-col gap-3">
        <h2 id="certificates" className="scroll-mt-20 font-semibold">
          {t('trust.certificates')}
        </h2>
        <ul className="flex flex-col gap-2 text-sm" data-testid="admin-certificates">
          {business.trust.certificates.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3">
              <a href={`/api/media/${c.id}/320`} className="underline">
                {c.caption}
              </a>
              <ActionForm action={removeCertificate}>
                <input type="hidden" name="id" value={c.id} />
                <button className="min-h-11 px-2 text-sm text-danger underline">
                  {t('common.remove')} {c.caption}
                </button>
              </ActionForm>
            </li>
          ))}
        </ul>
        <ActionForm action={addCertificate} className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1.5 text-sm font-semibold">
            <div className="flex items-center gap-1">
              <label htmlFor="cert-file">{t('trust.certificateFile')}</label>
              <FieldHint id="trust.certificateFile" anchor="cert-file" />
            </div>
            <input id="cert-file" name="file" type="file" accept={photoTypes} required />
          </div>
          <div className="flex flex-1 flex-col gap-1.5 text-sm font-semibold">
            <div className="flex items-center gap-1">
              <label htmlFor="cert-caption">{t('trust.certificateCaption')}</label>
              <FieldHint id="trust.certificateCaption" anchor="cert-caption" />
            </div>
            <input
              id="cert-caption"
              name="caption"
              required
              maxLength={80}
              className="min-h-11 rounded-control border border-line bg-surface px-3 font-normal"
            />
          </div>
          <button className="min-h-11 rounded-control border border-line px-4 text-sm font-semibold">
            {t('trust.addCertificate')}
          </button>
        </ActionForm>
      </Card>
    </>
  )
}
