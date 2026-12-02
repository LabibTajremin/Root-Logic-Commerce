import type { Metadata } from 'next'
import Link from 'next/link'
import { Card } from '@/ui/primitives'
import { adminContext } from '../../context'
import { Locked } from '../../locked'
import { PageTitle } from '../../page-title'

export const metadata: Metadata = { title: 'Pixel events' }

/** H4: server-side Purchase events sent and refused per day, and the latest refusals. */
export default async function PixelReportPage() {
  const { t, tracking, features, store } = await adminContext('settings.manage')
  if (!(await features.isOn(store.id, 'pixelReport')))
    return <Locked title={t('pixels.title')} text={t('pixels.locked')} t={t} />
  const { days, errors } = await tracking.report(store.id)
  return (
    <>
      <PageTitle id="pixels" />
      <p className="text-sm text-muted">
        {t('pixels.help')}{' '}
        <Link href="/admin/tracking" className="underline">
          {t('tracking.title')}
        </Link>
      </p>
      <Card>
        <table className="w-full text-sm" data-testid="pixel-days">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="py-2 pr-3">{t('pixels.day')}</th>
              <th className="py-2 pr-3">{t('pixels.platform')}</th>
              <th className="py-2 pr-3">{t('pixels.event')}</th>
              <th className="py-2 pr-3">{t('pixels.sent')}</th>
              <th className="py-2 pr-3">{t('pixels.failed')}</th>
            </tr>
          </thead>
          <tbody className="peer">
            {days.map((d) => (
              <tr key={`${d.day}${d.platform}${d.event}`} className="border-b border-line">
                <td className="py-2 pr-3">{d.day}</td>
                <td className="py-2 pr-3">{t(`pixels.p.${d.platform}`)}</td>
                <td className="py-2 pr-3">{d.event}</td>
                <td className="py-2 pr-3">{d.sent}</td>
                <td className="py-2 pr-3">{d.failed}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="hidden peer-empty:table-footer-group">
            <tr>
              <td colSpan={5} className="py-2 text-muted">
                {t('pixels.empty')}
              </td>
            </tr>
          </tfoot>
        </table>
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="font-heading text-xl">{t('pixels.errors')}</h2>
        <ul className="peer flex flex-col gap-2 text-sm" data-testid="pixel-errors">
          {errors.map((e) => (
            <li key={e.at.toISOString() + e.error} className="border-b border-line pb-2">
              <span className="block text-xs text-muted">
                {e.at.toISOString().slice(0, 16).replace('T', ' ')} · {t(`pixels.p.${e.platform}`)}
              </span>
              {e.error}
            </li>
          ))}
        </ul>
        <p className="hidden text-sm text-muted peer-empty:block">{t('pixels.noErrors')}</p>
      </Card>
    </>
  )
}
