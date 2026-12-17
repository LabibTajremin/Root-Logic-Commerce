import type { Metadata } from 'next'
import { campaignChannels } from '@/modules/marketing'
import { ActionForm } from '@/ui/action-form'
import { Badge, Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { Locked } from '../locked'
import { cancelCampaign, scheduleCampaign } from './actions'
import { campaignFrom, type CampaignQuery } from './segment'
import { HintedField } from '../field-hint'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Campaigns' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const label = 'flex flex-col gap-1 text-sm font-semibold'
const bdTime = (d: Date) => new Date(d.getTime() + 6 * 3_600_000).toISOString().slice(0, 16)

/** H6: pick who, write the message, check reach and cost, schedule; past campaigns below. */
export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<CampaignQuery>
}) {
  const [{ t, marketing, catalog, features, store, money }, q] = await Promise.all([
    adminContext('settings.manage'),
    searchParams,
  ])
  if (!(await features.isOn(store.id, 'campaigns')))
    return <Locked title={t('campaigns.title')} text={t('campaigns.locked')} t={t} />
  const c = campaignFrom(q)
  const [list, products, reach] = await Promise.all([
    marketing.campaigns(store.id),
    catalog.listProducts(store.id),
    q.body ? marketing.preview(store.id, c) : null,
  ])
  const keep = Object.entries(q).filter(([, v]) => v !== undefined) as [string, string][]
  return (
    <>
      <PageTitle id="campaigns" />
      <p className="text-sm text-muted">{t('campaigns.help')}</p>
      <Card>
        <form className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <HintedField
            id="campaigns-channel"
            help="campaigns.channel"
            label={t('campaigns.channel')}
            className={label}
          >
            <select
              id="campaigns-channel"
              name="channel"
              defaultValue={c.channel}
              className={field}
            >
              {campaignChannels.map((ch) => (
                <option key={ch} value={ch}>
                  {t(`campaigns.ch.${ch}`)}
                </option>
              ))}
            </select>
          </HintedField>
          <HintedField
            id="campaigns-tags"
            help="campaigns.tags"
            label={t('campaigns.tags')}
            className={label}
          >
            <input id="campaigns-tags" name="tags" defaultValue={q.tags} className={field} />
          </HintedField>
          <HintedField
            id="campaigns-within"
            help="campaigns.within"
            label={t('campaigns.within')}
            className={label}
          >
            <input
              id="campaigns-within"
              type="number"
              min={1}
              name="within"
              defaultValue={q.within}
              className={field}
            />
          </HintedField>
          <HintedField
            id="campaigns-quiet"
            help="campaigns.quiet"
            label={t('campaigns.quiet')}
            className={label}
          >
            <input
              id="campaigns-quiet"
              type="number"
              min={1}
              name="quiet"
              defaultValue={q.quiet}
              className={field}
            />
          </HintedField>
          <HintedField
            id="campaigns-product"
            help="campaigns.product"
            label={t('campaigns.product')}
            className={label}
          >
            <select
              id="campaigns-product"
              name="product"
              defaultValue={q.product ?? ''}
              className={field}
            >
              <option value="">{t('campaigns.anyProduct')}</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </HintedField>
          <HintedField
            id="campaigns-district"
            help="campaigns.district"
            label={t('campaigns.district')}
            className={label}
          >
            <input
              id="campaigns-district"
              name="district"
              defaultValue={q.district}
              className={field}
            />
          </HintedField>
          <HintedField
            id="campaigns-body"
            help="campaigns.body"
            label={t('campaigns.body')}
            className={`${label} sm:col-span-2`}
          >
            <textarea
              id="campaigns-body"
              name="body"
              rows={3}
              required
              maxLength={1000}
              defaultValue={q.body}
              className={`${field} py-2`}
            />
            <span className="font-normal text-muted">{t('campaigns.bodyHelp')}</span>
          </HintedField>
          <button className="min-h-11 w-fit rounded-control border border-line px-4 font-semibold">
            {t('campaigns.check')}
          </button>
        </form>
      </Card>
      {reach && (
        <Card className="flex flex-col gap-3">
          <p data-testid="reach">
            {t('campaigns.reach', { count: reach.count, cost: money(reach.cost) })}
          </p>
          <ActionForm
            action={scheduleCampaign}
            saved={t('common.saved')}
            className="flex flex-wrap items-end gap-3"
          >
            {keep.map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            <HintedField
              id="campaigns-name"
              help="campaigns.name"
              label={t('campaigns.name')}
              className={label}
            >
              <input id="campaigns-name" name="name" required maxLength={80} className={field} />
            </HintedField>
            <HintedField
              id="campaigns-sendAt"
              help="campaigns.sendAt"
              label={t('campaigns.sendAt')}
              className={label}
            >
              <input
                id="campaigns-sendAt"
                type="datetime-local"
                name="sendAt"
                required
                defaultValue={bdTime(marketing.now())}
                className={field}
              />
            </HintedField>
            <button className="min-h-11 rounded-control bg-button px-4 font-semibold text-button-text">
              {t('campaigns.schedule')}
            </button>
          </ActionForm>
        </Card>
      )}
      {list.length === 0 ? (
        <Card>
          <p className="text-muted">{t('campaigns.empty')}</p>
        </Card>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full text-sm" data-testid="campaigns">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="py-2 pr-3">{t('campaigns.name')}</th>
                <th className="py-2 pr-3">{t('campaigns.channel')}</th>
                <th className="py-2 pr-3">{t('campaigns.sendAt')}</th>
                <th className="py-2 pr-3">{t('campaigns.status')}</th>
                <th className="py-2 pr-3">{t('campaigns.sentTo')}</th>
                <th className="py-2 pr-3">
                  <span className="sr-only">{t('campaigns.cancel')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.id} className="border-b border-line">
                  <td className="py-2 pr-3 font-semibold">{x.name}</td>
                  <td className="py-2 pr-3">{t(`campaigns.ch.${x.channel}`)}</td>
                  <td className="py-2 pr-3">{bdTime(x.sendAt).replace('T', ' ')}</td>
                  <td className="py-2 pr-3">
                    <Badge tone={x.status === 'sent' ? 'success' : 'neutral'}>
                      {t(`campaigns.st.${x.status}`)}
                    </Badge>
                  </td>
                  <td className="py-2 pr-3">{x.recipients}</td>
                  <td className="py-2 pr-3">
                    {x.status === 'scheduled' && (
                      <ActionForm action={cancelCampaign}>
                        <input type="hidden" name="id" value={x.id} />
                        <button
                          aria-label={`${t('campaigns.cancel')}: ${x.name}`}
                          className="min-h-11 px-2 text-sm text-danger underline"
                        >
                          {t('campaigns.cancel')}
                        </button>
                      </ActionForm>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
