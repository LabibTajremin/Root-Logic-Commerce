import type { Brand, Category, Product, SizeChart } from '@/modules/catalog'
import { helpText } from '@/help'
import { badgeTones, contentToText } from '@/modules/catalog'
import type { Locale } from '@/i18n'
import { translate } from '@/i18n'
import { ActionForm } from '@/ui/action-form'
import { photoTypes } from '@/ui/photo-types'
import { Button, Card, Field, HelpHint } from '@/ui/primitives'
import { AiWrite } from '../ai/ai-write'
import { saveProduct, writeProductCopy } from './actions'
import { colourLabels } from './colour-labels'
import { ColourRows } from './colour-rows'
import { MoreSection } from './more-section'

const taka = (minor: number | null | undefined) =>
  minor === null || minor === undefined ? '' : String(minor / 100)

export const ProductForm = ({
  product,
  categories,
  brands,
  charts,
  others,
  locale,
  ai,
}: {
  product?: Product
  categories: Category[]
  brands: Brand[]
  charts: SizeChart[]
  /** Other products, for the A8 related / bought-together picks. */
  others: { id: string; name: string }[]
  locale: Locale
  /** I6: writing help, while "Do it with AI" is on for the shop. */
  ai: boolean
}) => {
  const t = (k: string) => translate(locale, k)
  const f = (id: string, label: string, props: Record<string, unknown> = {}) => (
    <Field
      id={id}
      name={id}
      label={t(label)}
      help={helpText(
        locale,
        `product.${id === 'compareAtPrice' ? 'compareAt' : id === 'costPrice' ? 'cost' : id === 'lowStockThreshold' ? 'lowStock' : id}`,
      )}
      helpLabel={t('common.help')}
      {...props}
    />
  )
  const select = 'min-h-11 rounded-control border border-line bg-surface px-3'
  const tabs = product && contentToText(product.content)
  const aiLabels = { working: t('ai.write.working'), undo: t('ai.write.undo') }
  return (
    <ActionForm action={saveProduct} className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_280px]">
      {product && <input type="hidden" name="id" value={product.id} />}
      <div className="flex min-w-0 flex-col gap-5">
        <Card className="flex flex-col gap-4">
          <h2 className="font-semibold">{t('products.basics')}</h2>
          {f('name', 'field.name', { required: true, defaultValue: product?.name })}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {f('price', 'field.price', {
              type: 'number',
              min: 0,
              step: '0.01',
              required: true,
              defaultValue: taka(product?.price),
            })}
            {f('compareAtPrice', 'field.compareAt', {
              type: 'number',
              min: 0,
              step: '0.01',
              defaultValue: taka(product?.compareAtPrice),
            })}
            {f('stock', 'field.stock', { type: 'number', defaultValue: product?.stock ?? 0 })}
          </div>
          {!product && (
            <label className="flex flex-col gap-1.5 text-sm font-semibold" htmlFor="photos">
              {t('products.photos')}
              <span className="text-xs font-normal text-muted">{t('products.mediaHint')}</span>
              <input
                id="photos"
                name="photos"
                type="file"
                multiple
                accept={photoTypes}
                className="min-h-11 rounded-control border border-line bg-surface p-2 font-normal"
              />
            </label>
          )}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1">
              <label htmlFor="categoryId" className="text-sm font-semibold">
                {t('field.category')}
              </label>
              <HelpHint
                id="categoryId"
                text={helpText(locale, 'product.category')}
                label={t('common.help')}
              />
            </div>
            <select
              id="categoryId"
              name="categoryId"
              defaultValue={product?.categoryId ?? ''}
              className={select}
            >
              <option value="">{t('common.none')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1">
              <label htmlFor="description" className="text-sm font-semibold">
                {t('field.description')}
              </label>
              <HelpHint
                id="description"
                text={helpText(locale, 'product.description')}
                label={t('common.help')}
              />
            </div>
            <textarea
              id="description"
              name="description"
              rows={5}
              defaultValue={product?.description}
              className="rounded-control border border-line bg-surface p-3"
            />
            {ai && (
              <div className="flex flex-wrap gap-2">
                <AiWrite
                  action={writeProductCopy}
                  task="description"
                  text="description"
                  name="name"
                  targets={['description']}
                  to={locale}
                  label={t('ai.write.description')}
                  labels={aiLabels}
                />
                <AiWrite
                  action={writeProductCopy}
                  task="translate"
                  text="description"
                  targets={['description']}
                  to="bn"
                  label={t('ai.write.toBn')}
                  labels={aiLabels}
                />
                <AiWrite
                  action={writeProductCopy}
                  task="translate"
                  text="description"
                  targets={['description']}
                  label={t('ai.write.toEn')}
                  labels={aiLabels}
                />
              </div>
            )}
          </div>
        </Card>
        {!product && (
          <Card className="flex flex-col gap-3">
            <h2 className="font-semibold">{t('colours.title')}</h2>
            <p className="text-sm text-muted">{t('colours.newHint')}</p>
            <ColourRows start={0} labels={colourLabels(t)} />
          </Card>
        )}
        <h2 className="pt-2 text-sm font-semibold text-muted">{t('productMore.title')}</h2>
        <MoreSection title={t('productMore.stock')} hint={t('productMore.stockHint')}>
          {f('costPrice', 'field.cost', {
            type: 'number',
            min: 0,
            step: '0.01',
            defaultValue: taka(product?.costPrice),
          })}
          <label className="flex flex-col gap-1.5 text-sm font-semibold" htmlFor="preOrder">
            {t('field.preOrder')}
            <select
              id="preOrder"
              name="preOrder"
              defaultValue={product?.preOrder ? 'on' : ''}
              className="min-h-11 rounded-control border border-line bg-surface px-3 font-normal"
            >
              <option value="">{t('field.preOrder.off')}</option>
              <option value="on">{t('field.preOrder.on')}</option>
            </select>
          </label>
          {f('preOrderNote', 'field.preOrderNote', {
            maxLength: 80,
            defaultValue: product?.preOrderNote ?? '',
          })}
          <div className="grid grid-cols-2 gap-3">
            {(['minQty', 'maxQty'] as const).map((k) => (
              <div key={k} className="flex flex-col gap-1.5 text-sm font-semibold">
                <label htmlFor={k}>{t(`field.${k}`)}</label>
                <input
                  id={k}
                  name={k}
                  type="number"
                  min={1}
                  defaultValue={product?.[k] ?? ''}
                  className="min-h-11 rounded-control border border-line bg-surface px-3 font-normal"
                />
              </div>
            ))}
          </div>
          {f('lowStockThreshold', 'field.lowStock', {
            type: 'number',
            min: 0,
            defaultValue: product?.lowStockThreshold ?? 5,
          })}
          {f('sku', 'field.sku', { defaultValue: product?.sku ?? '' })}
        </MoreSection>
        <MoreSection title={t('productMore.brand')} hint={t('productMore.brandHint')}>
          {/* Label beside the select: wrapped, the option names join its accessible name. */}
          <div className="flex flex-col gap-1.5 text-sm font-semibold">
            <label htmlFor="brandId">{t('field.brand')}</label>
            <select
              id="brandId"
              name="brandId"
              defaultValue={product?.brandId ?? ''}
              className={`${select} font-normal`}
            >
              <option value="">{t('common.none')}</option>
              {brands
                .filter((b) => !b.archived || b.id === product?.brandId)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 text-sm font-semibold">
            <label htmlFor="sizeChartId">{t('field.sizeChart')}</label>
            <select
              id="sizeChartId"
              name="sizeChartId"
              defaultValue={product?.sizeChartId ?? ''}
              className={`${select} font-normal`}
            >
              <option value="">{t('common.none')}</option>
              {charts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          {f('badgeText', 'field.badge', {
            maxLength: 24,
            defaultValue: product?.badge?.text ?? '',
          })}
          <label className="flex flex-col gap-1.5 text-sm font-semibold" htmlFor="badgeTone">
            {t('field.badgeTone')}
            <select
              id="badgeTone"
              name="badgeTone"
              defaultValue={product?.badge?.tone ?? 'accent'}
              className="min-h-11 rounded-control border border-line bg-surface px-3 font-normal"
            >
              {badgeTones.map((tone) => (
                <option key={tone} value={tone}>
                  {t(`badge.${tone}`)}
                </option>
              ))}
            </select>
          </label>
        </MoreSection>
        <MoreSection title={t('productMore.tabs')} hint={t('productMore.tabsHint')}>
          {(['specs', 'howTo', 'faq', 'benefits', 'whyBuy'] as const).map((k) => (
            <div key={k} className="flex flex-col gap-1.5">
              <label htmlFor={`tab-${k}`} className="text-sm font-semibold">
                {t(`field.tab_${k}`)}
              </label>
              <p id={`tab-${k}-hint`} className="text-xs text-muted">
                {t(`field.tab_${k}Hint`)}
              </p>
              <textarea
                id={`tab-${k}`}
                name={`tab-${k}`}
                rows={k === 'faq' ? 6 : 3}
                aria-describedby={`tab-${k}-hint`}
                defaultValue={tabs?.[k]}
                className="rounded-control border border-line bg-surface p-3"
              />
            </div>
          ))}
        </MoreSection>
        <MoreSection title={t('productMore.related')} hint={t('productMore.relatedHint')}>
          {(['relatedIds', 'fbtIds'] as const).map((k) => (
            <div key={k} className="flex flex-col gap-1.5 text-sm font-semibold">
              <label htmlFor={k}>{t(`field.${k}`)}</label>
              <p id={`${k}-hint`} className="text-xs font-normal text-muted">
                {t(`field.${k}Hint`)}
              </p>
              <select
                id={k}
                name={k}
                multiple
                aria-describedby={`${k}-hint`}
                defaultValue={product?.[k]}
                className="min-h-24 rounded-control border border-line bg-surface p-2 font-normal"
              >
                {others.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </MoreSection>
        <MoreSection title={t('productMore.seo')} hint={t('productMore.seoHint')}>
          {f('slug', 'field.slug', { defaultValue: product?.slug, pattern: '[a-z0-9\\-]+' })}
          {f('seoTitle', 'field.seoTitle', {
            defaultValue: product?.seoTitle ?? '',
            maxLength: 70,
          })}
          {f('seoDescription', 'field.seoDescription', {
            defaultValue: product?.seoDescription ?? '',
            maxLength: 170,
          })}
          {ai && (
            <AiWrite
              action={writeProductCopy}
              task="seo"
              text="description"
              name="name"
              targets={['seoTitle', 'seoDescription']}
              to={locale}
              label={t('ai.write.seo')}
              labels={aiLabels}
            />
          )}
        </MoreSection>
      </div>
      <Card className="flex flex-col gap-4 self-start lg:sticky lg:top-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1">
            <label htmlFor="status" className="text-sm font-semibold">
              {t('field.status')}
            </label>
            <HelpHint
              id="status"
              text={helpText(locale, 'product.status')}
              label={t('common.help')}
            />
          </div>
          <select
            id="status"
            name="status"
            defaultValue={product?.status ?? 'active'}
            className={select}
          >
            {(['draft', 'active', 'archived'] as const).map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" icon="check">
          {t('common.save')}
        </Button>
      </Card>
    </ActionForm>
  )
}
