import type { Metadata } from 'next'
import { currentSettings } from '@/server/request'
import { adminContext } from '../context'
import { PageTitle } from '../page-title'
import { BrandImages } from './brand-images'

export const metadata: Metadata = { title: 'Logo & icon' }

export default async function LogoPage() {
  const { allowed, t } = await adminContext('settings.manage')
  if (!allowed) return <p className="text-muted">{t('error.access.denied')}</p>
  const { design } = await currentSettings()
  return (
    <>
      <PageTitle id="logo" />
      <BrandImages brand={design.brand} t={t} />
    </>
  )
}
