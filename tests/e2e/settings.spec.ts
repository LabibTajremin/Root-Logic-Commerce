import { readFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { e2eEnv, e2ePhoneEnv } from '../../scripts/e2e-env.mjs'
import { signedIn } from './admin'
import {
  bigPhoto,
  createProduct,
  editProduct,
  fillCheckout,
  photo,
  slug,
  uid,
  uploadPhoto,
} from './shop'

test.describe.configure({ mode: 'serial' })

/** The phone-width pass runs against its own store (see playwright.config.ts). */
const storeEnv = () => (test.info().project.name === 'settings-mobile' ? e2ePhoneEnv : e2eEnv)
const alert = (page: Page, text: string | RegExp) =>
  expect(page.getByRole('alert').filter({ hasText: text })).toBeVisible()
const lastCode = (to: string) => {
  const lines = readFileSync(storeEnv().NOTIFY_LOG_FILE, 'utf8').trim().split('\n')
  const mine = lines
    .map((l) => JSON.parse(l) as { to: string; text: string })
    .filter((m) => m.to === to)
  return /code is (\d{6})/.exec(mine.at(-1)!.text)![1]!
}
/** J3: "Use this layout" asks what happens to the products first. */
const useLayout = async (page: Page, preset: string, choice: string) => {
  await page.goto('/admin/layouts')
  await page.getByTestId(`layout-${preset}`).getByRole('link', { name: 'Use this layout' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /^Switch to / })).toBeVisible()
  await page.getByRole('button', { name: choice }).click()
  await page.waitForURL(/\/admin\/layouts$/)
}
const saved = (page: Page) =>
  expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
const otpToggles = async (page: Page, sms: boolean, email: boolean) => {
  await page.goto('/admin/messages')
  await page.getByLabel('SMS code').setChecked(sms)
  await page.getByLabel('Email code').setChecked(email)
  await page.getByRole('button', { name: 'Save' }).first().click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
}
const cartWith = async (page: Page, name: string) => {
  await page.goto(`/search?q=${encodeURIComponent(name)}`)
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await page.getByRole('dialog', { name: 'Cart' }).getByRole('link', { name: 'Checkout' }).click()
  await page.waitForURL(/\/checkout$/)
}

test('checkout asks for an SMS, then an email code when the owner turns OTP on', async ({
  page,
  a11y,
}) => {
  const id = uid()
  const phone = `017${String(Date.now()).slice(-8)}`
  await signedIn(page)
  await createProduct(page, { name: `Otp ${id}`, price: '100', stock: '9' })
  await otpToggles(page, true, false)
  await page.reload()
  await expect(page.getByLabel('SMS code')).toBeChecked()

  await cartWith(page, `Otp ${id}`)
  await fillCheckout(page, phone)
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByText(`We sent a 6-digit code to •••••••${phone.slice(-3)}`)).toBeVisible()
  await a11y()
  await page.getByLabel('Verification code').fill('000000')
  await page.getByRole('button', { name: 'Verify & place order' }).click()
  await alert(page, 'That code is not right. Please try again.')
  await page.getByLabel('Verification code').fill(lastCode(phone))
  await page.getByRole('button', { name: 'Verify & place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)

  await otpToggles(page, false, true)
  await cartWith(page, `Otp ${id}`)
  await fillCheckout(page, phone)
  await page.getByRole('button', { name: 'Place order' }).click()
  await alert(page, 'Please enter your email')
  await page.getByLabel('Email (optional)').fill(`Shopper.${id}@Example.com`)
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByText('We sent a 6-digit code to s***@example.com')).toBeVisible()
  await page.getByLabel('Verification code').fill(lastCode(`shopper.${id}@example.com`))
  await page.getByRole('button', { name: 'Verify & place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  await otpToggles(page, false, false)
})

test('every theme renders the storefront accessibly', async ({ page, a11y }) => {
  test.setTimeout(420_000) // every theme × four pages, each audited by axe
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  const id = uid()
  await signedIn(page)
  await createProduct(page, {
    name: `Sale ${id}`,
    price: '100',
    compareAt: '150',
    stock: '4',
    badge: { text: 'Hot', tone: 'success' },
  })
  await editProduct(page, `Sale ${id}`)
  await uploadPhoto(page)
  await createProduct(page, { name: `Out ${id}`, price: '100', stock: '0' })
  const industry = ['thread', 'volt', 'pocket', 'stride', 'bloom', 'tiny', 'hearth', 'folio']
  for (const theme of [
    'organic',
    'attar',
    'ankito',
    'attar-aloy',
    ...industry,
    ...['pulse', 'lumen', 'tanti', 'care'],
    'minimal',
  ]) {
    await page.goto('/admin/design')
    await page.getByLabel('Theme').selectOption(theme)
    await page.getByRole('button', { name: 'Publish' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Published' })).toBeVisible()
    await page.goto(`/search?q=${encodeURIComponent(id)}`)
    await expect(page.getByRole('link', { name: `Sale ${id}` })).toBeVisible()
    await expect(page.getByText('Sold out')).toBeVisible()
    // A3/A4 on every theme's card: saving, the owner's badge, and low stock.
    await expect(page.getByText('Save 33%')).toBeVisible()
    await expect(page.getByText('Hot', { exact: true })).toBeVisible()
    await expect(page.getByText('Only 4 left')).toBeVisible()
    await a11y()
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await a11y()
    await page
      .getByRole('link', { name: `Sale ${id}` })
      .first()
      .click()
    await expect(page.getByRole('heading', { level: 1, name: `Sale ${id}` })).toBeVisible()
    await a11y()
    await page.goto('/missing-page')
    await a11y()
  }
})

test('design editor previews live, warns on low contrast and publishes', async ({ page, a11y }) => {
  // Covers every editor setting plus a second publisher; the editor keeps growing.
  test.setTimeout(60_000)
  await signedIn(page)
  await page.goto('/admin/design')
  await expect(page.getByRole('heading', { level: 1, name: 'Design' })).toBeVisible()
  await a11y('iframe') // the storefront inside the preview is checked on its own
  // The footer settings point to where the footer logo is uploaded.
  await page.getByRole('link', { name: /^Footer logo: upload it/ }).click()
  await expect(page).toHaveURL(/\/admin\/logo#brand-footerLogo$/)
  await expect(page.getByTestId('brand-footerLogo')).toBeInViewport()
  await page.goto('/admin/design')
  await page.locator('#color-accent').fill('#a8763e')
  await page.locator('#color-text').fill('#eeeeee')
  await alert(page, /Low contrast: text/)
  await page.locator('#color-text').fill('#1e2a1c')
  await page.getByLabel('Theme').selectOption('ankito')
  await page.getByLabel('Store name').fill('Ankito')
  await page.getByLabel('Show the shop name as logo text').uncheck()
  await page.getByLabel('Show the shop name as logo text').check()
  await page.getByLabel('Name font').selectOption('dm-serif-display')
  await page.getByLabel('Site font').selectOption('dm-sans')
  await page.locator('#color-button').fill('#3c6430')
  await page.locator('#color-header').fill('#fbf8f2')
  await page.getByLabel('Mode').selectOption('dark')
  await page.getByLabel('Mode').selectOption('light')
  await page.getByLabel(/^Light background/).fill('20')
  await page.getByLabel(/^Warm/).fill('30')
  await page.getByLabel(/^Dark background/).fill('80')
  await page.getByLabel('Let visitors switch light/dark').check()
  await page.getByRole('radio', { name: 'Triangles' }).check()
  await page.getByLabel('Pattern opacity').fill('30')
  await page.getByLabel('Header opacity').fill('90')
  await page.getByLabel('Sticky header').uncheck()
  await page.getByLabel('Card style').selectOption('elevated')
  await page.getByLabel('Product showcase').selectOption('carousel')
  await page.getByLabel('Hover effect').selectOption('zoom')
  await page.getByLabel('Animation').selectOption('smooth')
  await page.getByLabel('Footer text').fill('Handcrafted in Bangladesh')
  await page.getByRole('button', { name: 'Desktop' }).click()
  await page.getByRole('button', { name: 'Mobile' }).click()
  const preview = page.frameLocator('iframe[title="Live preview — not published yet"]')
  await expect
    .poll(() => preview.locator('#rlc-preview').evaluate((e) => e.textContent))
    .toMatch(/--color-accent:#A8763E/)
  // The preview really repaints: its rules beat the page's own (later) <style>.
  const live = (sel: string, prop: string) =>
    preview.locator(sel).evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), prop)
  await expect.poll(() => live('html', '--color-accent')).toBe('#A8763E')
  await expect.poll(() => live('.rlc-pattern', 'opacity')).toBe('0.3')
  await expect.poll(() => live('.rlc-pattern', 'mask-image')).toContain('data:image/svg+xml')
  await page.getByLabel('Footer style').selectOption('centered')
  for (const l of ['categories', 'help links and pages', 'payment methods'])
    await page.getByLabel(`Footer: show ${l}`).uncheck()
  for (const l of [/^Show badges/, 'Show the old price', 'Show the Add to cart button'])
    await page.getByLabel(l).uncheck()
  await page.getByLabel('Per row (phone)').selectOption('1')
  await page.getByLabel('Per row (computer)').selectOption('5')
  await page.getByLabel('Picture shape').selectOption('4:5')
  // A carousel lays cards in one row; the per-row counts apply to the grid showcase.
  await page.getByLabel('Product showcase').selectOption('grid')
  await expect
    .poll(() => preview.locator('#rlc-preview').evaluate((e) => e.textContent))
    .toMatch(/--cols-mobile:1;--cols-desktop:5\}\.rlc-card \.rlc-media\{aspect-ratio:4\/5\}/)
  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Published' })).toBeVisible()
  await page.goto('/')
  const footer = page.getByRole('contentinfo')
  await expect(footer).toHaveAttribute('data-footer', 'centered')
  await expect(footer.getByRole('navigation')).toHaveCount(0)
  await expect(page.getByTestId('footer-payments')).toHaveCount(0)
  await page.goto('/search?q=')
  const cards = page.locator('.rlc-card')
  await expect(cards.first()).toBeVisible()
  await expect(cards.getByRole('button', { name: 'Add to cart' })).toHaveCount(0)
  await expect(cards.locator('s')).toHaveCount(0)
  await expect(cards.getByText(/^Save \d+%$/)).toHaveCount(0)
  await expect(cards.first().locator('.rlc-media')).toHaveCSS('aspect-ratio', '4 / 5')
  const cols = await page
    .locator('.rlc-grid')
    .evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length)
  expect(cols).toBe(page.viewportSize()!.width >= 768 ? 5 : 1)

  await page.goto('/admin/design')
  for (const l of ['categories', 'help links and pages', 'payment methods'])
    await page.getByLabel(`Footer: show ${l}`).check()
  await page.getByLabel('Footer style').selectOption('classic')
  for (const l of [/^Show badges/, 'Show the old price', 'Show the Add to cart button'])
    await page.getByLabel(l).check()
  await page.getByLabel('Per row (phone)').selectOption('2')
  await page.getByLabel('Per row (computer)').selectOption('4')
  await page.getByLabel('Picture shape').selectOption('theme')
  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Published' })).toBeVisible()
  await page.goto('/')
  await expect(page.getByTestId('footer-payments')).toContainText('bKash')
  await page.goto('/search?q=')
  await expect(
    page.locator('.rlc-card').getByRole('button', { name: 'Add to cart' }).first(),
  ).toBeVisible()
  await page.goto('/admin/design')

  // Someone publishes from another tab: this editor is now stale and must not overwrite.
  const other = await page.context().newPage()
  await other.goto('/admin/design')
  await other.getByLabel('Footer text').fill('v2')
  await other.getByRole('button', { name: 'Publish' }).click()
  await expect(other.getByRole('status').filter({ hasText: 'Published' })).toBeVisible()
  await other.close()
  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Settings were changed elsewhere' }),
  ).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Store name')).toHaveValue('Ankito')
})

test('design: owner previews another theme beside the editor and on the site, then applies it', async ({
  page,
  a11y,
}) => {
  test.setTimeout(60_000)
  await signedIn(page)
  await page.goto('/admin/design')
  const live = await page.getByLabel('Theme').inputValue()
  const frame = page.frameLocator('iframe')
  // Picking a theme card shows it in the side preview; visitors still get the live one.
  await page
    .getByRole('group', { name: 'Ready-made looks' })
    .getByRole('button', { name: /Stride/ })
    .click()
  await expect(page.getByTestId('theme-previewing')).toContainText('Previewing Stride')
  await expect(frame.getByTestId('theme-preview-banner')).toBeVisible()
  await expect(page.getByLabel('Theme')).toHaveValue('stride')
  await a11y('iframe')
  // The owner's own browser sees the preview on the site too, with a way out.
  await page.goto('/')
  await expect(page.getByTestId('theme-preview-banner')).toContainText('Stride')
  await a11y()
  await page.getByRole('button', { name: 'Exit preview' }).click()
  await page.waitForURL(/\/admin\/design$/)
  await page.goto('/')
  await expect(page.getByTestId('theme-preview-banner')).toBeHidden()
  // Back to the live theme from the editor.
  await page.goto('/admin/design')
  await page.getByLabel('Theme').selectOption('pulse')
  await expect(frame.getByTestId('theme-preview-banner')).toContainText('Pulse')
  await page.getByRole('button', { name: 'Back to the live theme' }).click()
  await expect(page.getByTestId('theme-previewing')).toBeHidden()
  await expect(page.getByLabel('Theme')).toHaveValue(live)
  await expect(frame.getByTestId('theme-preview-banner')).toBeHidden()
  // Applying it: publish ends the preview and everyone gets the theme.
  await page
    .getByRole('group', { name: 'Ready-made looks' })
    .getByRole('button', { name: /Care/ })
    .click()
  await expect(frame.getByTestId('theme-preview-banner')).toBeVisible()
  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Published' })).toBeVisible()
  await expect(page.getByTestId('theme-previewing')).toBeHidden()
  await page.goto('/')
  await expect(page.getByTestId('theme-preview-banner')).toBeHidden()
  await page.goto('/admin/design')
  await expect(page.getByLabel('Theme')).toHaveValue('care')
  await page.getByLabel('Theme').selectOption(live)
  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Published' })).toBeVisible()
})

test('SEO, messages, plan, help, promotions and more pages', async ({ page, a11y }) => {
  await signedIn(page)
  await page.goto('/admin/seo')
  await a11y()
  await page.getByLabel('Google Analytics 4 Measurement ID').fill('UA-1')
  await page.getByRole('button', { name: 'Save' }).click()
  await alert(page, 'Please check the highlighted fields.')
  await page.getByLabel('Google Analytics 4 Measurement ID').fill('G-7Q2XK1PL0Z')
  await page.getByLabel('Site title template').fill('%s | Ankito')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await page.reload()
  await page.getByLabel('Google Analytics 4 Measurement ID').fill('')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await expect(page.getByText('SEO Pro audit')).toBeVisible()

  await page.goto('/admin/plan')
  await a11y()
  await expect(page.getByTestId('feature-removeBranding')).toContainText('Premium')
  await expect(page.getByRole('link', { name: 'Unlock — contact Root Logic Lab' })).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/\d+$/,
  )

  await page.goto('/admin/help')
  await page.getByRole('link', { name: 'Create a category' }).click()
  await expect(page).toHaveURL(/categories/)
  await page.goto('/admin/promotions')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Slider & banner pictures' }),
  ).toBeVisible()
  await page.goto('/admin/more')
  await page.getByRole('link', { name: 'Help center' }).last().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Help center' })).toBeVisible()
  await page.goto('/admin/orders?status=PENDING&q=0199999')
  await expect(page.getByText('No orders here yet.')).toBeVisible()
})

test('SUPER_ADMIN grants and revokes a premium feature; owners only see locks', async ({
  page,
}) => {
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  const feature = page.getByTestId('feature-removeBranding')
  await feature.getByRole('button', { name: 'Grant' }).click()
  await expect(feature).toContainText('Included')
  await page.goto('/')
  await expect(page.getByText('Powered by © Root Logic Lab')).toHaveCount(0)
  await page.goto('/admin/plan')
  await feature.getByRole('button', { name: 'Revoke' }).click()
  await expect(feature).toContainText('Premium')
  await page.goto('/')
  await expect(page.getByText('Powered by © Root Logic Lab')).toBeVisible()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-ga4InAdmin').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-ga4InAdmin')).toContainText('Included')
  await page.goto('/admin')
  await expect(page.getByText('Included in your plan')).toBeVisible()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-ga4InAdmin').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-ga4InAdmin')).toContainText('Premium')
})

test('features: owner switches modules; paid ones stay locked until SUPER_ADMIN grants them', async ({
  page,
  a11y,
}) => {
  await signedIn(page)
  await page.goto('/admin/features')
  await expect(page.getByRole('heading', { level: 1, name: 'Features' })).toBeVisible()
  await a11y()
  const coupons = page.getByTestId('module-coupons')
  await expect(coupons).toContainText('On')
  await coupons.getByRole('button', { name: 'Turn off' }).click()
  await expect(coupons).toContainText('Off')
  await coupons.getByRole('button', { name: 'Turn on' }).click()
  await expect(coupons).toContainText('On')
  await expect(page.getByTestId('module-reels')).toContainText('Premium')
  await expect(page.getByTestId('module-reels').getByRole('link')).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/\d+$/,
  )

  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-reels').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-reels')).toContainText('Included')
  await page.goto('/admin/features')
  const reels = page.getByTestId('module-reels')
  await expect(reels).toContainText('Off')
  await reels.getByRole('button', { name: 'Turn on' }).click()
  await expect(reels).toContainText('On')
  await reels.getByRole('button', { name: 'Turn off' }).click()
  await expect(reels).toContainText('Off')
  await page.goto('/admin/plan')
  await page.getByTestId('feature-reels').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-reels')).toContainText('Premium')
})

test('layouts: owner previews a niche layout privately, then switches the home page', async ({
  page,
  a11y,
}) => {
  await signedIn(page)
  await page.goto('/admin/layouts')
  await expect(page.getByRole('heading', { level: 1, name: 'Layout gallery' })).toBeVisible()
  await expect(page.getByTestId('layout-general')).toContainText('In use')
  await a11y()
  const fashion = page.getByTestId('layout-fashion')
  await fashion
    .locator('input[name="preset"]')
    .first()
    .evaluate((el) => {
      ;(el as HTMLInputElement).value = 'nope'
    })
  await fashion.getByRole('button', { name: 'Preview' }).click()
  await alert(page, 'That layout does not exist.')

  await page.getByTestId('layout-gadget').getByRole('button', { name: 'Preview' }).click()
  await page.waitForURL((u) => u.pathname === '/')
  const banner = page.getByRole('status').filter({ hasText: 'Only you see this' })
  await expect(banner).toContainText('Gadgets')
  await expect(page.locator('a[href="#products"]')).toHaveCount(0)
  await a11y()
  await banner.getByRole('button', { name: 'Exit preview' }).click()
  await page.waitForURL(/\/admin\/layouts$/)
  await page.goto('/')
  await expect(page.getByText('Only you see this')).toHaveCount(0)
  await expect(page.locator('a[href="#products"]')).toHaveCount(1)

  await page.goto('/admin/layouts')
  await useLayout(page, 'grocery', 'Switch, keep mine')
  await expect(page.getByTestId('layout-grocery')).toContainText('In use')
  await page.goto('/')
  await expect(page.locator('a[href="#products"]')).toHaveCount(0)

  await page.goto('/admin/layouts')
  await useLayout(page, 'general', 'Switch, keep mine')
  await expect(page.getByTestId('layout-general')).toContainText('In use')

  // Any section can be switched off and back on.
  const grid = page.getByTestId('section-product-grid')
  await grid.getByRole('button', { name: 'Turn off' }).click()
  await expect(grid).toContainText('Off')
  await page.goto('/')
  await expect(page.locator('#products')).toHaveCount(0)
  await page.goto('/admin/layouts')
  await page.getByTestId('section-product-grid').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('section-product-grid')).toContainText('On')
  await page.goto('/')
  await expect(page.locator('#products')).toHaveCount(1)
})

test('language texts: owner picks the shop language, rewords labels and turns on Bangla digits', async ({
  page,
  a11y,
}) => {
  const save = async () => {
    await page.getByRole('button', { name: 'Save' }).click()
    await saved(page)
  }
  await signedIn(page)
  await page.goto('/admin/texts')
  await expect(page.getByRole('heading', { level: 1, name: 'Language texts' })).toBeVisible()
  await a11y()
  const cart = page.getByTestId('text-shop.cart')
  await cart.getByRole('textbox').nth(1).fill('ঝুড়ি')
  await page.getByLabel('Bangla', { exact: true }).check()
  await page.getByLabel('Let shoppers switch between English and Bangla').uncheck()
  await page.getByLabel(/Bangla digits/).check()
  await page.getByLabel('Currency sign').selectOption('USD')
  await page.getByLabel('Date format').selectOption('yyyy-MM-dd')
  await save()

  await page.context().clearCookies()
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^ঝুড়ি/ })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Language' })).toHaveCount(0)
  await expect(page.getByText(/^\$[০-৯]/).first()).toBeVisible()
  await a11y()

  // The shop now opens in Bangla; pick English like an owner would before signing in.
  await page.goto('/admin/lang?to=en&back=/admin/login')
  await signedIn(page)
  await page.goto('/admin/texts')
  await page.getByTestId('text-shop.cart').getByRole('textbox').nth(1).fill('')
  await page.getByLabel('English', { exact: true }).check()
  await page.getByLabel('Let shoppers switch between English and Bangla').check()
  await page.getByLabel(/Bangla digits/).uncheck()
  await page.getByLabel('Currency sign').selectOption('BDT')
  await page.getByLabel('Date format').selectOption('d MMM yyyy')
  await save()
  await page.context().clearCookies()
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Cart/ })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Language' })).toBeVisible()
})

test('pages: owner adds standard pages, writes a draft, publishes it and it shows in the footer', async ({
  page,
  a11y,
}) => {
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  await signedIn(page)
  await page.goto('/admin/pages')
  await expect(page.getByRole('heading', { level: 1, name: 'Pages' })).toBeVisible()
  await a11y()
  await page.getByRole('button', { name: 'Add standard pages' }).click()
  await expect(page.getByTestId('page-return-policy')).toContainText('Live')
  await expect(page.getByTestId('page-about')).toBeVisible()

  // Same web address as an existing page.
  await page.getByLabel('Page title').fill('Copy')
  await page.getByLabel('Web address').fill('about')
  await page.getByRole('button', { name: 'Save' }).click()
  await alert(page, 'Another page already uses that web address.')

  await page.getByLabel('Page title').fill('Size guide')
  await page.getByLabel('Web address').fill('size-guide')
  await page
    .getByLabel('Text')
    .fill('## Measure\n\nUse a **soft tape**.\n\n- Chest\n- Length\n\n### Still unsure?\n\nAsk us.')
  await page.getByLabel('Show on the shop').uncheck()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByTestId('page-size-guide')).toContainText('Draft')
  const missing = await page.goto('/page/size-guide')
  expect(missing?.status()).toBe(404)

  await page.goto('/admin/pages')
  await page.getByTestId('page-size-guide').getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'Edit page' })).toBeVisible()
  await page.getByLabel('Show on the shop').check()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByTestId('page-size-guide')).toContainText('Live')

  await page.goto('/')
  await page.getByRole('contentinfo').getByRole('link', { name: 'Size guide' }).click()
  await page.waitForURL(/\/page\/size-guide$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Size guide' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Measure' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 3, name: 'Still unsure?' })).toBeVisible()
  await expect(page.locator('strong', { hasText: 'soft tape' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Chest' })).toBeVisible()
  await a11y()

  await page.goto('/admin/pages')
  await page.getByTestId('page-size-guide').getByRole('link').click()
  await page.getByLabel('Yes, delete this page').check()
  await page.getByRole('button', { name: 'Delete page' }).click()
  await expect(page.getByTestId('page-size-guide')).toHaveCount(0)
})

test('logos: owner uploads a logo and favicon, links a footer logo from Drive, then removes them', async ({
  page,
  a11y,
}) => {
  // The fake Drive file has no thumbnail: its proxy answers 404 (as in the product images test).
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  await signedIn(page)
  await page.goto('/admin/logo')
  await expect(page.getByRole('heading', { name: 'Logos & icon' })).toBeVisible()
  await a11y('iframe')
  const slot = (s: string) => page.getByTestId(`brand-${s}`)
  for (const s of ['logo', 'favicon']) {
    await slot(s)
      .getByLabel('Choose a photo')
      .setInputFiles(await photo('#a8763e'))
    await slot(s).getByRole('button', { name: 'Upload image' }).click()
    await expect(slot(s).getByRole('button', { name: 'Remove' })).toBeVisible()
  }
  await slot('footerLogo')
    .getByLabel(/Google Drive/)
    .fill('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view?usp=sharing')
  await slot('footerLogo').getByRole('button', { name: 'Add' }).click()
  await expect(slot('footerLogo').getByRole('button', { name: 'Remove' })).toBeVisible()

  await page.goto('/')
  await expect(page.getByRole('banner').locator('img[src*="/api/media/"]')).toHaveCount(1)
  await expect(page.getByRole('contentinfo').locator('img[src*="/api/media/"]')).toHaveCount(1)
  await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute('href', /\/api\/media\//)
  await a11y()

  await page.goto('/admin/logo')
  for (const s of ['logo', 'favicon', 'footerLogo']) {
    await slot(s).getByRole('button', { name: 'Remove' }).click()
    await expect(slot(s).getByRole('button', { name: 'Remove' })).toHaveCount(0)
  }
})

test('activity log: a design change is logged with who and where, filtered, and undone', async ({
  page,
  a11y,
}) => {
  await signedIn(page)
  await page.goto('/admin/design')
  const footer = page.getByLabel('Footer text')
  const before = await footer.inputValue()
  await footer.fill('Logged change')
  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Published' })).toBeVisible()

  await page.goto('/admin/activity')
  await expect(page.getByRole('heading', { level: 1, name: 'Activity log' })).toBeVisible()
  await a11y()
  const row = page.getByTestId('activity-row').first()
  await expect(row).toContainText('Design changed')
  await expect(row).toContainText('footer.text')
  // Logged against the signed-in owner, not "System".
  await expect(row).toContainText(e2eEnv.BOOTSTRAP_OWNER_NAME)

  const chips = page.getByRole('navigation', { name: 'Filter by change' })
  await chips.getByRole('link', { name: /^Design changed/ }).click()
  await page.waitForURL(/action=settings\.design/)
  await page.getByLabel('Who').selectOption({ label: e2eEnv.BOOTSTRAP_OWNER_NAME })
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })
  await page.getByLabel('From', { exact: true }).fill(today)
  await page.getByLabel('To', { exact: true }).fill(today)
  await page.getByLabel('Search', { exact: true }).fill('design')
  await page.getByRole('button', { name: 'Apply' }).click()
  await page.waitForURL(/q=design/)
  await expect(page.getByTestId('activity-row').first()).toContainText('Design changed')
  // ✕ empties the search and re-runs the filter without it. The re-run is a full form
  // navigation, which drops this page's browser coverage: answer it 204 (the page stays),
  // then open the same URL with goto, which saves coverage first.
  const cleared = (u: URL) => u.pathname === '/admin/activity' && u.searchParams.get('q') === ''
  await page.route(cleared, (r) => r.fulfill({ status: 204 }), { times: 1 })
  const rerun = page.waitForRequest((r) => cleared(new URL(r.url())))
  await page.getByRole('button', { name: 'Clear search' }).click()
  await page.goto((await rerun).url())
  await page.waitForURL((u) => u.searchParams.get('q') === '')
  // Clearing text that was never applied just empties the box; the page stays put.
  await page.getByLabel('Search', { exact: true }).fill('draft')
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page.getByLabel('Search', { exact: true })).toHaveValue('')
  await expect(page).not.toHaveURL(/q=draft/)
  await chips.getByRole('link', { name: /^All/ }).click()
  await page.waitForURL((u) => !u.searchParams.has('action'))

  await page
    .getByTestId('activity-row')
    .first()
    .getByRole('button', { name: 'Undo this change' })
    .click()
  await expect(page.getByTestId('activity-row').filter({ hasText: 'Undone' }).first()).toBeVisible()
  await page.goto('/admin/design')
  await expect(page.getByLabel('Footer text')).toHaveValue(before)
})

test('activity log: product added and changed are logged; a product change is undone (F3)', async ({
  page,
}) => {
  const name = `Logged ${uid()}`
  await signedIn(page)
  await createProduct(page, { name, price: '100', stock: '2' })
  await editProduct(page, name)
  await page.getByLabel('Price (৳)', { exact: true }).fill('140')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/products$/)

  await page.goto('/admin/activity?action=product.update')
  const row = page.getByTestId('activity-row').first()
  await expect(row).toContainText('Product changed')
  await expect(row).toContainText('price')
  await page.goto('/admin/activity?action=product.create')
  await expect(page.getByTestId('activity-row').first()).toContainText('Product added')
  await expect(
    page.getByTestId('activity-row').first().getByRole('button', { name: 'Undo this change' }),
  ).toHaveCount(0)
  await page.goto('/admin/activity?action=product.update')
  await row.getByRole('button', { name: 'Undo this change' }).click()
  await expect(page.getByTestId('activity-row').filter({ hasText: 'Undone' }).first()).toBeVisible()
  await editProduct(page, name)
  await expect(page.getByLabel('Price (৳)', { exact: true })).toHaveValue('100')
})

test('shop info feeds the help bubble; help bubble and bottom nav follow their feature switches', async ({
  page,
  a11y,
}) => {
  await signedIn(page)
  await page.goto('/admin/store')
  await expect(page.getByRole('heading', { level: 1, name: 'Shop info' })).toBeVisible()
  await a11y()
  await page.getByLabel('Phone', { exact: true }).fill('01711 234567')
  await page.getByLabel('WhatsApp number').fill('01711-234567')
  await page.getByLabel(/Messenger/).fill('ankito.bd')
  await page.getByLabel('Shop address').fill('House 12, Road 3, Mirpur 10, Dhaka')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)

  await page.goto('/')
  await page.locator('details > summary').filter({ hasText: 'Help' }).click()
  await expect(page.getByRole('link', { name: 'Chat on WhatsApp' })).toHaveAttribute(
    'href',
    'https://wa.me/8801711234567',
  )
  await expect(page.getByRole('link', { name: 'Message on Messenger' })).toHaveAttribute(
    'href',
    'https://m.me/ankito.bd',
  )
  await expect(page.getByRole('link', { name: 'Call us' })).toHaveAttribute(
    'href',
    'tel:01711234567',
  )
  await expect(page.getByRole('link', { name: 'Back to top' })).toHaveAttribute('href', '#top')
  await expect(page.locator('nav[aria-label="Quick links"]')).toHaveCount(1)
  await a11y()

  const toggle = async (id: string, to: 'Turn off' | 'Turn on') => {
    await page.goto('/admin/features')
    await page.getByTestId(`module-${id}`).getByRole('button', { name: to }).click()
    await expect(page.getByTestId(`module-${id}`)).toContainText(to === 'Turn off' ? 'Off' : 'On')
  }
  await toggle('helpBubble', 'Turn off')
  await toggle('bottomNav', 'Turn off')
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Back to top' })).toHaveCount(0)
  await expect(page.locator('nav[aria-label="Quick links"]')).toHaveCount(0)
  await toggle('helpBubble', 'Turn on')
  await toggle('bottomNav', 'Turn on')

  // J1 floating buttons + mobile menu tabs.
  const design = async (side: 'left' | 'right', on: boolean) => {
    await page.goto('/admin/design')
    await page.getByLabel('Button side').selectOption(side)
    for (const l of ['List WhatsApp', 'Show Back to top', 'Show Search', 'Show Cart'])
      await page.getByLabel(l).setChecked(on)
    await page.getByRole('button', { name: 'Publish' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Published' })).toBeVisible()
    await page.goto('/')
  }
  await design('left', false)
  await expect(page.getByRole('complementary', { name: 'Help' })).toHaveAttribute(
    'data-side',
    'left',
  )
  await page.locator('details > summary').filter({ hasText: 'Help' }).click()
  await expect(page.getByRole('link', { name: 'Chat on WhatsApp' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Back to top' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Call us' })).toBeVisible()
  const quick = page.locator('nav[aria-label="Quick links"]')
  await expect(quick.locator('a[href="/search"]')).toHaveCount(0)
  await expect(quick.locator('a[href="/track"]')).toHaveCount(1)
  await expect(quick.getByRole('button')).toHaveCount(0)
  await a11y()
  await design('right', true)
  await expect(page.getByRole('complementary', { name: 'Help' })).toHaveAttribute(
    'data-side',
    'right',
  )
  await expect(quick.locator('a[href="/search"]')).toHaveCount(1)
})

test('announcement bar: messages scroll or rotate, link and close are optional, empty hides it', async ({
  page,
  a11y,
}) => {
  await signedIn(page)
  const save = async (messages: string, mode: string, link: string, closable: boolean) => {
    await page.goto('/admin/design')
    await page.getByLabel(/^Messages/).fill(messages)
    await page.getByLabel('Motion').selectOption(mode)
    await page.getByLabel('Link (optional)').fill(link)
    await page.getByLabel('Shoppers can close it').setChecked(closable)
    await page.getByRole('button', { name: 'Save' }).first().click()
  }
  const bar = page.getByRole('complementary', { name: 'Announcements' })

  await save('Free delivery over ৳2,000\n\nEid sale: 15% off attar', 'marquee', '/search', true)
  await saved(page)
  await page.goto('/')
  await expect(bar).toContainText('Eid sale: 15% off attar')
  await expect(bar.getByRole('link')).toHaveAttribute('href', '/search')
  await a11y()
  await bar.getByRole('button', { name: 'Close' }).click()
  await expect(bar).toHaveCount(0)

  await save('Delivery in 24–72 hours', 'rotate', '', false)
  await saved(page)
  await page.goto('/')
  await expect(bar).toContainText('Delivery in 24–72 hours')
  await expect(bar.getByRole('link')).toHaveCount(0)
  await expect(bar.getByRole('button', { name: 'Close' })).toHaveCount(0)

  await save('Bad link', 'rotate', 'javascript:alert(1)', false)
  await expect(page.getByRole('alert')).toBeVisible()
  await save('', 'rotate', '', true)
  await saved(page)
  await page.goto('/')
  await expect(bar).toHaveCount(0)
})

test('messages: channels, templates, and the outbox sends order updates via the cron route', async ({
  page,
  a11y,
}) => {
  test.info().annotations.push({ type: 'allow-status', description: '401' })
  const id = uid()
  await signedIn(page)
  await page.goto('/admin/messages')
  await page.getByLabel('Owner phone (SMS/WhatsApp)').fill('01811111111')
  await page.getByRole('group', { name: 'SMS gateway' }).getByLabel('Send on this channel').check()
  await page
    .getByLabel('Gateway URL')
    .fill('https://sms.example/send?to={{to}}&text={{text}}&key={{apiKey}}')
  await page.getByLabel('API key').fill('secret-key-1')
  await page.getByRole('button', { name: 'Save' }).nth(1).click()
  await saved(page)
  await page.reload()
  await expect(page.getByLabel('API key')).toHaveAttribute(
    'placeholder',
    'Saved — leave blank to keep it',
  )
  await expect(page.getByLabel('API key')).toHaveValue('')
  await page.getByLabel('Sender ID / mask').fill('SHOP')
  await page.getByRole('button', { name: 'Save' }).nth(1).click()
  await saved(page)
  await a11y()

  await page.getByRole('combobox', { name: 'When' }).selectOption('order.placed')
  await page.getByRole('combobox', { name: 'Language' }).selectOption('bn')
  await page.getByRole('button', { name: 'View' }).click()
  await page.waitForURL(/lang=bn/)
  await expect(page.getByLabel('SMS / WhatsApp text')).toHaveValue(/পেয়েছি/)
  await page.getByRole('combobox', { name: 'Language' }).selectOption('en')
  await page.getByRole('button', { name: 'View' }).click()
  await page.waitForURL(/lang=en/)
  await expect(page.getByLabel('SMS / WhatsApp text')).toHaveValue(/We will call to confirm/)
  await page.waitForLoadState('networkidle')
  const custom = 'Thanks! Order #{{orderNo}} ({{total}}) is in. — {{store}}'
  await page.getByLabel('SMS / WhatsApp text').fill(custom)
  await page.getByRole('button', { name: 'Save' }).last().click()
  // Several forms show "Saved" on this page: confirm this one by reloading.
  await expect(async () => {
    await page.reload()
    await expect(page.getByLabel('SMS / WhatsApp text')).toHaveValue(custom, { timeout: 500 })
  }).toPass()

  await createProduct(page, { name: `Msg ${id}`, price: '200', stock: '5' })
  await cartWith(page, `Msg ${id}`)
  await fillCheckout(page)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')

  expect((await page.request.get('/api/cron/outbox')).status()).toBe(401)
  const run = await page.request.get('/api/cron/outbox', {
    headers: { authorization: `Bearer ${e2eEnv.CRON_SECRET}` },
  })
  expect(await run.json()).toMatchObject({ failed: 0 })
  const log = readFileSync(storeEnv().NOTIFY_LOG_FILE, 'utf8')
  expect(log).toContain(`Thanks! Order #${no} (৳260) is in.`)
  expect(log).toContain(`New order #${no}`)
  await page.goto('/admin/messages')
  await expect(page.getByTestId('outbox')).toContainText(`Order #${no}`)
  await expect(page.getByTestId('outbox').getByText('Sent').first()).toBeVisible()
  await page
    .getByRole('group', { name: 'SMS gateway' })
    .getByLabel('Send on this channel')
    .uncheck()
  await page.getByRole('button', { name: 'Save' }).nth(1).click()
  await saved(page)
})

test('insights: GA4 ecommerce events, first-party counts and the dashboard ranges', async ({
  page,
  a11y,
}) => {
  const name = `Stat ${uid()}`
  await signedIn(page)
  await page.goto('/admin/seo')
  await page.getByLabel('Google Analytics 4 Measurement ID').fill('G-TEST12345')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await createProduct(page, { name, price: '300', stock: '9' })

  await page.goto(`/search?q=${encodeURIComponent(name)}`)
  await page.getByRole('link', { name }).first().click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await page.getByRole('button', { name: 'Order now' }).click()
  await page.waitForURL(/\/checkout$/)
  // Enough units to rank first in today's top products whatever other tests sold.
  const line = page.getByRole('group', { name: `Quantity: ${name}` })
  for (let i = 1; i < 5; i++) await line.getByRole('button', { name: '+' }).click()
  await expect(line.locator('output')).toHaveText('5')
  await fillCheckout(page)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const events = await page.evaluate(() =>
    (window.dataLayer ?? [])
      .map((a) => (a as unknown[])[0] === 'event' && (a as unknown[])[1])
      .filter(Boolean),
  )
  expect(events).toEqual(
    expect.arrayContaining(['view_item', 'add_to_cart', 'begin_checkout', 'purchase']),
  )
  await expect(
    page.locator('script[src*="googletagmanager.com/gtag/js?id=G-TEST12345"]'),
  ).toBeAttached({ timeout: 5000 })
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  expect((await page.request.post('/api/beacon', { data: 'not-a-path' })).status()).toBe(204)

  await page.goto(`/admin/orders?q=${no}`)
  await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
  for (const step of ['Confirm order', 'Start processing', 'Mark shipped', 'Mark delivered']) {
    await page.getByRole('button', { name: step }).click()
    await expect(page.getByRole('button', { name: step })).toHaveCount(0)
  }
  await page.goto('/admin?range=today')
  await expect(page.getByTestId('insight-visitors')).not.toHaveText('0')
  await expect(page.getByTestId('insight-ordersDelivered')).not.toHaveText('0')
  await expect(page.getByTestId('top-products')).toContainText(name)
  await a11y()
  for (const range of ['7d', '12m']) {
    await page.getByRole('combobox', { name: 'Period' }).selectOption(range)
    await page.getByRole('button', { name: 'View' }).click()
    await expect(page).toHaveURL(new RegExp(`range=${range}`))
  }
  await page.goto('/admin?range=custom&from=2026-01-10&to=2026-01-01')
  await expect(page.getByRole('alert').filter({ hasText: 'Those dates don’t work' })).toBeVisible()
  await page.goto('/admin?range=custom&from=2020-01-01&to=2020-01-03&group=week')
  await expect(page.getByTestId('insights-range')).toHaveText('2020-01-01 → 2020-01-03')
  await expect(page.getByText('No sales in this period yet.')).toBeVisible()

  await page.goto('/admin/seo')
  await page.getByLabel('Google Analytics 4 Measurement ID').fill('')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
})

test('promotions: every banner kind, the video lock, embeds that load on tap, and video ranges', async ({
  page,
  a11y,
}) => {
  test.setTimeout(90_000) // every banner kind, then the hero slider's autoplay timings
  test.info().annotations.push({ type: 'allow-status', description: '416' })
  const id = uid()
  // No request may carry more than a host lets through at once (Vercel: 4.5 MB), even with
  // phone-sized photos and a video: photos shrink in the browser, videos go up in parts.
  const sent: number[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST') sent.push(r.postDataBuffer()?.length ?? 0)
  })
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await createProduct(page, { name: `Pick ${id}`, price: '100', stock: '3' })
  await editProduct(page, `Pick ${id}`)
  await uploadPhoto(page)
  await createProduct(page, { name: `Plain ${id}`, price: '90', stock: '3' })
  const add = async (kind: string, fill: () => Promise<void>) => {
    await page.goto(`/admin/promotions?kind=${kind}`)
    await fill()
    await page.getByRole('button', { name: 'Add banner' }).click()
    await saved(page)
  }
  await page.goto('/admin/promotions')
  await expect(page.getByText('No banners yet')).toBeVisible()
  await a11y()
  await add('poster', async () => {
    await page.getByLabel('Headline').fill(`Eid ${id}`)
    await page.getByLabel('Sub-text').fill('Up to 20% off')
    await page.getByLabel('Button text').fill('Shop now')
    await page.getByLabel('Button link (e.g. /c/tea or https://…)').fill('/search')
  })
  await add('poster', async () => {
    await page.getByLabel('Background image (optional)').setInputFiles(await photo('#a8763e'))
    await page.getByLabel('Headline').fill(`Puja ${id}`)
  })
  await add('images', async () => {
    await page.getByLabel('Images').setInputFiles([await bigPhoto('jpeg'), await bigPhoto('png')])
    await page.getByLabel('Promo message').fill(`New in ${id}`)
    await page.getByLabel('Button text').fill('See all')
  })
  await add('products', async () => {
    await page.getByLabel(`Pick ${id}`).check()
    await page.getByLabel(`Plain ${id}`).check()
    await page.getByLabel('Promo message').fill(`Picks ${id}`)
    await page.getByLabel('Button text').fill('Buy')
  })
  await add('embed', async () => {
    await page.getByLabel('Video link').fill('https://youtu.be/dQw4w9WgXcQ')
    await page.getByLabel('Caption').fill(`Story ${id}`)
  })
  await add('embed', async () => {
    await page.getByLabel('Video link').fill('https://www.instagram.com/reel/Cx1Yz/')
  })
  await page.goto('/admin/promotions?kind=embed')
  await page.getByLabel('Video link').fill('https://vimeo.com/1')
  await page.getByRole('button', { name: 'Add banner' }).click()
  await expect(
    page.getByRole('alert').filter({ hasText: 'Please check the highlighted fields.' }),
  ).toBeVisible()

  await page.goto('/admin/promotions?kind=video')
  await expect(page.getByText('Premium').first()).toBeVisible()
  // The lock is enforced on the server too: a tampered form is refused.
  await page.goto('/admin/promotions?kind=embed')
  await page.locator('input[name="kind"]').evaluate((e: HTMLInputElement) => (e.value = 'video'))
  await page.getByLabel('Video link').fill('https://youtu.be/dQw4w9WgXcQ')
  await page.getByRole('button', { name: 'Add banner' }).click()
  await expect(
    page.getByRole('alert').filter({ hasText: 'This is a premium feature' }),
  ).toBeVisible()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-videoUploads').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-videoUploads')).toContainText('Included')
  const mp4 = Buffer.concat([
    Buffer.from([0, 0, 0, 0x18]),
    Buffer.from('ftypisom'),
    Buffer.alloc(7 * 1024 * 1024, 1),
  ])
  await add('video', async () => {
    await page
      .getByLabel('Video file')
      .setInputFiles({ name: 'promo.mp4', mimeType: 'video/mp4', buffer: mp4 })
    await page.getByLabel('Caption').fill(`Watch ${id}`)
  })
  await page.goto('/admin/plan')
  await page.getByTestId('feature-videoUploads').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-videoUploads')).toContainText('Premium')
  expect(Math.max(...sent)).toBeLessThan(4.5 * 1024 * 1024)

  await page.goto('/')
  const promos = page.getByRole('region', { name: 'Promotions' })
  for (const text of [
    `Eid ${id}`,
    `Puja ${id}`,
    `New in ${id}`,
    `Picks ${id}`,
    `Story ${id}`,
    `Watch ${id}`,
  ])
    await expect(promos).toContainText(text)
  await a11y()
  await promos.getByRole('button', { name: `Play video: Story ${id}` }).click()
  await expect(
    promos.locator('iframe[src^="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"]'),
  ).toBeAttached()
  const src = (await promos.locator('video').getAttribute('src'))!
  const part = await page.request.get(src, { headers: { range: 'bytes=0-3' } })
  expect(part.status()).toBe(206)
  expect(part.headers()['content-range']).toBe(`bytes 0-3/${mp4.length}`)
  expect(
    (await page.request.get(src, { headers: { range: `bytes=${mp4.length}-` } })).status(),
  ).toBe(416)
  expect((await page.request.get(src)).status()).toBe(200)

  await page.goto('/admin/promotions')
  const row = (text: string) => page.getByTestId('banner-row').filter({ hasText: text })
  await row(`Puja ${id}`).getByRole('button', { name: 'Hide' }).click()
  await expect(row(`Puja ${id}`)).toContainText('Hidden')
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Promotions' })).not.toContainText(`Puja ${id}`)
  await page.goto('/admin/promotions')
  await row(`Puja ${id}`).getByRole('button', { name: 'Show' }).click()
  await expect(row(`Puja ${id}`)).toContainText('Showing')
  const grip = (await page
    .getByRole('listitem')
    .filter({ hasText: `Puja ${id}` })
    .getByRole('button', { name: 'Drag to reorder' })
    .boundingBox())!
  const first = (await page
    .getByRole('listitem')
    .filter({ hasText: `Eid ${id}` })
    .boundingBox())!
  const reordered = page.waitForResponse((r) => r.request().method() === 'POST')
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await page.mouse.down()
  await page.mouse.move(grip.x + grip.width / 2, first.y + first.height / 2, { steps: 12 })
  await page.mouse.up()
  expect((await reordered).ok()).toBe(true)
  // B3: the posters become the hero slider.
  const slider = async (enabled: boolean, effect: string) => {
    await page.goto('/admin/promotions')
    await page.getByLabel(/Show poster banners as a slider/).setChecked(enabled)
    await page.getByLabel(/Seconds per slide/).fill('3')
    await page.getByLabel('Effect').selectOption(effect)
    await page.getByRole('button', { name: 'Save' }).first().click()
    await saved(page)
  }
  await slider(true, 'fade')
  await page.goto('/')
  const hero = page.getByRole('region', { name: 'Featured' })
  await expect(hero).toContainText(`Eid ${id}`)
  await expect(hero).toContainText(`Puja ${id}`)
  await expect(page.getByRole('region', { name: 'Promotions' })).not.toContainText(`Eid ${id}`)
  await a11y()
  const dot = (i: number) => hero.getByRole('button', { name: `Slide ${i} of 2`, exact: true })
  await expect(dot(1)).toHaveAttribute('aria-current', 'true')
  // Autoplay moves on by itself (3 s per slide).
  await expect(dot(2)).toHaveAttribute('aria-current', 'true', { timeout: 8000 })
  await hero.getByRole('button', { name: 'Next slide' }).click()
  await expect(dot(1)).toHaveAttribute('aria-current', 'true')
  await hero.getByRole('button', { name: 'Previous slide' }).click()
  await expect(dot(2)).toHaveAttribute('aria-current', 'true')
  await dot(1).click()
  await expect(dot(1)).toHaveAttribute('aria-current', 'true')
  await dot(1).blur()
  await page.mouse.move(0, 0)
  // Reduced motion: no autoplay.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await page.waitForTimeout(4000)
  await expect(dot(1)).toHaveAttribute('aria-current', 'true')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await slider(true, 'slide')
  await page.goto('/')
  await expect(hero).toHaveAttribute('data-effect', 'slide')
  await slider(false, 'slide')
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Featured' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Promotions' })).toContainText(`Eid ${id}`)
  await page.goto('/admin/promotions')

  // Leave the home page clean for whatever runs next.
  while ((await page.getByTestId('banner-row').count()) > 0) {
    const n = await page.getByTestId('banner-row').count()
    await page.getByTestId('banner-row').first().getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByTestId('banner-row')).toHaveCount(n - 1)
  }
  await expect(page.getByText('No banners yet')).toBeVisible()
})

test('product page: gallery arrows and thumbnails, fit and thumbnail settings, share, quantity (A12)', async ({
  page,
  context,
  a11y,
}) => {
  const id = uid()
  const [two, one] = [`Gallery ${id}`, `Single ${id}`]
  await signedIn(page)
  await createProduct(page, { name: two, price: '250', stock: '3' })
  await editProduct(page, two)
  await uploadPhoto(page)
  await uploadPhoto(page, '#a8763e')
  await createProduct(page, { name: one, price: '90', stock: '1' })
  await editProduct(page, one)
  await uploadPhoto(page)

  const design = async (fit: string, thumbs: string) => {
    await page.goto('/admin/design')
    await page.getByLabel('Picture fit').selectOption(fit)
    await page.getByLabel('Thumbnails').selectOption(thumbs)
    await page.getByRole('button', { name: 'Publish' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Published' })).toBeVisible()
  }
  await design('contain', 'side')
  const url = (name: string) => `/p/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  await page.goto(url(two))
  await page.waitForLoadState('networkidle')
  await expect(page.locator('[data-fit="contain"][data-thumbs="side"]')).toHaveCount(1)
  const prev = page.getByRole('button', { name: 'Previous photo' })
  const next = page.getByRole('button', { name: 'Next photo' })
  await expect(prev).toBeDisabled()
  await next.click()
  await expect(page.getByRole('button', { name: 'Photo 2' })).toHaveAttribute(
    'aria-current',
    'true',
  )
  await expect(next).toBeDisabled()
  await prev.click()
  await expect(page.getByRole('button', { name: 'Photo 1' })).toHaveAttribute(
    'aria-current',
    'true',
  )
  await page.getByRole('button', { name: 'Photo 2' }).click()
  await expect(prev).toBeEnabled()
  await a11y()

  const share = page.getByRole('group', { name: 'Share' })
  await expect(share.getByRole('link', { name: 'Share on WhatsApp' })).toHaveAttribute(
    'href',
    new RegExp(`^https://wa\\.me/\\?text=.*${encodeURIComponent(url(two))}$`),
  )
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await share.getByRole('button', { name: 'Copy link' }).click()
  await expect(share.getByText('Link copied')).toBeVisible()

  const qty = page.getByRole('group', { name: 'Quantity', exact: true })
  for (const b of ['+', '+', '+', '−'] as const) await qty.getByRole('button', { name: b }).click()
  await expect(qty.locator('output')).toHaveText('2')
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await expect(page.getByTestId('cart-subtotal')).toHaveText('৳500')

  await page.goto(url(one))
  await expect(page.getByRole('button', { name: 'Next photo' })).toHaveCount(0)
  await design('cover', 'below')
})

test('screenshot reviews: owner uploads chat screenshots, product pages show them (A7)', async ({
  page,
  a11y,
}) => {
  const name = `Proof ${uid()}`
  await signedIn(page)
  await createProduct(page, { name, price: '120', stock: '2' })
  await page.goto('/admin/reviews')
  const shots = page.getByTestId('screenshots').getByRole('listitem')
  for (const [caption, color] of [
    ['From WhatsApp', '#25d366'],
    ['', '#0084ff'],
  ]) {
    const n = await shots.count()
    await page.getByLabel(/^Screenshot \(/).setInputFiles(await photo(color))
    await page.getByLabel('Caption (optional)').fill(caption!)
    await page.getByRole('button', { name: 'Upload screenshot' }).click()
    await expect(shots).toHaveCount(n + 1)
  }
  await a11y()

  const url = `/p/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  await page.goto(url)
  const strip = page.getByRole('region', { name: 'What customers say' })
  await expect(strip.locator('img')).toHaveCount(2)
  await expect(strip).toContainText('From WhatsApp')
  await a11y()

  await page.goto('/admin/reviews')
  while ((await shots.count()) > 0) {
    const n = await shots.count()
    await shots.first().getByRole('button', { name: 'Remove' }).click()
    await expect(shots).toHaveCount(n - 1)
  }
  await page.goto(url)
  await expect(page.getByRole('region', { name: 'What customers say' })).toHaveCount(0)
})

test('wishlist: save on the product page, header count, move to cart, remove, feature switch (A10)', async ({
  page,
  a11y,
}) => {
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  const name = `Wish ${uid()}`
  const url = `/p/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  await signedIn(page)
  await createProduct(page, { name, price: '320', stock: '4' })
  await page.goto(url)
  await page.waitForLoadState('networkidle')
  const save = page.getByRole('button', { name: /wishlist/ })
  const count = (n: number) => page.getByRole('link', { name: `Wishlist (${n})` })
  await expect(count(0)).toBeVisible()
  await save.click()
  await expect(save).toHaveAttribute('aria-pressed', 'true')
  await expect(save).toHaveText('Saved to wishlist')
  await expect(count(1)).toBeVisible()
  await save.click()
  await expect(count(0)).toBeVisible()
  await save.click()
  await a11y()

  await page.goto('/wishlist')
  const list = page.locator('main li')
  await expect(list.getByRole('link', { name })).toBeVisible()
  await a11y()
  await list.getByRole('button', { name: 'Move to cart' }).click()
  await expect(page.getByTestId('cart-subtotal')).toHaveText('৳320')
  await page.keyboard.press('Escape')
  await expect(page.getByText('Nothing saved yet')).toBeVisible()

  await page.goto(url)
  await page.waitForLoadState('networkidle')
  await save.click()
  await page.goto('/wishlist')
  await list.getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByText('Nothing saved yet')).toBeVisible()
  await page.evaluate(() => localStorage.setItem('rlc-wishlist', '{oops'))
  await page.reload()
  await expect(page.getByText('Nothing saved yet')).toBeVisible()

  const toggle = async (to: 'Turn off' | 'Turn on') => {
    await page.goto('/admin/features')
    await page.getByTestId('module-wishlist').getByRole('button', { name: to }).click()
    await expect(page.getByTestId('module-wishlist')).toContainText(
      to === 'Turn off' ? 'Off' : 'On',
    )
  }
  await toggle('Turn off')
  expect((await page.goto('/wishlist'))!.status()).toBe(404)
  await page.goto(url)
  await expect(page.getByRole('button', { name: /wishlist/ })).toHaveCount(0)
  await toggle('Turn on')
})

test('home builder: new sections, order, category row count; trust strip and budget bands (B5, B6, B12)', async ({
  page,
  a11y,
}) => {
  await signedIn(page)
  // Category photo tiles: one category with a photographed product, one without a photo.
  const id = uid()
  const [shot, plain] = [`Tiles ${id}`, `Plain ${id}`]
  for (const c of [shot, plain]) {
    await page.goto('/admin/categories')
    await page.getByLabel('Category name').fill(c)
    await page.getByRole('button', { name: 'Add category' }).click()
    await expect(page.getByRole('link', { name: c })).toBeVisible()
    await createProduct(page, { name: `${c} item`, price: '100', stock: '3', category: c })
  }
  await editProduct(page, `${shot} item`)
  await uploadPhoto(page)
  // The brands row shows once the shop has a brand.
  await page.goto('/admin/brands')
  await page.getByLabel('Brand name').fill(`Brand ${id}`)
  await page.getByRole('button', { name: 'Add brand' }).click()
  await expect(page.getByRole('link', { name: `Brand ${id}` })).toBeVisible()

  await page.goto('/admin/layouts')
  const row = (id: string) => page.getByTestId(`section-${id}`)
  await expect(row('trust-strip')).toContainText('Off')
  for (const id of [
    'category-tiles',
    'category-rows',
    'brands',
    'budget-bands',
    'trust-strip',
    'screenshot-reviews',
  ]) {
    await row(id).getByRole('button', { name: 'Turn on' }).click()
    await expect(row(id)).toContainText('On')
  }
  await row('category-rows').getByLabel('Products per row').fill('2')
  await row('category-rows').getByRole('button', { name: 'Save' }).click()
  await page.reload()
  await expect(row('category-rows').getByLabel('Products per row')).toHaveValue('2')
  await a11y()
  // Drag "Verified business" up one place; the order is saved.
  const item = page.getByRole('listitem').filter({ has: row('trust-strip') })
  const above = item.locator('xpath=preceding-sibling::li[1]')
  const before = await above.getByTestId(/^section-/).getAttribute('data-testid')
  const from = (await item.getByRole('button', { name: 'Drag to reorder' }).boundingBox())!
  const to = (await above.boundingBox())!
  const posted = page.waitForResponse((r) => r.request().method() === 'POST')
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2, to.y + to.height / 2, { steps: 12 })
  await page.mouse.up()
  expect((await posted).ok()).toBe(true)
  await page.reload()
  await expect(
    page
      .getByRole('listitem')
      .filter({ has: page.getByTestId(before!) })
      .locator('xpath=preceding-sibling::li[1]'),
  ).toContainText('Verified business')

  // Nothing filled in yet: the trust strip and budget bands stay hidden.
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Verified business' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Shop by budget' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Shop by brand' })).toBeVisible()
  const tiles = page.getByRole('region', { name: 'Shop by category' })
  await expect(tiles.getByRole('link', { name: `${shot} 1 items` })).toBeVisible()
  await expect(tiles.getByRole('link', { name: `${shot} 1 items` }).locator('img')).toHaveCount(1)
  await expect(tiles.getByRole('link', { name: `${plain} 1 items` }).locator('img')).toHaveCount(0)
  await tiles.getByRole('link', { name: `${shot} 1 items` }).click()
  await expect(page.getByRole('heading', { level: 1, name: shot })).toBeVisible()
  await page.goto('/')
  const rows = page.locator('section[aria-labelledby^="row-"]')
  await expect(rows.first()).toBeVisible()
  expect(await rows.first().locator('.rlc-card').count()).toBeLessThanOrEqual(2)
  await expect(rows.first().getByRole('link', { name: /^Shop .* →$/ })).toBeVisible()

  await page.goto('/admin/store')
  await page.getByLabel('Trade licence no.').fill('TRAD/DNCC/123456')
  await page.getByLabel('TIN', { exact: true }).fill('123456789012')
  await page.getByLabel('Warranty / replacement policy').fill('7-day replacement on damaged items')
  await page.getByLabel('Shop by budget').fill('Under ৳500: 500\nUnder ৳200: 200')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await page.goto('/')
  const trust = page.getByRole('region', { name: 'Verified business' })
  await expect(trust).toContainText('TRAD/DNCC/123456')
  await expect(trust).toContainText('7-day replacement')
  await expect(page.getByRole('link', { name: 'Under ৳200' })).toHaveAttribute(
    'href',
    '/search?max=200',
  )
  await a11y()

  // Certificates open full size from the strip; the strip can also sit above every page's footer.
  await page.goto('/admin/store')
  await page.getByLabel('Certificate photo').setInputFiles(await photo('#c9a45c'))
  await page.getByLabel(/^What it is/).fill('Trade licence 2026')
  await page.getByRole('button', { name: 'Add certificate' }).click()
  await expect(page.getByTestId('admin-certificates')).toContainText('Trade licence 2026')
  await page.getByLabel(/above the footer on every page/).check()
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await page.goto('/track')
  const strip = page.getByRole('region', { name: 'Verified business' })
  await expect(strip).toHaveCount(1)
  await strip.getByRole('button', { name: 'Trade licence 2026' }).click()
  const viewer = page.getByRole('dialog', { name: 'Trade licence 2026' })
  await expect(viewer).toBeVisible()
  await a11y()
  await viewer.getByRole('button', { name: 'Close' }).click()
  await expect(viewer).toBeHidden()
  // The design page points to where checkout, order buttons and thank-you are set.
  await page.goto('/admin/design')
  await page.getByRole('link', { name: 'Thank-you page' }).click()
  await expect(page).toHaveURL(/\/admin\/store#thank-you$/)
  await page.getByRole('button', { name: 'Remove Trade licence 2026' }).click()
  await expect(page.getByTestId('admin-certificates')).toBeEmpty()
  await page.getByLabel(/above the footer on every page/).uncheck()
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)

  // Back to how other tests expect the shop.
  await page.goto('/admin/store')
  for (const l of ['Trade licence no.', 'Warranty / replacement policy', 'Shop by budget'])
    await page.getByLabel(l).fill('')
  await page.getByLabel('TIN', { exact: true }).fill('')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await page.goto('/admin/layouts')
  for (const id of [
    'category-tiles',
    'category-rows',
    'brands',
    'budget-bands',
    'trust-strip',
    'screenshot-reviews',
  ])
    await row(id).getByRole('button', { name: 'Turn off' }).click()
  await expect(row('trust-strip')).toContainText('Off')
})

test('checkout: extra fields from Shop info, edit lines in checkout, the big button (C6, C18, C19)', async ({
  page,
  a11y,
}) => {
  const id = uid()
  const [a, b] = [`Checkout A ${id}`, `Checkout B ${id}`]
  await signedIn(page)
  const fields = async (email: string, on: boolean) => {
    await page.goto('/admin/store')
    await page.getByLabel('Email at checkout').selectOption(email)
    for (const l of ['Ask for a preferred delivery time', 'Offer gift wrap'])
      await page.getByLabel(l).setChecked(on)
    await page.getByRole('button', { name: 'Save' }).click()
    await saved(page)
  }
  await fields('required', true)
  await createProduct(page, { name: a, price: '100', stock: '5' })
  await createProduct(page, { name: b, price: '250', stock: '5' })
  const url = (n: string) => `/p/${n.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  await page.goto(url(a))
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await page.goto(url(b))
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Order now' }).click()
  await page.waitForURL(/\/checkout$/)

  const total = page.getByTestId('checkout-total')
  await expect(total).toHaveText('৳350')
  const line = (n: string) => page.getByRole('group', { name: `Quantity: ${n}` })
  await line(b).getByRole('button', { name: '+' }).click()
  await expect(total).toHaveText('৳600')
  await line(b).getByRole('button', { name: '−' }).click()
  await line(a).getByRole('button', { name: 'Remove' }).click()
  await expect(line(a).getByRole('button', { name: 'Tap again to remove' })).toBeVisible()
  await line(a).getByRole('button', { name: 'Tap again to remove' }).click()
  await expect(line(a)).toHaveCount(0)
  await expect(total).toHaveText('৳250')
  await a11y()

  await fillCheckout(page)
  // The browser asks for the email too; without it the server still says so.
  await page.getByLabel('Email', { exact: true }).evaluate((e) => e.removeAttribute('required'))
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Please add your email.' })).toBeVisible()
  await page.getByLabel('Email', { exact: true }).fill('rahim@example.com')
  await page.getByLabel('Second phone (optional)').fill('01812345678')
  await page.getByLabel('Preferred delivery time').selectOption('evening')
  await page.getByLabel('Gift wrap this order').check()
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')

  await page.goto(`/admin/orders?q=${no}`)
  await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
  const extras = page.getByTestId('order-extras')
  await expect(extras).toContainText('01812345678')
  await expect(extras).toContainText('Evening (5–9)')
  await expect(extras).toContainText('Gift wrap')
  await page.getByRole('button', { name: 'Cancel order' }).click()
  await expect(page.getByTestId('order-events')).toContainText('Cancelled')

  await fields('optional', false)
  await page.goto('/admin/store')
  await page.getByLabel('Email at checkout').selectOption('off')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await page.goto(url(a))
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Order now' }).click()
  await page.waitForURL(/\/checkout$/)
  await expect(page.getByLabel(/^Email/)).toHaveCount(0)
  await fields('optional', false)
})

test('coupons: percent, fixed and automatic free delivery; checkout code box, order and invoice show the discount (C2)', async ({
  page,
  a11y,
}) => {
  const id = uid()
    .replace(/[^a-z0-9]/gi, '')
    .slice(-6)
    .toUpperCase()
  const name = `Coupon item ${id}`
  await signedIn(page)
  await createProduct(page, { name, price: '500', stock: '9' })
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })
  const add = async (fill: () => Promise<void>) => {
    await page.goto('/admin/coupons')
    await expect(page.getByRole('heading', { name: 'Add coupon' })).toBeVisible()
    await fill()
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page).toHaveURL(/\/admin\/coupons$/)
  }
  await add(async () => {
    await page.getByLabel(/^Code/).fill(`save10-${id}`)
    await page.getByLabel('How much (percent or ৳)').fill('10')
    await page.getByLabel('Minimum order (৳, optional)').fill('100')
    await page.getByLabel('Starts').fill(today)
    await page.getByLabel('Ends').fill('2099-12-31')
    await page.getByLabel('Total uses (optional)').fill('5')
    await page.getByLabel('Uses per phone (optional)').fill('2')
    await page.getByLabel('Only these products (optional)').selectOption({ label: name })
  })
  await add(async () => {
    await page.getByLabel(/^Code/).fill(`FLAT-${id}`)
    await page.getByLabel('Type').selectOption('fixed')
    await page.getByLabel('How much (percent or ৳)').fill('50')
  })
  await add(async () => {
    await page.getByLabel(/^Code/).fill(`SHIP-${id}`)
    await page.getByLabel('Type').selectOption('free_shipping')
    await page.getByLabel('Apply automatically (no code needed)').check()
  })
  const row = (code: string) => page.getByRole('link', { name: new RegExp(code) })
  await expect(row(`SAVE10-${id}`)).toContainText('10%')
  await expect(row(`FLAT-${id}`)).toContainText('৳50')
  await expect(row(`SHIP-${id}`)).toContainText('Free delivery')
  await a11y()
  await row(`SAVE10-${id}`).click()
  await expect(page.getByLabel('Ends')).toHaveValue('2099-12-31')
  await expect(page.getByLabel('Total uses (optional)')).toHaveValue('5')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/\/admin\/coupons$/)
  await row(`FLAT-${id}`).click()
  await expect(page.getByLabel('How much (percent or ৳)')).toHaveValue('50')
  await expect(page.getByLabel('Starts')).toHaveValue('')

  await page.goto(`/p/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`)
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Order now' }).click()
  await page.waitForURL(/\/checkout$/)
  const total = page.getByTestId('checkout-total')
  const apply = page.getByRole('button', { name: 'Apply', exact: true })
  // Free delivery needs a district; choosing one prices the code again by itself.
  await apply.click()
  await expect(page.getByRole('alert').filter({ hasText: 'Choose your district' })).toBeVisible()
  // No code typed: the automatic free delivery.
  await page.getByLabel('District').fill('Khulna')
  await expect(page.getByTestId('checkout-discount')).toContainText(`SHIP-${id}`)
  await expect(total).toHaveText('৳500')
  await page.getByLabel('Have a code?').fill('nope')
  await apply.click()
  const bad = page.getByRole('alert').filter({ hasText: 'That code doesn’t work' })
  await expect(bad).toBeVisible()
  // Emptying the box clears the stale error; Enter in it checks the code, never places the order.
  await page.getByLabel('Have a code?').fill('')
  await expect(bad).toHaveCount(0)
  await page.getByLabel('Have a code?').pressSequentially('nope')
  await page.getByLabel('Have a code?').press('Enter')
  await expect(bad).toBeVisible()
  await expect(page).toHaveURL(/\/checkout$/)
  await fillCheckout(page, '01633' + String(Date.now()).slice(-6))
  await page.getByLabel('Have a code?').fill(`save10-${id}`)
  await apply.click()
  await expect(page.getByTestId('checkout-discount')).toContainText('−৳50')
  await expect(total).toHaveText('৳510')
  await a11y()
  // A changed cart drops the old quote; placing re-prices anyway.
  await page
    .getByRole('group', { name: `Quantity: ${name}` })
    .getByRole('button', { name: '+' })
    .click()
  await expect(page.getByTestId('checkout-discount')).toHaveCount(0)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  await page.goto(`/admin/orders?q=${no}`)
  await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
  await expect(page.getByTestId('order-discount')).toHaveText('−৳100')
  await expect(page.getByTestId('order-total')).toHaveText('৳960')
  const orderUrl = page.url()
  await page.getByRole('link', { name: 'Print invoice' }).click()
  await expect(page.getByText(`Discount · SAVE10-${id}`)).toBeVisible()
  await page.goto(orderUrl)
  await page.getByRole('button', { name: 'Cancel order' }).click()
  await expect(page.getByTestId('order-events')).toContainText('Cancelled')

  // Back to normal for later tests: the automatic coupon off; the module switch works.
  await page.goto('/admin/coupons')
  await row(`SHIP-${id}`).click()
  await expect(page.getByRole('heading', { name: 'Edit coupon' })).toBeVisible()
  // The form shows this coupon's saved values, not the last one opened.
  await expect(page.getByLabel('Type')).toHaveValue('free_shipping')
  await expect(page.getByLabel('Apply automatically (no code needed)')).toBeChecked()
  await page.getByLabel('Active').uncheck()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(row(`SHIP-${id}`)).toContainText('Off')
  const toggle = async (to: 'Turn off' | 'Turn on') => {
    await page.goto('/admin/features')
    await page.getByTestId('module-coupons').getByRole('button', { name: to }).click()
    await expect(page.getByTestId('module-coupons')).toContainText(to === 'Turn off' ? 'Off' : 'On')
  }
  await toggle('Turn off')
  await page.goto(`/p/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`)
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Order now' }).click()
  await page.waitForURL(/\/checkout$/)
  await expect(page.getByTestId('checkout-total')).toBeVisible()
  await expect(page.getByLabel('Have a code?')).toHaveCount(0)
  await toggle('Turn on')
})

test('free delivery rule with the cart hint; per-product quantity and order limits (C3, C7)', async ({
  page,
  a11y,
}) => {
  const name = `Limited ${uid()}`
  const url = `/p/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  await signedIn(page)
  const rules = async (free: string, max: string) => {
    await page.goto('/admin/store')
    await page.getByLabel('Free above (৳, optional)').fill(free)
    await page.getByLabel('Maximum order (৳, optional)').fill(max)
    await page.getByRole('button', { name: 'Save' }).click()
    await saved(page)
  }
  await rules('1000', '3000')
  await page.goto('/admin/store')
  await expect(page.getByLabel('Free above (৳, optional)')).toHaveValue('1000')
  await a11y()
  await createProduct(page, { name, price: '400', stock: '9' })
  await editProduct(page, name)
  await page.getByLabel('Minimum per order (optional)').fill('2')
  await page.getByLabel('Maximum per order (optional)').fill('5')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/products$/)
  await editProduct(page, name)
  await expect(page.getByLabel('Minimum per order (optional)')).toHaveValue('2')

  await page.goto(url)
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await expect(page.getByTestId('free-hint')).toHaveText('Add ৳600 more for free delivery')
  await a11y()
  await page.getByRole('link', { name: 'Checkout' }).click()
  await page.waitForURL(/\/checkout$/)
  await fillCheckout(page)
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'needs a bigger quantity' })).toBeVisible()
  const line = page.getByRole('group', { name: `Quantity: ${name}` })
  for (let i = 0; i < 2; i++) await line.getByRole('button', { name: '+' }).click()
  // ৳1,200 is over ৳1,000: delivery is free, the total is the goods alone.
  await expect(page.getByTestId('checkout-total')).toHaveText('৳1,200')
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  await page.goto(`/admin/orders?q=${no}`)
  await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
  await expect(page.getByTestId('order-total')).toHaveText('৳1,200')
  await page.getByRole('button', { name: 'Cancel order' }).click()
  await expect(page.getByTestId('order-events')).toContainText('Cancelled')

  await page.goto(url)
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await page.getByRole('dialog', { name: 'Cart' }).getByRole('button', { name: '+' }).click()
  await page.getByRole('dialog', { name: 'Cart' }).getByRole('button', { name: '+' }).click()
  await expect(page.getByTestId('free-hint')).toHaveText('🎉 Your delivery is free')
  await rules('', '')

  // The owner sets what each area pays; checkout charges it.
  const charge = page.getByLabel('Outside Dhaka (৳)')
  const setCharge = async (v: string) => {
    await page.goto('/admin/store')
    await charge.fill(v)
    await page.getByRole('button', { name: 'Save' }).click()
    await saved(page)
  }
  await page.goto('/admin/store')
  const before = await charge.inputValue()
  await setCharge('150')
  await page.goto('/checkout')
  await page.getByLabel('District').fill('Khulna')
  await expect(page.getByTestId('checkout-total')).toHaveText('৳1,350')
  await setCharge(before)
})

test('district list at checkout sets the delivery charge; the owner can fix it on the order (C4, C17)', async ({
  page,
  a11y,
}) => {
  const name = `Zoned ${uid()}`
  await signedIn(page)
  const setup = async (khulna: string) => {
    await page.goto('/admin/store')
    await page.getByText('Zone by district').click()
    await page.getByLabel('Khulna · খুলনা').selectOption({ label: khulna })
    await page.getByRole('button', { name: 'Save' }).click()
    await saved(page)
  }
  await setup('Inside Dhaka')
  await page.goto('/admin/store')
  await expect(page.getByLabel('Khulna · খুলনা')).toHaveValue('inside-dhaka')
  await expect(page.getByLabel('Zone for every other district')).toHaveValue('outside-dhaka')
  await a11y()

  await createProduct(page, { name, price: '200', stock: '5' })
  await page.goto(`/p/${slug(name)}`)
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await page.goto('/checkout')
  const district = page.getByLabel('District')
  const list = page.getByRole('listbox')
  const delivery = page.getByTestId('zone-detected')
  // Nobody is asked for a zone, and nothing is charged before there is a district.
  await expect(page.getByRole('radio', { name: /Dhaka/ })).toHaveCount(0)
  await expect(page.getByTestId('checkout-total')).toHaveText('৳200')
  await district.click()
  await expect(list.getByRole('option')).toHaveCount(64)
  await a11y()
  await district.pressSequentially('nowhere')
  await expect(page.getByText('No match. Check the spelling.')).toBeVisible()
  await district.press('Enter')
  await expect(page).toHaveURL(/\/checkout$/)
  await district.fill('খুল')
  await expect(list.getByRole('option')).toHaveCount(1)
  await list.getByRole('option', { name: 'Khulna · খুলনা' }).click()
  await expect(list).toHaveCount(0)
  await expect(district).toHaveValue('Khulna')
  await expect(delivery).toHaveText('Delivery · Inside Dhaka')
  await expect(page.getByTestId('checkout-total')).toHaveText('৳260')
  // A Bangla shop gets the Bangla name.
  await page.goto('/admin/lang?to=bn&back=/checkout')
  await page.locator('#district').fill('khul')
  await list.getByRole('option').first().click()
  await expect(page.locator('#district')).toHaveValue('খুলনা')
  await expect(page.getByTestId('checkout-total')).toHaveText('৳260')
  await page.goto('/admin/lang?to=en&back=/checkout')
  // By keyboard: the arrows open and move, Enter picks, Escape only closes.
  await district.press('ArrowDown')
  await expect(list).toBeVisible()
  await district.press('Escape')
  await expect(list).toHaveCount(0)
  // Closed but still in the box: an arrow or a tap brings the list back.
  await district.press('ArrowDown')
  await expect(list).toBeVisible()
  await district.press('Escape')
  await expect(list).toHaveCount(0)
  await district.click()
  await expect(list).toBeVisible()
  await district.fill('raj')
  await district.press('ArrowDown')
  await district.press('ArrowUp')
  await district.press('Enter')
  await expect(district).toHaveValue('Rajbari')
  await expect(delivery).toHaveText('Delivery · Outside Dhaka')
  await expect(page.getByTestId('checkout-total')).toHaveText('৳330')
  // A kept district sets the charge again after a reload.
  await page.reload()
  await expect(delivery).toHaveText('Delivery · Outside Dhaka')
  await fillCheckout(page)
  await district.fill('Nowhere')
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Choose your district' })).toBeVisible()
  await district.fill('Dhaka')
  await a11y()
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  await page.goto(`/admin/orders?q=${no}`)
  await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
  await expect(page.getByTestId('order-total')).toHaveText('৳260')
  const zone = page.getByLabel('Delivery zone')
  const picked = zone.locator('option:checked')
  const total = page.getByTestId('order-total')
  const save = page.locator('form').filter({ has: zone }).getByRole('button', { name: 'Save' })
  await zone.selectOption({ label: 'Outside Dhaka — ৳130' })
  await save.click()
  await expect(total).toHaveText('৳330')
  // A new district on the order brings its own zone; half a name changes nothing.
  await district.fill('Khul')
  await expect(picked).toHaveText('Outside Dhaka')
  await district.fill('Khulna')
  await expect(picked).toHaveText('Inside Dhaka — ৳60')
  // Back to the saved district: the zone staff chose for it stays.
  await district.fill('Dhaka')
  await expect(picked).toHaveText('Outside Dhaka')
  await district.fill('Barishal')
  await expect(picked).toHaveText('Outside Dhaka')
  await district.fill('Khulna')
  await save.click()
  await expect(total).toHaveText('৳260')
  await expect(picked).toHaveText('Inside Dhaka')
  await district.fill('Barishal')
  await save.click()
  await expect(total).toHaveText('৳330')
  // Staff have the last word, and a later edit of something else keeps it.
  await zone.selectOption({ label: 'Inside Dhaka — ৳60' })
  await save.click()
  await expect(total).toHaveText('৳260')
  await page.getByLabel('Area / Thana').fill('Sadar')
  await save.click()
  await expect(page.getByText(/Sadar, Barishal/)).toBeVisible()
  await expect(total).toHaveText('৳260')
  await expect(picked).toHaveText('Inside Dhaka')
  await a11y()
  await page.getByRole('button', { name: 'Cancel order' }).click()
  await expect(page.getByTestId('order-events')).toContainText('Cancelled')
  await setup('Same as every other district')
})

test('thank-you page: owner texts, colour and buttons; the placing browser sees its order (C10)', async ({
  page,
  a11y,
  browser,
}) => {
  const name = `Thanks ${uid()}`
  await signedIn(page)
  await page.goto('/admin/store')
  const original = await page.getByLabel('WhatsApp number').inputValue()
  type Thanks = { heading: string; message: string; accent: string; home: boolean; wa: string }
  const thanks = async (v: Thanks) => {
    await page.goto('/admin/store')
    await page.getByLabel('WhatsApp number').fill(v.wa)
    await page.getByLabel('Heading', { exact: true }).fill(v.heading)
    await page.getByLabel('Message (optional)').fill(v.message)
    await page.getByLabel('Accent colour (optional, e.g. #1f7a4d)').fill(v.accent)
    await page.getByLabel('Show “Back to the shop”').setChecked(v.home)
    await page.getByRole('button', { name: 'Save' }).click()
    await saved(page)
  }
  const plain = { heading: '', message: '', accent: '', home: true }
  // Defaults, no WhatsApp; without the placing cookie only the number shows.
  await thanks({ ...plain, wa: '' })
  await createProduct(page, { name, price: '250', stock: '5' })
  await page.goto(`/p/${slug(name)}`)
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await page.goto('/checkout')
  await fillCheckout(page)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  const anon = await browser.newPage()
  await anon.goto(page.url())
  await expect(anon.getByRole('heading', { name: 'Thank you! Order placed.' })).toBeVisible()
  await expect(anon.getByTestId('placed-order')).toHaveCount(0)
  await expect(anon.getByRole('link', { name: 'Back to the shop' })).toBeVisible()
  await expect(anon.getByRole('link', { name: 'Confirm on WhatsApp' })).toBeHidden()
  // BUG-21: a number that was never placed is a 404, not a thank-you.
  const missing = await anon.goto(`${new URL(page.url()).origin}/order/999999999`)
  expect(missing!.status()).toBe(404)
  await anon.close()

  await thanks({
    heading: 'Shukria!',
    message: 'We pack every order by hand.',
    accent: '#1f7a4d',
    home: false,
    wa: '01711000000',
  })
  await page.goto('/admin/store')
  await expect(page.getByLabel('Heading', { exact: true })).toHaveValue('Shukria!')
  await a11y()

  await page.goto(`/order/${no}`)
  await expect(page.getByRole('heading', { name: 'Shukria!' })).toBeVisible()
  await expect(page.getByTestId('thanks-message')).toHaveText('We pack every order by hand.')
  // The order card is the shopper's invoice and money receipt.
  const receipt = page.getByTestId('placed-order')
  await expect(receipt).toContainText('Invoice & money receipt')
  await expect(receipt.getByRole('row').filter({ hasText: name })).toContainText('1৳250৳250')
  await expect(receipt.getByText('Due on delivery')).toBeVisible()
  await expect(page).toHaveTitle(/^Invoice #\d+ · \S/)
  await expect(page.getByTestId('placed-order')).toContainText('Rahim Uddin')
  await expect(page.getByRole('link', { name: 'Back to the shop' })).toBeHidden()
  await expect(page.getByRole('link', { name: 'Confirm on WhatsApp' })).toHaveAttribute(
    'href',
    `https://wa.me/01711000000?text=${encodeURIComponent(`Hello, I just placed order #${no}.`)}`,
  )
  await a11y()
  await page.evaluate(() => {
    window.print = () => document.body.setAttribute('data-printed', '1')
  })
  await page.getByRole('button', { name: 'Print invoice' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-printed', '1')
  // The same invoice also downloads as a PDF.
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download invoice (PDF)' }).click()
  const file = await downloading
  expect(file.suggestedFilename()).toBe(`invoice-${no}.pdf`)
  expect(
    readFileSync(await file.path())
      .subarray(0, 5)
      .toString(),
  ).toBe('%PDF-')
  await expect(page.getByRole('button', { name: 'Download invoice (PDF)' })).toBeEnabled()

  await thanks({ ...plain, wa: original })
  await page.goto(`/admin/orders?q=${no}`)
  await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
  await page.getByRole('button', { name: 'Cancel order' }).click()
  await expect(page.getByTestId('order-events')).toContainText('Cancelled')
})

test('manual order: customer lookup, products and variants, discount, source tag and filter (C12, C15)', async ({
  page,
  a11y,
}) => {
  const id = uid()
  const [name, sized] = [`Manual ${id}`, `Sized ${id}`]
  const phone = `015${Date.now().toString().slice(-8)}`
  await signedIn(page)
  await createProduct(page, { name, price: '300', stock: '9' })
  await createProduct(page, { name: sized, price: '500', stock: '0' })
  await editProduct(page, sized)
  await page.getByLabel('Options', { exact: true }).fill('Size: M')
  await page.getByRole('button', { name: 'Apply options' }).click()
  await page.getByLabel('Stock quantity — M', { exact: true }).fill('4')
  await page.getByRole('button', { name: 'Update prices and stock' }).click()
  await page.reload()
  await expect(page.getByLabel('Stock quantity', { exact: true })).toHaveValue('4')

  await page.goto('/admin/orders')
  const newOrder = (await page.getByRole('link', { name: 'New order' }).getAttribute('href'))!
  await page.goto(newOrder)
  const found = page.getByRole('status').filter({ hasText: /customer|last order/ })
  await page.getByLabel('Customer phone').fill(phone)
  await page.getByRole('button', { name: 'Find customer' }).click()
  await expect(found).toHaveText('New customer — type the details.')
  await page.getByLabel('Name').fill('Salma Begum')
  const zone = page.getByLabel('Delivery zone')
  await expect(zone).toHaveValue('inside-dhaka')
  await page.getByLabel('District').fill('Khulna')
  await expect(zone).toHaveValue('outside-dhaka')
  await page.getByLabel('Area / Thana').fill('Sonadanga')
  await page.getByLabel('Full address').fill('House 4, Road 7')
  await page.getByLabel('Product 1').selectOption({ label: `${name} — ৳300` })
  await page.getByLabel('Qty 1').fill('2')
  await page.getByRole('button', { name: 'Add another product' }).click()
  await page.getByLabel('Product 2').selectOption({ label: `${sized} (M) — ৳500` })
  await page.getByRole('button', { name: 'Add another product' }).click()
  await page.getByRole('button', { name: 'Remove' }).last().click()
  await expect(page.getByLabel('Product 3')).toHaveCount(0)
  await page.getByLabel('Order came from').selectOption({ label: 'Phone call' })
  await a11y()
  await page.getByLabel('Discount (৳)').fill('99999')
  await page.getByRole('button', { name: 'Create order' }).click()
  await expect(
    page.getByRole('alert').filter({ hasText: 'The discount can’t be more than the order total.' }),
  ).toBeVisible()
  await page.getByLabel('Discount (৳)').fill('50')
  await page.getByRole('button', { name: 'Create order' }).click()
  await page.waitForURL(/\/admin\/orders\/[0-9a-f-]{36}$/)
  const orderUrl = page.url()
  await expect(page.getByTestId('order-discount')).toHaveText('−৳50')
  await expect(page.getByText(`${sized} (M)`)).toBeVisible()
  await expect(page.getByText('House 4, Road 7, Sonadanga, Khulna')).toBeVisible()

  await page.goto('/admin/orders?source=voice')
  const row = page.getByRole('link').filter({ hasText: phone })
  await expect(row.getByTestId('order-source')).toHaveText('Phone call')
  await expect(page.getByLabel('Source')).toHaveValue('voice')
  await page.goto(orderUrl)
  await page.getByRole('button', { name: 'Cancel order' }).click()
  await expect(page.getByTestId('order-events')).toContainText('Cancelled')

  // The same phone again: the form fills from that order.
  await page.goto(newOrder)
  await page.getByLabel('Customer phone').fill(phone)
  await page.getByRole('button', { name: 'Find customer' }).click()
  await expect(found).toHaveText('Filled in from their last order.')
  await expect(page.getByLabel('Name')).toHaveValue('Salma Begum')
  await expect(page.getByLabel('Full address')).toHaveValue('House 4, Road 7')
  await expect(zone).toHaveValue('outside-dhaka')
})

test('order guard: block from an order, limits, duplicates, the report (D1, D3, D4, D5)', async ({
  page,
  a11y,
}) => {
  const name = `Guarded ${uid()}`
  const stamp = Date.now().toString().slice(-8)
  const [p1, p2] = [`016${stamp}`, `013${stamp}`]
  await signedIn(page)
  await createProduct(page, { name, price: '120', stock: '50' })
  const toOrder = async (no: string) => {
    await page.goto(`/admin/orders?q=${no}`)
    await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
    await page.waitForURL(/\/admin\/orders\/[0-9a-f-]{36}$/)
  }
  const checkoutAs = async (phone: string) => {
    await page.goto(`/p/${slug(name)}`)
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Add to cart' }).click()
    await page.goto('/checkout')
    await fillCheckout(page, phone)
    await page.getByRole('button', { name: 'Place order' }).click()
  }
  const placed = async () => {
    await page.waitForURL(/\/order\/\d+$/)
    return (await page.getByTestId('order-no').textContent())!.replace('#', '')
  }
  const rules = async (perWindow: string, duplicates: boolean) => {
    await page.goto('/admin/fraud')
    await page.getByLabel('Orders per phone, IP or device (0 = no limit)').fill(perWindow)
    await page.getByLabel('Refuse possible duplicates at checkout').setChecked(duplicates)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await saved(page)
  }
  const nos: string[] = []

  await checkoutAs(p1)
  nos.push(await placed())
  await toOrder(nos[0]!)
  await expect(page.getByTestId('order-block').getByRole('button')).toHaveText([
    'Block phone',
    'Block IP',
    'Block device',
  ])
  await page.getByRole('button', { name: 'Block phone' }).click()
  await checkoutAs(p1)
  await expect(
    page.getByRole('alert').filter({ hasText: 'Sorry, we can’t take this order online.' }),
  ).toBeVisible()

  await page.goto('/admin/fraud')
  await expect(page.getByTestId('blocklist')).toContainText(p1)
  await expect(page.getByTestId('attempts')).toContainText(`Blocked · ${p1}`)
  await page.getByLabel('Block a').selectOption('ip')
  await page.getByLabel('Value').fill('203.0.113.7')
  await page.getByLabel('Note (optional)').fill('spam bot')
  await page.getByRole('button', { name: 'Block', exact: true }).click()
  await expect(page.getByTestId('blocklist')).toContainText('IP 203.0.113.7 spam bot')
  await a11y()
  for (const v of ['203.0.113.7', p1]) {
    await page.getByRole('button', { name: `Unblock ${v}` }).click()
    await expect(page.getByRole('button', { name: `Unblock ${v}` })).toHaveCount(0)
  }

  // This browser (and IP) already ordered: a limit of 1 refuses the next one.
  await rules('1', false)
  await checkoutAs(p2)
  await expect(page.getByRole('alert').filter({ hasText: 'several orders just now' })).toBeVisible()
  await rules('0', true)
  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Place order' }).click()
  nos.push(await placed())
  await checkoutAs(p2)
  await expect(
    page.getByRole('alert').filter({ hasText: 'looks like an order you already placed' }),
  ).toBeVisible()
  await rules('0', false)
  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Place order' }).click()
  nos.push(await placed())
  await page.goto(`/admin/orders?q=${p2}`)
  await expect(page.getByTestId('order-duplicate')).toHaveText(
    new RegExp(`Possible duplicate of #${nos[1]} \\(Pending, \\d+ h earlier\\)`),
  )
  for (const no of nos) {
    await toOrder(no)
    await page.getByRole('button', { name: 'Cancel order' }).click()
    await expect(page.getByTestId('order-events')).toContainText('Cancelled')
  }
  await page.goto('/admin/fraud')
  await expect(page.getByTestId('risky')).toContainText(
    `${p2}: 2 of 2 orders cancelled or returned`,
  )
})

test('order buttons: owner picks and orders them; WhatsApp message, call link, phone buy bar (B2)', async ({
  page,
  a11y,
}) => {
  const name = `Paths ${uid()}`
  await signedIn(page)
  await createProduct(page, { name, price: '250', stock: '9' })
  await page.goto('/admin/store')
  const [wa, phone] = [
    await page.getByLabel('WhatsApp number').inputValue(),
    await page.getByLabel('Phone', { exact: true }).inputValue(),
  ]
  const paths = async (v: { wa: string; phone: string; on: boolean }) => {
    await page.goto('/admin/store')
    await page.getByLabel('WhatsApp number').fill(v.wa)
    await page.getByLabel('Phone', { exact: true }).fill(v.phone)
    for (const l of ['Order on WhatsApp', 'Call to order', 'Buy bar at the bottom on phones'])
      await page.getByLabel(l).setChecked(v.on)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await saved(page)
  }
  await paths({ wa: '01711000000', phone: '01811000000', on: true })
  // Drag "Order on WhatsApp" above "Order now".
  const item = page.getByRole('listitem').filter({ hasText: 'Order on WhatsApp' })
  await item.scrollIntoViewIfNeeded()
  const from = (await item.getByRole('button', { name: 'Drag to reorder' }).boundingBox())!
  const to = (await item.locator('xpath=preceding-sibling::li[1]').boundingBox())!
  // The reorder action posts the new id order (the bell's poll posts too).
  const posted = page.waitForResponse((r) => !!r.request().postData()?.includes('"whatsapp","now"'))
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2, to.y + to.height / 2, { steps: 12 })
  await page.mouse.up()
  const res = await posted
  expect(res.ok()).toBe(true)
  await a11y()

  await page.goto(`/p/${slug(name)}`)
  await page.waitForLoadState('networkidle')
  const buttons = page.getByTestId('buy-buttons').locator('a, button')
  await expect(buttons).toHaveText([
    'Add to cart',
    'Order on WhatsApp',
    'Order now',
    'Call to order',
  ])
  await page.getByRole('group', { name: 'Quantity' }).getByRole('button', { name: '+' }).click()
  await expect(page.getByRole('link', { name: 'Order on WhatsApp' })).toHaveAttribute(
    'href',
    new RegExp(
      `^https://wa\\.me/01711000000\\?text=${encodeURIComponent(`Hi, I want to order: ${name} × 2.`).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`,
    ),
  )
  await expect(page.getByRole('link', { name: 'Call to order' })).toHaveAttribute(
    'href',
    'tel:01811000000',
  )
  const viewport = page.viewportSize()!
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.reload()
  await expect(page.getByTestId('sticky-buy')).toBeHidden()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await expect(page.getByTestId('sticky-buy')).toBeVisible()
  await a11y()
  await page.getByTestId('sticky-buy').getByRole('button', { name: 'Cart' }).click()
  await page.getByRole('dialog', { name: 'Cart' }).getByRole('button', { name: 'Cancel' }).click()
  await page.getByTestId('sticky-buy').getByRole('button', { name: 'Order now' }).click()
  await page.waitForURL(/\/checkout$/)
  await page.setViewportSize(viewport)
  await paths({ wa, phone, on: false })
})

// Last in the file: "start fresh" deletes the owner's products.
test('layout switch: keep both, show demo and bring mine back, remove demo, start fresh (J3)', async ({
  page,
  a11y,
}) => {
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  await signedIn(page)
  expect((await page.goto('/admin/layouts/switch?preset=nope'))!.status()).toBe(404)
  await page.goto('/admin/layouts/switch?preset=fashion')
  await expect(page.getByTestId('switch-counts')).toContainText('demo pack has 3')
  await a11y()

  await useLayout(page, 'fashion', 'Switch, add demo')
  await expect(page.getByTestId('layout-fashion')).toContainText('In use')
  await expect(page.getByRole('button', { name: 'Remove demo products (3)' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Bring my products back/ })).toHaveCount(0)

  await useLayout(page, 'fashion', 'Switch, show demo')
  await page.goto('/search?q=')
  await expect(page.getByRole('link', { name: 'Jamdani Saree' }).first()).toBeVisible()
  // Only the demo pack shows; the owner's products are drafts now.
  await expect(page.locator('.rlc-card')).toHaveCount(3)
  await page.goto('/admin/layouts')
  await page.getByRole('button', { name: /^Bring my products back/ }).click()
  await expect(page.getByRole('button', { name: /^Bring my products back/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Remove demo products (3)' }).click()
  await expect(page.getByRole('button', { name: /^Remove demo products/ })).toHaveCount(0)

  // Start fresh needs the box and the typed word.
  await page.goto('/admin/layouts/switch?preset=grocery')
  await page.getByRole('button', { name: 'Delete mine and switch' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'type FRESH' })).toBeVisible()
  await page.getByRole('checkbox', { name: /products will be deleted/ }).check()
  await page.getByLabel('Type FRESH to confirm').fill('FRESH')
  await page.getByRole('button', { name: 'Delete mine and switch' }).click()
  await page.waitForURL(/\/admin\/layouts$/)
  await page.goto('/search?q=')
  await expect(page.locator('.rlc-card')).toHaveCount(3)
  await expect(page.getByRole('link', { name: 'Mustard Oil 1 L' }).first()).toBeVisible()
  await useLayout(page, 'general', 'Switch, keep mine')
})

test('couriers: accounts, send an order, webhook updates, bulk send (E1, E2)', async ({
  page,
  request,
  a11y,
}) => {
  test.setTimeout(60_000) // three couriers, webhooks for each, then a bulk send
  const name = `Parcel ${uid()}`
  const phone = `013${Date.now().toString().slice(-8)}`
  await signedIn(page)
  await page.goto('/admin/couriers')
  await expect(page.getByText(/A premium feature/)).toBeVisible()

  // Root Logic Lab unlocks couriers; the module then starts switched off.
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-courier').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-courier')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-courier').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-courier')).toContainText('On')

  await createProduct(page, { name, price: '500', stock: '9' })
  const nos: string[] = []
  for (let n = 0; n < 3; n++) {
    await page.goto(`/p/${slug(name)}`)
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Add to cart' }).click()
    await page.goto('/checkout')
    await fillCheckout(page, phone)
    await page.getByRole('button', { name: 'Place order' }).click()
    await page.waitForURL(/\/order\/\d+$/)
    nos.push((await page.getByTestId('order-no').textContent())!.replace('#', ''))
  }
  const open = async (no: string) => {
    await page.goto(`/admin/orders?q=${no}`)
    await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
    await page.waitForURL(/\/admin\/orders\/[0-9a-f-]+$/)
  }
  // A pending order can't go yet; once confirmed, the page asks for a courier account.
  await open(nos[0]!)
  await expect(page.getByRole('button', { name: 'Send to courier' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Confirm order' }).click()
  await expect(page.getByText('No courier account yet.')).toBeVisible()
  const order = page.url()
  await page.getByRole('link', { name: 'Add one in Couriers' }).click()

  await page.locator('#steadfast-label').fill('Main')
  await page.locator('#steadfast-apiKey').fill('sf-key')
  await page.locator('#steadfast-secretKey').fill('sf-secret')
  await page.getByRole('button', { name: 'Save account' }).first().click()
  const accounts = page.getByTestId('courier-accounts')
  await expect(accounts.getByRole('listitem').filter({ hasText: 'Main' })).toContainText('Default')
  await page.locator('#pathao-label').fill('Outside Dhaka')
  for (const f of ['clientId', 'clientSecret', 'username', 'password'])
    await page.locator(`#pathao-${f}`).fill(`p-${f}`)
  await page.locator('#pathao-storeId').fill('store-one')
  await page.getByRole('button', { name: 'Save account' }).nth(1).click()
  await alert(page, 'Please check the highlighted fields.')
  await page.locator('#pathao-storeId').fill('1234')
  await page.getByRole('button', { name: 'Save account' }).nth(1).click()
  await expect(accounts.getByRole('listitem')).toHaveCount(2)
  await page.getByRole('button', { name: 'Make default: Outside Dhaka' }).click()
  await expect(accounts.getByRole('listitem').filter({ hasText: 'Outside Dhaka' })).toContainText(
    'Default',
  )
  await page.getByRole('button', { name: 'Make default: Main' }).click()
  await expect(accounts.getByRole('listitem').filter({ hasText: 'Main' })).toContainText('Default')
  await a11y()
  const hook = await accounts
    .getByRole('listitem')
    .filter({ hasText: 'Main' })
    .getByRole('textbox')
    .inputValue()
  expect(hook).toMatch(
    new RegExp(
      `^${test.info().project.use.baseURL!.replace(/\./g, '\\.')}/api/courier/hook/[\\w-]{32}$`,
    ),
  )

  // Sent with the default account: the order ships and shows the parcel.
  await page.goto(order)
  await expect(page.getByLabel('Send with')).toHaveValue(/.+/)
  await page.getByRole('button', { name: 'Send to courier' }).click()
  const parcel = page.getByTestId('shipment')
  await expect(parcel).toContainText(`Tracking: LOG-${nos[0]}`)
  await expect(parcel).toContainText('pending')
  await expect(page.getByText('Shipped', { exact: true }).first()).toBeVisible()
  await a11y()

  // The courier's webhook moves it on; unknown links and other parcels change nothing.
  expect((await request.post(hook.replace(/[\w-]+$/, 'not-a-token'), { data: {} })).status()).toBe(
    404,
  )
  const post = (data: unknown) => request.post(hook, { data })
  expect(
    await (
      await request.post(hook, { data: 'not json', headers: { 'content-type': 'text/plain' } })
    ).json(),
  ).toEqual({ applied: false })
  expect(await (await post({ consignment_id: 'LOG-0', status: 'delivered' })).json()).toEqual({
    applied: false,
  })
  expect(await (await post({ consignment_id: `LOG-${nos[0]}`, status: 'hold' })).json()).toEqual({
    applied: true,
  })
  await post({ consignment_id: `LOG-${nos[0]}`, status: 'delivered', delivery_charge: 60 })
  await page.reload()
  await expect(parcel).toContainText('delivered')
  await expect(parcel).toContainText('Courier charge: ৳60')
  await expect(page.getByText('Delivered', { exact: true }).first()).toBeVisible()
  const cron = await request.get('/api/cron/outbox', {
    headers: { authorization: `Bearer ${e2eEnv.CRON_SECRET}` },
  })
  expect(cron.ok()).toBe(true)

  // Bulk: the confirmed one goes, the pending one is refused.
  await open(nos[1]!)
  await page.getByRole('button', { name: 'Confirm order' }).click()
  await expect(page.getByRole('button', { name: 'Send to courier' })).toBeVisible()
  await page.goto(`/admin/orders?q=${phone}`)
  for (const no of nos.slice(1)) await page.getByLabel(`Select order #${no}`).check()
  await page.getByRole('button', { name: 'Send to courier' }).click()
  await alert(page, 'Some ticked orders couldn’t be changed')
  await expect(page.getByTestId('order-parcel')).toHaveCount(2)
  await expect(page.getByTestId('order-parcel').first()).toContainText('Steadfast LOG-')

  // E3: one courier, two parcels — one delivered, one on the way; filters narrow the range.
  await page.goto('/admin/couriers')
  await page.getByRole('link', { name: 'Report' }).click()
  const report = page.getByTestId('courier-report')
  await expect(report.getByRole('row', { name: /Steadfast/ })).toContainText('100%')
  await expect(
    report
      .getByRole('row', { name: /Steadfast/ })
      .getByRole('cell')
      .first(),
  ).toHaveText('2')
  await page.getByLabel('Product', { exact: true }).selectOption({ label: name })
  await page.getByLabel('To', { exact: true }).fill('2099-12-31')
  await page.getByRole('button', { name: 'Show' }).click()
  await expect(page).toHaveURL(/product=/)
  await expect(report.getByRole('row', { name: /Steadfast/ })).toBeVisible()
  await page.getByLabel('From', { exact: true }).fill('2099-01-01')
  await page.getByRole('button', { name: 'Show' }).click()
  await expect(page.getByText('No parcels in this range.')).toBeVisible()
  await a11y()

  // E5: the delivered parcel's cash and charge, corrected, then paid out.
  await page.getByRole('link', { name: 'Payouts' }).click()
  const totals = page.getByTestId('payout-totals')
  await expect(totals).toContainText('৳60')
  await page.getByLabel(`Collected (#${nos[0]})`).fill('400')
  await page.getByLabel(`Charge (#${nos[0]})`).fill('70')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(totals).toContainText('৳400')
  await expect(totals).toContainText('৳330')
  await a11y()
  await page.getByLabel(`Select parcel of order #${nos[0]}`).check()
  await page.getByRole('button', { name: 'Mark paid out' }).click()
  await expect(page.getByText('Every delivered parcel has been paid out.')).toBeVisible()
  await page.goto('/admin')
  await expect(page.getByTestId('kpi-courier-cost')).toContainText('৳70')

  // E4: a hand-over session — the bulk-sent parcel goes with the rider, once.
  await page.goto('/admin/couriers')
  await page.getByRole('link', { name: 'Parcel scan' }).click()
  await expect(page.getByText('No scan sessions yet.')).toBeVisible()
  await page.getByLabel('Session').selectOption({ label: 'Hand-over to rider' })
  await page.getByLabel('Courier', { exact: true }).selectOption({ label: 'Steadfast' })
  await page.getByLabel('Rider name').fill('Karim')
  await page.getByLabel('Rider phone').fill('01711111111')
  await page.getByRole('button', { name: 'Start scanning' }).click()
  await page.waitForURL(/\/admin\/couriers\/scan\/[0-9a-f-]+$/)
  await expect(page.getByText('Rider name: Karim 01711111111')).toBeVisible()
  const code = page.getByLabel('Scan or type the box code')
  // Camera scanning is offered only where the browser can read barcodes.
  await expect(page.getByRole('button', { name: 'Scan with camera' })).toHaveCount(0)
  await code.fill(`#${nos[1]}`)
  await code.press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Added.' })).toBeVisible()
  await expect(page.getByTestId('scan-items')).toContainText(`#${nos[1]}`)
  await code.fill(`#${nos[1]}`)
  await code.press('Enter')
  await alert(page, 'Already scanned in this session.')
  await code.fill('NO-SUCH-BOX')
  await code.press('Enter')
  await alert(page, 'No parcel has this code.')
  await code.fill(`#${nos[0]}`)
  await code.press('Enter')
  await alert(page, 'already delivered or back')
  await expect(page.getByRole('button', { name: 'Print receipt' })).toBeVisible()
  await a11y()

  // E4 returns: the courier brings it back; the camera reads the box and receives it.
  await post({ consignment_id: `LOG-${nos[1]}`, status: 'cancelled' })
  await page.addInitScript((box) => {
    let seen = 0
    Object.assign(window, {
      BarcodeDetector: class {
        async detect() {
          seen++
          return seen < 2 ? [] : [{ rawValue: box }]
        }
      },
    })
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas')
      c.width = 8
      c.height = 8
      c.getContext('2d')!.fillRect(0, 0, 8, 8)
      return c.captureStream()
    }
  }, `#${nos[1]}`)
  await page.goto('/admin/couriers/scan')
  await page.getByLabel('Session').selectOption({ label: 'Returns received' })
  await page.getByLabel('Courier', { exact: true }).selectOption({ label: 'Steadfast' })
  await page.getByRole('button', { name: 'Start scanning' }).click()
  await page.waitForURL(/\/admin\/couriers\/scan\/[0-9a-f-]+$/)
  await expect(page.getByTestId('scan-outstanding')).toContainText('Still not back: 1')
  // A full load hydrates the camera button from the server render (no camera there).
  await page.reload()
  await page.getByRole('button', { name: 'Scan with camera' }).click()
  await expect(page.getByTestId('scan-items')).toContainText(`#${nos[1]}`)
  await expect(page.getByTestId('scan-outstanding')).toContainText('Still not back: 0')
  await page.getByRole('button', { name: 'Stop camera' }).click()
  // Leaving within the app unmounts the scanner.
  await page.getByRole('link', { name: 'Parcel scan' }).click()
  await page.waitForURL(/\/admin\/couriers\/scan$/)
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  for (const bad of ['not-a-session', '00000000-0000-4000-8000-000000000000'])
    expect((await page.goto(`/admin/couriers/scan/${bad}`))!.status()).toBe(404)
  await page.goto('/admin/couriers/scan')
  await expect(page.getByTestId('scan-sessions').getByRole('listitem')).toHaveCount(2)
  await expect(page.getByTestId('scan-sessions')).toContainText('1 parcels')

  await page.goto('/admin/couriers')
  await page.getByRole('button', { name: 'Remove Outside Dhaka' }).click()
  await expect(accounts.getByRole('listitem')).toHaveCount(1)
})

test('courier score: delivered vs returned per phone, then hold or ask for a code (D2)', async ({
  page,
  a11y,
}) => {
  const name = `Score ${uid()}`
  const phone = `016${Date.now().toString().slice(-8)}`
  await signedIn(page)
  await page.goto('/admin/fraud')
  await expect(page.getByText(/Courier score: see each customer/)).toBeVisible()
  // Saving the guard without the module keeps the (off) score rule.
  await page.getByRole('button', { name: 'Save' }).first().click()
  await saved(page)

  await createProduct(page, { name, price: '300', stock: '20' })
  const place = async () => {
    await page.goto(`/p/${slug(name)}`)
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Add to cart' }).click()
    await page.goto('/checkout')
    await fillCheckout(page, phone)
    await page.getByRole('button', { name: 'Place order' }).click()
  }
  const placed = async () => {
    await page.waitForURL(/\/order\/\d+$/)
    return (await page.getByTestId('order-no').textContent())!.replace('#', '')
  }
  const open = async (no: string) => {
    await page.goto(`/admin/orders?q=${no}`)
    await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
    await page.waitForURL(/\/admin\/orders\/[0-9a-f-]+$/)
  }
  const steps = async (no: string, last: string) => {
    await open(no)
    for (const s of ['Confirm order', 'Start processing', 'Mark shipped', last]) {
      await page.getByRole('button', { name: s }).click()
      await expect(page.getByRole('button', { name: s })).toHaveCount(0)
    }
  }
  // One delivered, one the courier brought back: 50%.
  await place()
  await steps(await placed(), 'Mark delivered')
  await place()
  await steps(await placed(), 'Courier is returning it')

  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-fraudCheck').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-fraudCheck')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-fraudCheck').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-fraudCheck')).toContainText('On')

  await page.goto(`/admin/orders?q=${phone}`)
  const score = page.getByTestId('courier-score').first()
  await expect(score).toHaveText('Courier score 50% · 1 of 2 delivered')
  await expect(score).toHaveAttribute('data-risky', 'true')
  await page.goto('/admin/orders')
  await expect(page.getByText('Courier score: no deliveries yet').first()).toBeVisible()

  // Rule: under 60% after 2 finished deliveries → hold.
  await page.goto('/admin/fraud')
  await page.getByLabel(/^Act below this success %/).fill('60')
  await page.getByLabel('Only after this many finished deliveries').fill('2')
  await page.getByLabel('Then', { exact: true }).selectOption({ label: 'Put the order on hold' })
  await page.getByRole('button', { name: 'Save' }).first().click()
  await saved(page)
  await a11y()
  await place()
  const held = await placed()
  await open(held)
  await expect(page.getByText('On hold', { exact: true }).first()).toBeVisible()
  await expect(page.getByTestId('courier-score')).toHaveText('Courier score 50% · 1 of 2 delivered')

  // …or ask this phone for an SMS code first.
  await page.goto('/admin/fraud')
  await page.getByLabel('Then', { exact: true }).selectOption({ label: 'Ask for an SMS code' })
  await page.getByRole('button', { name: 'Save' }).first().click()
  await saved(page)
  await place()
  await expect(page.getByText(`We sent a 6-digit code to •••••••${phone.slice(-3)}`)).toBeVisible()
  await page.getByLabel('Verification code').fill(lastCode(phone))
  await page.getByRole('button', { name: 'Verify & place order' }).click()
  await placed()

  await page.goto('/admin/fraud')
  await page.getByLabel(/^Act below this success %/).fill('0')
  await page.getByRole('button', { name: 'Save' }).first().click()
  await saved(page)
})

test('tracking: Meta + TikTok pixels with server events, GTM, GA4, Clarity, verification (H1, H2, H3)', async ({
  page,
  a11y,
  playwright,
}) => {
  const name = `Pixel ${uid()}`
  const serverEvents = (channel: string) =>
    readFileSync(storeEnv().NOTIFY_LOG_FILE, 'utf8')
      .trim()
      .split('\n')
      .filter((l) => l.includes(`"channel":"${channel}"`))
      .join('\n')
  const queued = () =>
    page.evaluate(() => {
      const w = window as unknown as { fbq: { queue: ArrayLike<unknown>[] }; ttq: unknown[][] }
      // Meta's stub queues `arguments` objects.
      return {
        fbq: JSON.stringify(w.fbq.queue.map((a) => Array.from(a))),
        ttq: JSON.stringify(w.ttq),
      }
    })
  const order = async () => {
    await page.goto(`/p/${slug(name)}`)
    await page.getByRole('button', { name: 'Order now' }).click()
    await page.waitForURL(/\/checkout$/)
    await fillCheckout(page)
    await page.getByRole('button', { name: 'Place order' }).click()
    await page.waitForURL(/\/order\/\d+$/)
    return (await page.getByTestId('order-no').textContent())!.replace('#', '')
  }
  const field = (label: string) => page.getByLabel(label, { exact: true })
  const save = async () => {
    await page.getByRole('button', { name: 'Save' }).click()
    await saved(page)
  }
  await signedIn(page)
  await createProduct(page, { name, price: '450', stock: '9' })
  await editProduct(page, name)
  await uploadPhoto(page)
  await page.goto('/admin/store')
  await page.getByLabel('Phone', { exact: true }).fill('01711 234567')
  await save()
  await page.goto('/admin/seo')
  await page.getByLabel('Google Analytics 4 Measurement ID').fill('G-TEST12345')
  await save()

  await page.goto('/admin/tracking')
  await expect(page.getByRole('heading', { level: 1, name: 'Tracking & pixels' })).toBeVisible()
  await field('Meta Pixel IDs (comma-separated)').fill('11112222, 33334444')
  await field('Facebook domain verification code').fill('fbverify1')
  await field('TikTok Pixel ID').fill('CTIKTOK1')
  await field('TikTok Events API access token').fill('tt-secret')
  await page.getByLabel('Send Purchase when the order is').nth(1).selectOption('placed')
  await field('Google Tag Manager container ID').fill('GTM-TEST1')
  await field('Extra GA4 measurement IDs (comma-separated)').fill('G-EXTRA1')
  await field('Microsoft Clarity project ID').fill('clar1ty')
  await field('Google Search Console verification code').fill('gsc-code_1')
  await save()
  // No CAPI token yet: Purchase can only go from the browser, at once.
  await expect(page.getByTestId('meta-fallback')).toBeVisible()
  await expect(page.getByTestId('ga4-double')).toBeVisible()
  await expect(page.getByPlaceholder('A token is saved. Leave empty to keep it.')).toHaveCount(1)
  await a11y()
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: /^Download GTM container/ }).click()
  const gtm = await download
  expect(gtm.suggestedFilename()).toBe('rlc-gtm-container.json')
  expect(readFileSync((await gtm.path())!, 'utf8')).toContain('GTM-TEST1')
  const anon = await playwright.request.newContext({ baseURL: page.url() })
  expect((await anon.get('/admin/tracking/gtm-container')).status()).toBe(403)
  await anon.dispose()

  // H10: catalog feeds, linked from this page.
  await expect(page.getByRole('link', { name: '/feeds/products.xml' })).toBeVisible()
  const xml = await (await page.request.get('/feeds/products.xml')).text()
  expect(xml).toContain(`<title>${name}</title>`)
  expect(xml).toContain('<g:price>450.00 BDT</g:price>')
  expect(xml).toMatch(/<g:image_link>http:\/\/[^<]+\/api\/media\/[\w-]+\/1024<\/g:image_link>/)
  const csv = await (await page.request.get('/feeds/products.csv')).text()
  expect(csv).toContain(`,${name},`)

  // Storefront: verification tags, every tool's queue at once, the libraries a moment later.
  await page.goto('/')
  await expect(page.locator('meta[name="facebook-domain-verification"]')).toHaveAttribute(
    'content',
    'fbverify1',
  )
  await expect(page.locator('meta[name="google-site-verification"]')).toHaveAttribute(
    'content',
    'gsc-code_1',
  )
  for (const src of [
    'gtag/js?id=G-TEST12345',
    'gtm.js?id=GTM-TEST1',
    'connect.facebook.net/en_US/fbevents.js',
    'analytics.tiktok.com/i18n/pixel/events.js?sdkid=CTIKTOK1',
    'www.clarity.ms/tag/clar1ty',
  ])
    await expect(page.locator(`script[src*="${src}"]`)).toBeAttached({ timeout: 5000 })
  const boot = await queued()
  expect(boot.fbq).toContain('["init","11112222"]')
  expect(boot.fbq).toContain('["init","33334444"]')
  expect(boot.fbq).toContain('["track","PageView"]')
  expect(boot.ttq).toContain('["page"]')
  // A contact tap is an event too (the call itself is not placed from a test).
  await page.locator('details > summary').filter({ hasText: 'Help' }).click()
  await page.evaluate(() => document.addEventListener('click', (e) => e.preventDefault()))
  await page.getByRole('link', { name: 'Call us' }).click()
  expect((await queued()).fbq).toContain('["track","Contact"')

  // Placed: the browser sends Meta's Purchase; TikTok's browser and server both send (same id).
  const first = await order()
  const id1 = `order-${first}`
  const atOrder = await queued()
  expect(atOrder.fbq).toContain(`"Purchase"`)
  expect(atOrder.fbq).toContain(`{"eventID":"${id1}","event_id":"${id1}"}`)
  expect(atOrder.ttq).toContain(`["track","CompletePayment"`)
  expect(atOrder.ttq).toContain(id1)
  expect(
    await page.evaluate(
      (id) => (window.dataLayer ?? []).some((e) => (e as { event_id?: string }).event_id === id),
      id1,
    ),
  ).toBe(true)
  await expect.poll(() => serverEvents('tracking:tiktok')).toContain(id1)

  // With a CAPI token Purchase waits for the confirmation, from the server only.
  await page.goto('/admin/tracking')
  await field('Conversions API access token').fill('meta-secret')
  await field('Test event code').fill('TEST42')
  await save()
  await expect(page.getByTestId('meta-fallback')).toHaveCount(0)
  const second = await order()
  expect((await queued()).fbq).not.toContain(`order-${second}`)
  expect(serverEvents('tracking:meta')).not.toContain(`order-${second}`)
  await page.goto(`/admin/orders?q=${second}`)
  await page.getByRole('link', { name: new RegExp(`#${second}`) }).click()
  await page.getByRole('button', { name: 'Confirm order' }).click()
  await expect(page.getByRole('button', { name: 'Confirm order' })).toHaveCount(0)
  await expect.poll(() => serverEvents('tracking:meta')).toContain(`order-${second}`)
  expect(serverEvents('tracking:meta')).toContain('"test_event_code":"TEST42"')

  // GTM only: no pixel script from the shop; tokens removed, ids cleared.
  await page.goto('/admin/tracking')
  await page.getByLabel('Who sends Meta events').selectOption('gtm')
  await page.getByLabel('Remove the saved token').first().check()
  await page.getByLabel('Remove the saved token').last().check()
  await save()
  await expect(page.getByPlaceholder('A token is saved. Leave empty to keep it.')).toHaveCount(0)
  await page.goto('/')
  await expect(page.locator('script[src*="gtm.js?id=GTM-TEST1"]')).toBeAttached({ timeout: 5000 })
  expect(await page.evaluate(() => 'fbq' in window)).toBe(false)

  await page.goto('/admin/tracking')
  for (const l of [
    'Meta Pixel IDs (comma-separated)',
    'Facebook domain verification code',
    'Test event code',
    'TikTok Pixel ID',
    'Google Tag Manager container ID',
    'Extra GA4 measurement IDs (comma-separated)',
    'Microsoft Clarity project ID',
    'Google Search Console verification code',
  ])
    await field(l).fill('')
  await page.getByLabel('Who sends Meta events').selectOption('site')
  await save()
  await page.goto('/admin/seo')
  await page.getByLabel('Google Analytics 4 Measurement ID').fill('')
  await save()
})

test('shop search forgives typos, never dead-ends; checkout says why it needs the phone; setup checklist', async ({
  page,
  a11y,
}) => {
  const name = `Silk Shawl ${uid()}`
  await signedIn(page)
  await createProduct(page, { name, price: '900', stock: '3', sku: `SH-${Date.now()}` })

  // Words in any order, with a slip, still find it.
  await page.goto('/search?q=shawll%20silk')
  await expect(page.getByRole('link', { name }).first()).toBeVisible()
  // Nothing fits: tips, a corrected search, the categories and what is new — no dead end.
  await page.goto('/search?q=silk%20sjawk')
  const none = page.getByTestId('no-results')
  await expect(none).toContainText('Check the spelling')
  await expect(none.getByRole('heading', { name: 'New arrivals' })).toBeVisible()
  await a11y()
  await none.getByRole('link', { name: 'silk shawl', exact: true }).click()
  await expect(page).toHaveURL(/q=silk%20shawl/)
  await expect(page.getByRole('link', { name }).first()).toBeVisible()

  await page.getByRole('link', { name }).first().click()
  await page.getByRole('button', { name: 'Order now' }).click()
  await page.waitForURL(/\/checkout$/)
  await expect(page.getByLabel('Phone number')).toHaveAccessibleDescription(
    'The courier calls this number before delivery. We never share it.',
  )

  await page.goto('/admin')
  for (const step of [
    'Add your shop phone and address',
    'Publish your return and delivery policy pages',
  ])
    await expect(page.getByRole('link', { name: step })).toBeVisible()
})

test('landing pages: build from a product, edit blocks, packs and inline order, stats, hide, copy, prefix (H5)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  const id = uid()
  const [attar, kurta] = [`Attar ${id}`, `Kurta ${id}`]
  const [lpA, lpB] = [slug(`offer ${id}`), slug(`kurta ${id}`)]
  const saveBlocks = async () => {
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  }
  await signedIn(page)
  await page.goto('/admin/landing')
  await expect(page.getByText(/Landing pages are a paid feature/)).toBeVisible()
  expect((await page.goto(`/offer/${lpA}`))!.status()).toBe(404)

  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-landingPages').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-landingPages')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-landingPages').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-landingPages')).toContainText('On')

  await createProduct(page, {
    name: attar,
    price: '1000',
    compareAt: '1200',
    stock: '20',
    description: 'Long lasting rose attar.',
  })
  await editProduct(page, attar)
  await uploadPhoto(page)
  await uploadPhoto(page, '#7a2e10')
  await createProduct(page, { name: kurta, price: '900', stock: '5' })
  await editProduct(page, kurta)
  await page.getByLabel('Options', { exact: true }).fill('Size: M, L')
  await page.getByRole('button', { name: 'Apply options' }).click()
  await expect(page.getByRole('rowheader').first()).toBeVisible()

  // A: filled from the product, night design, video + countdown on.
  const create = async (product: string, title: string, address: string, design: string) => {
    await page.goto('/admin/landing')
    await page
      .getByRole('combobox', { name: 'Product', exact: true })
      .selectOption({ label: product })
    await page
      .getByRole('combobox', { name: 'Design', exact: true })
      .first()
      .selectOption({ label: design })
    await page.getByLabel('Page title').fill(title)
    await page.getByLabel(/^Address \(after/).fill(address)
    await page.getByRole('button', { name: 'Create page' }).click()
    await page.waitForURL(/\/admin\/landing\/[0-9a-f-]{36}$/)
  }
  await create(attar, `Eid ${id}`, lpA, 'Night')
  await a11y()
  await expect(page.getByLabel('Top banner — heading')).toHaveValue(attar)
  await page.getByLabel('Show Video').check()
  await page
    .getByLabel('YouTube or Facebook video link')
    .fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
  await page.getByLabel('Offer ends (countdown)').fill('2030-01-01T10:00')
  await page.getByLabel('Benefits — heading').fill('All you get')
  // Moving a block saves the page too; the first block cannot go higher.
  await page.getByRole('button', { name: 'Move Top banner up' }).click()
  await page.getByRole('button', { name: 'Move Video down' }).click()
  await expect(page.getByRole('heading', { level: 2 }).nth(2)).toHaveText('Video')
  await expect(page.getByLabel('Offer ends (countdown)')).toHaveValue('2030-01-01T10:00')

  await page.goto(`/offer/${lpA}`)
  await expect(page.getByRole('heading', { level: 1, name: attar })).toBeVisible()
  await expect(page.locator('[data-landing="night"]')).toBeVisible()
  await expect(page.locator('header').first()).toBeHidden()
  // 2030 is days away: "Offer ends in 1120d 04:12:09".
  await expect(page.getByRole('timer')).toContainText(/Offer ends in \d+d \d\d:\d\d:\d\d/)
  await expect(page.getByRole('button', { name: 'Play video' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'All you get' })).toBeVisible()
  await page.getByText('How long does delivery take?').click()
  await expect(page.getByText('1–2 days in Dhaka')).toBeVisible()
  await a11y()
  // Leaving through the top shows the offer once per visit; other mouse-outs never do.
  const leave = (clientY: number, related: boolean) =>
    page.evaluate(
      ([y, r]) =>
        document.dispatchEvent(
          new MouseEvent('mouseout', {
            clientY: y as number,
            relatedTarget: r ? document.body : null,
          }),
        ),
      [clientY, related] as const,
    )
  await leave(200, false)
  await leave(-5, true)
  await expect(page.getByRole('dialog')).toBeHidden()
  await leave(-5, false)
  await page.getByRole('dialog').getByRole('link', { name: 'Order now' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await leave(-5, false)
  await expect(page.getByRole('dialog')).toBeHidden()

  // Pack of 2 at 5% off, then 3 at 10% (৳300 off); the shopper's cart stays as it was.
  await page.getByRole('radio', { name: /^2 pcs/ }).check()
  await expect(page.getByTestId('checkout-discount')).toContainText('Pack saving')
  await page
    .getByRole('group', { name: `Quantity: ${attar}` })
    .getByRole('button', { name: '+' })
    .click()
  await expect(page.getByTestId('checkout-discount')).toContainText('300')
  await fillCheckout(page)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)

  // B: a product with sizes sends shoppers to its own page; owner text overrides defaults.
  await create(kurta, `Kurta ${id}`, lpB, 'Fresh green')
  for (const [label, value] of [
    ['Top banner — heading', ''],
    ['Price & countdown — heading', ''],
    ['Order form — heading', ''],
    ['Sticky order bar — heading', ''],
    ['Us vs others — heading', 'Side by side'],
    ['Delivery charges — heading', 'Delivery'],
    ['Questions (FAQ) — heading', 'Ask us'],
    ['Guarantee — heading', 'Promise'],
    ['Delivery charges — text', ''],
  ])
    await page.getByRole('textbox', { name: label!, exact: true }).fill(value!)
  await page.getByLabel('Show Video').check()
  await page.getByLabel("Show the shop's header and footer").check()
  await page.getByLabel('Offer ends (countdown)').fill('2020-01-01T10:00')
  await saveBlocks()
  await page.goto(`/${'offer'}/${lpB}`)
  await expect(page.locator('header').first()).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: kurta })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Choose size or colour' })).toHaveAttribute(
    'href',
    `/p/${slug(kurta)}`,
  )
  await expect(page.getByRole('heading', { name: 'Side by side' })).toBeVisible()
  await expect(page.getByTestId('landing-sticky')).toBeVisible()
  await expect(page.getByRole('timer')).toHaveText('This offer has ended')
  // Leaving by a shop link (client navigation) stops the timer and the leaving popup.
  await page.locator('header').first().getByRole('link').first().click()
  await expect(page).toHaveURL(/\/$/)
  for (const bad of ['not-an-id', '00000000-0000-4000-8000-000000000000'])
    expect((await page.goto(`/admin/landing/${bad}`))!.status()).toBe(404)

  // Stats, search, design filter, hide and show.
  await page.goto('/admin/landing')
  const rowA = page.getByTestId(`landing-${lpA}`)
  await expect(rowA).toContainText('Night')
  await expect(rowA.getByRole('cell').nth(3)).toHaveText('1')
  await expect(rowA.getByRole('cell').nth(4)).toHaveText(/%$/)
  await page.goto('/admin/landing?q=nothing-like-this')
  await expect(page.getByText('No landing pages yet')).toBeVisible()
  await page.goto('/admin/landing?design=fresh')
  await expect(page.getByTestId(`landing-${lpB}`)).toBeVisible()
  await expect(page.getByTestId(`landing-${lpA}`)).toHaveCount(0)
  await page.goto('/admin/landing')
  await rowA.getByRole('button', { name: 'Hide' }).click()
  await expect(rowA).toContainText('Hidden')
  expect((await page.goto(`/offer/${lpA}`))!.status()).toBe(404)
  await page.goto('/admin/landing')
  await rowA.getByRole('button', { name: 'Show' }).click()
  await expect(rowA).not.toContainText('Hidden')

  // A hidden copy to try changes on: packs off, then shown; deleted afterwards.
  await rowA.getByRole('button', { name: 'Copy' }).click()
  await page.waitForURL(/\/admin\/landing\/[0-9a-f-]{36}$/)
  await expect(page.getByLabel('Page title')).toHaveValue(`Eid ${id} (copy)`)
  await page.getByLabel('Show Pack offers').uncheck()
  await page.getByLabel('Hidden from shoppers').uncheck()
  await saveBlocks()
  await page.goto('/admin/landing')
  // Nobody has seen the copy yet: no conversion to show.
  await expect(page.getByTestId(`landing-${lpA}-copy`).getByRole('cell').nth(4)).toHaveText('—')
  await page.goto(`/offer/${lpA}-copy`)
  await expect(page.getByRole('radio', { name: /pcs/ })).toHaveCount(0)
  await expect(
    page.getByRole('group', { name: `Quantity: ${attar}` }).locator('output'),
  ).toHaveText('1')
  await page.goto('/admin/landing')
  await page.getByTestId(`landing-${lpA}-copy`).getByRole('link').click()
  await page.getByLabel('Yes, delete this page').check()
  await page.getByRole('button', { name: 'Delete page' }).click()
  await page.waitForURL(/\/admin\/landing$/)
  await expect(page.getByTestId(`landing-${lpA}-copy`)).toHaveCount(0)

  // The address prefix: shop paths are refused; a new one moves every page.
  const prefix = async (value: string) => {
    await page.goto('/admin/landing')
    await page.getByLabel(/^Address prefix/).fill(value)
    await page.getByRole('button', { name: 'Save' }).last().click()
  }
  await prefix('checkout')
  await expect(page.getByRole('alert')).toBeVisible()
  await prefix('deals')
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  await page.goto(`/deals/${lpB}`)
  await expect(page.getByRole('heading', { level: 1, name: kurta })).toBeVisible()
  expect((await page.goto(`/offer/${lpB}`))!.status()).toBe(404)
  expect((await page.goto(`/deals/no-such-page`))!.status()).toBe(404)
  await prefix('offer')
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
})

test('combos and flash sale: bundle saving at checkout, sale prices, cap, header button, sections (A9, B11)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  const id = uid()
  const [tea, cup, gone, kurti] = [`Tea ${id}`, `Cup ${id}`, `Gone ${id}`, `Kurti ${id}`]
  const saved = async () =>
    expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  // Options read "Name (৳price)": pick by the product's name.
  const choose = async (select: string, product: string) => {
    const box = page.getByRole('combobox', { name: select, exact: true })
    await box.selectOption(
      (await box.locator('option', { hasText: product }).getAttribute('value'))!,
    )
  }
  await signedIn(page)
  for (const [path, text] of [
    ['/admin/combos', /Combos are a paid feature/],
    ['/admin/flash-sale', /Flash sales are a paid feature/],
  ] as const) {
    await page.goto(path)
    await expect(page.getByText(text)).toBeVisible()
  }
  expect((await page.goto('/combos'))!.status()).toBe(404)
  expect((await page.goto('/flash-sale'))!.status()).toBe(404)

  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  for (const feature of ['combos', 'flashSales']) {
    await page.goto('/admin/plan')
    await page.getByTestId(`feature-${feature}`).getByRole('button', { name: 'Grant' }).click()
    await expect(page.getByTestId(`feature-${feature}`)).toContainText('Included')
    await page.goto('/admin/features')
    await page.getByTestId(`module-${feature}`).getByRole('button', { name: 'Turn on' }).click()
    await expect(page.getByTestId(`module-${feature}`)).toContainText('On')
  }
  await createProduct(page, { name: tea, price: '500', compareAt: '600', stock: '10' })
  await editProduct(page, tea)
  await uploadPhoto(page)
  await createProduct(page, { name: cup, price: '300', stock: '10' })
  await createProduct(page, { name: gone, price: '200', stock: '0' })
  await createProduct(page, { name: kurti, price: '1000', stock: '10' })
  await page.goto('/admin/layouts')
  for (const section of ['combos', 'flash-sale']) {
    const row = page.getByTestId(`section-${section}`)
    await row.getByRole('button', { name: 'Turn on' }).click()
    await expect(row).toContainText('On')
  }

  // A9: two combos — one cheaper than its items, one at full price with a sold-out item.
  const combo = async (name: string, slug: string, price: string, items: [string, string][]) => {
    await page.goto('/admin/combos')
    await page.getByLabel('Combo name').fill(name)
    await page.getByLabel(/^Short name for the link/).fill(slug)
    await page.getByLabel('Combo price (৳)').fill(price)
    for (const [i, [product, qty]] of items.entries()) {
      await choose(`Product ${i + 1}`, product)
      await page.getByLabel(`How many of product ${i + 1}`).fill(qty)
    }
    await page.getByRole('button', { name: 'Add combo' }).click()
    await saved()
  }
  await page.goto('/admin/combos')
  await expect(page.getByText('No combos yet')).toBeVisible()
  await a11y()
  await combo(`Tea set ${id}`, `tea-${id}`, '900', [
    [tea, '1'],
    [cup, '2'],
  ])
  await combo(`Plain set ${id}`, `plain-${id}`, '700', [
    [tea, '1'],
    [gone, '1'],
  ])
  await expect(page.getByTestId(`combo-row-tea-${id}`)).toContainText('18% less')

  await page.goto('/')
  const card = page.getByTestId(`combo-tea-${id}`).first()
  await expect(card).toContainText('18% less')
  await expect(page.getByTestId(`combo-plain-${id}`).first().getByRole('button')).toBeDisabled()
  await a11y()
  await page.goto('/combos')
  await page
    .getByTestId(`combo-tea-${id}`)
    .getByRole('button', { name: 'Add combo to cart' })
    .click()
  await page.goto('/checkout')
  await expect(page.getByTestId('checkout-discount')).toContainText('Combo saving')
  await expect(page.getByTestId('checkout-discount')).toContainText('200')
  await fillCheckout(page)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)

  await page.goto('/admin/combos')
  const plain = page.getByTestId(`combo-row-plain-${id}`)
  await plain.getByRole('button', { name: 'Turn off' }).click()
  await expect(plain).toContainText('Off')
  await plain.getByRole('button', { name: 'Turn on' }).click()
  await expect(plain).not.toContainText('Off')
  // An item that leaves the shop hides its combo from shoppers.
  await editProduct(page, cup)
  await page.locator('#status').selectOption('archived')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/\/admin\/products$/)
  await page.goto('/admin/combos')
  await expect(page.getByTestId(`combo-row-tea-${id}`)).toContainText('?')
  await page.goto('/combos')
  await expect(page.getByTestId(`combo-tea-${id}`)).toHaveCount(0)
  await page.goto('/admin/combos')
  for (const slug of [`tea-${id}`, `plain-${id}`])
    await page.getByTestId(`combo-row-${slug}`).getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByTestId(`combo-row-tea-${id}`)).toHaveCount(0)

  // B11: a sale running now (Bangladesh time), by price and by percent, capped.
  const dhaka = (ms: number) => new Date(Date.now() + ms + 6 * 3_600_000).toISOString().slice(0, 16)
  await page.goto('/admin/flash-sale')
  await a11y()
  await page.getByLabel('Sale name').fill(`Weekend ${id}`)
  await page.getByLabel('Starts (Bangladesh time)').fill(dhaka(-3_600_000))
  await page.getByLabel('Ends (Bangladesh time)').fill(dhaka(7_200_000))
  await page.getByLabel('Sale units per product (optional)').fill('5')
  const pick = (n: number, product: string) => choose(`Product ${n}`, product)
  await pick(1, tea)
  await page.getByLabel('Sale price 1 (৳)').fill('400')
  await pick(2, kurti)
  await page.getByLabel('% off 2').fill('10')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await saved()
  await page.reload()
  await expect(page.getByLabel('Sale price 1 (৳)')).toHaveValue('400')
  await expect(page.getByLabel('% off 2')).toHaveValue('10')

  await page.goto('/')
  await expect(page.getByTestId('flash-button')).toBeVisible()
  await expect(page.getByRole('heading', { name: `Weekend ${id}` })).toBeVisible()
  await page.getByTestId('flash-button').click()
  await expect(page.getByRole('heading', { level: 1, name: `Weekend ${id}` })).toBeVisible()
  await expect(page.getByRole('timer')).toContainText(/Ends in \d+:\d\d:\d\d/)
  await expect(page.getByText('Only 5 of each at this price')).toBeVisible()
  await expect(page.getByText('৳400').first()).toBeVisible()
  await expect(page.getByText('৳900').first()).toBeVisible()
  await expect(page.getByText('Flash sale', { exact: true }).first()).toBeVisible()
  await a11y()
  await page.goto(`/p/${slug(tea)}`)
  await expect(page.getByText('৳400').first()).toBeVisible()

  // No cap now; then the owner ends the sale and every price is back.
  await page.goto('/admin/flash-sale')
  await page.getByLabel('Sale units per product (optional)').fill('')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await saved()
  await page.goto('/flash-sale')
  await expect(page.getByText(/Only \d+ of each/)).toHaveCount(0)
  await page.goto('/admin/flash-sale')
  await page.getByRole('button', { name: 'End and remove the sale' }).click()
  await expect(page.getByRole('button', { name: 'End and remove the sale' })).toHaveCount(0)
  expect((await page.goto('/flash-sale'))!.status()).toBe(404)
  await page.goto('/')
  await expect(page.getByTestId('flash-button')).toHaveCount(0)

  // Combos off: the home section shows nothing even if a combo exists.
  await combo(`Last set ${id}`, `last-${id}`, '500', [
    [tea, '1'],
    [kurti, '1'],
  ])
  await page.goto('/admin/features')
  await page.getByTestId('module-combos').getByRole('button', { name: 'Turn off' }).click()
  await expect(page.getByTestId('module-combos')).toContainText('Off')
  await page.goto('/')
  await expect(page.getByTestId(`combo-last-${id}`)).toHaveCount(0)
  await page.goto('/admin/layouts')
  for (const section of ['combos', 'flash-sale'])
    await page.getByTestId(`section-${section}`).getByRole('button', { name: 'Turn off' }).click()
})

test('reels: link and upload sources, cover rules, order, cover-flow carousel, overlay player with Order now (B4)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  const id = uid()
  const [tee, old] = [`Reel tee ${id}`, `Old ${id}`]
  const saved = () => expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  await signedIn(page)
  await page.goto('/admin/reels')
  await expect(page.getByText(/Reels are a paid feature/)).toBeVisible()
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-reels').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-reels')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-reels').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-reels')).toContainText('On')
  await createProduct(page, { name: tee, price: '450', stock: '5' })
  await createProduct(page, { name: old, price: '200', stock: '5' })
  await createProduct(page, { name: `Bare ${id}`, price: '100', stock: '5' })

  const add = async (fill: () => Promise<void>) => {
    await page.goto('/admin/reels')
    await fill()
    await page.getByRole('button', { name: 'Add reel' }).click()
  }
  const product = async (n: number, name: string) => {
    const box = page.getByRole('combobox', { name: `Product in the reel ${n}`, exact: true })
    await box.selectOption((await box.locator('option', { hasText: name }).getAttribute('value'))!)
  }
  const mp4 = Buffer.concat([
    Buffer.from([0, 0, 0, 0x18]),
    Buffer.from('ftypisom'),
    Buffer.alloc(64),
  ])
  await page.goto('/admin/reels')
  await expect(page.getByText('No reels yet')).toBeVisible()
  await a11y()
  // One source only; Instagram needs a cover.
  await add(async () => {
    await page.getByLabel('Reel link').fill('https://www.instagram.com/reel/Cx1abc/')
    await page
      .getByLabel(/^Or upload a video/)
      .setInputFiles({ name: 'r.mp4', mimeType: 'video/mp4', buffer: mp4 })
  })
  await expect(page.getByRole('alert').filter({ hasText: 'one of them, not both' })).toBeVisible()
  await add(async () => page.getByLabel('Reel link').fill('https://www.instagram.com/reel/Cx1abc/'))
  await expect(page.getByRole('alert').filter({ hasText: 'need a cover photo' })).toBeVisible()
  await add(async () => {
    await page.getByLabel('Reel link').fill('https://www.instagram.com/reel/Cx1abc/')
    await page.getByLabel('Cover photo').setInputFiles(await photo())
    await page.getByLabel('Caption').fill(`Unboxing ${id}`)
    await product(1, tee)
  })
  await saved()
  await add(async () => {
    await page.getByLabel('Reel link').fill('https://www.youtube.com/shorts/dQw4w9WgXcQ')
    await page.getByLabel('Caption').fill(`Short ${id}`)
  })
  await saved()
  await add(async () => {
    await page
      .getByLabel(/^Or upload a video/)
      .setInputFiles({ name: 'r.mp4', mimeType: 'video/mp4', buffer: mp4 })
    await product(1, old)
  })
  await saved()
  await expect(page.getByTestId('reel-0')).toContainText('instagram')
  await expect(page.getByTestId('reel-2')).toContainText('Uploaded video')
  // Move the upload up one; the first reel cannot go higher.
  await page.getByRole('button', { name: 'Move reel 3 up' }).click()
  await expect(page.getByTestId('reel-1')).toContainText('Uploaded video')
  await page.getByRole('button', { name: 'Move reel 1 up' }).click()
  await page.getByRole('button', { name: 'Move reel 3 down' }).click()
  await expect(page.getByTestId('reel-0')).toContainText('instagram')

  await page.goto('/admin/layouts')
  await page.getByTestId('section-reels').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('section-reels')).toContainText('On')

  // Shopper: cover-flow, dots and arrows, then the player with its product's Order now.
  await page.goto('/')
  const reels = page.getByRole('region', { name: 'Watch & shop' })
  await expect(reels.getByRole('button', { name: /^Play reel/ })).toHaveCount(3)
  // It opens on the middle reel, with a neighbour on each side.
  const current = (n: number) =>
    expect(reels.getByRole('button', { name: `Reel ${n}`, exact: true })).toHaveAttribute(
      'aria-current',
      'true',
    )
  await current(2)
  await reels.getByRole('button', { name: 'Next reel' }).click()
  await current(3)
  await reels.getByRole('button', { name: 'Previous reel' }).click()
  await current(2)
  await reels.getByRole('button', { name: 'Reel 1', exact: true }).click()
  await expect(reels.getByRole('button', { name: 'Reel 1', exact: true })).toHaveAttribute(
    'aria-current',
    'true',
  )
  await a11y()
  await reels.getByRole('button', { name: `Play reel: Short ${id}` }).click()
  await expect(page.getByRole('dialog').locator('iframe')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await reels.getByRole('button', { name: /^Play reel: Reel ৳/ }).click()
  await expect(page.getByRole('dialog').locator('video')).toBeVisible()
  // When a reel ends the next one plays, and the cover-flow scrolls to it.
  const player = page.getByRole('dialog')
  const first = (await player.getAttribute('aria-label'))!
  await player.locator('video').dispatchEvent('ended')
  await expect(player).not.toHaveAttribute('aria-label', first)
  await expect(player).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await reels.getByRole('button', { name: `Play reel: Unboxing ${id}` }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Order now' }).click()
  await page.waitForURL(/\/checkout$/)
  await expect(page.getByText(tee).first()).toBeVisible()

  // The product page shows the reels it is in (none, none shown).
  await page.goto(`/p/${slug(tee)}`)
  await expect(page.getByRole('button', { name: `Play reel: Unboxing ${id}` })).toBeVisible()
  await page.goto(`/p/${slug(`Bare ${id}`)}`)
  await expect(page.getByRole('region', { name: 'Watch & shop' })).toHaveCount(0)
  // A product that leaves the shop drops out of its reel.
  await editProduct(page, old)
  await page.locator('#status').selectOption('archived')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/\/admin\/products$/)
  await page.goto('/admin/reels')
  await expect(page.getByTestId('reel-1')).toContainText('?')
  await page.goto('/')
  await expect(
    page.getByRole('button', { name: /^Play reel: Reel/ }).filter({ hasNotText: '৳' }),
  ).toHaveCount(1)
  await page.goto('/admin/reels')
  await page.getByTestId('reel-1').getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByTestId('reel-2')).toHaveCount(0)
  await page.goto('/admin/layouts')
  await page.getByTestId('section-reels').getByRole('button', { name: 'Turn off' }).click()
})

test('popups, newsletter sign-up and social proof toasts (B7, B8, B13)', async ({
  page,
  a11y,
  playwright,
}) => {
  test.setTimeout(150_000)
  const id = uid()
  const gift = `Gift ${id}`
  const saved = () => expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  await signedIn(page)
  await page.goto('/admin/popups')
  await expect(page.getByText(/Popups are a paid feature/)).toBeVisible()
  await page.goto('/admin/newsletter')
  await expect(page.getByText('No sign-ups yet')).toBeVisible()
  expect(await (await page.request.get('/api/social-proof')).json()).toEqual([])
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  for (const feature of ['popups', 'socialProof']) {
    await page.goto('/admin/plan')
    await page.getByTestId(`feature-${feature}`).getByRole('button', { name: 'Grant' }).click()
    await expect(page.getByTestId(`feature-${feature}`)).toContainText('Included')
    await page.goto('/admin/features')
    await page.getByTestId(`module-${feature}`).getByRole('button', { name: 'Turn on' }).click()
    await expect(page.getByTestId(`module-${feature}`)).toContainText('On')
  }
  await createProduct(page, { name: gift, price: '300', stock: '9' })
  await page.goto('/admin/layouts')
  await page.getByTestId('section-newsletter').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('section-newsletter')).toContainText('On')

  // B13: a bad contact is refused, an email with consent is kept.
  await page.goto('/')
  const signUp = page.getByRole('region', { name: 'Get offers first' })
  await signUp.getByLabel('Mobile number or email').fill('not a contact')
  await signUp.getByLabel(/I agree to get offers/).check()
  await signUp.getByRole('button', { name: 'Sign me up' }).click()
  await expect(signUp.getByRole('alert')).toContainText('Bangladeshi mobile number or an email')
  await signUp.getByLabel('Mobile number or email').fill(`news-${id}@example.com`)
  await signUp.getByRole('button', { name: 'Sign me up' }).click()
  await expect(signUp.getByRole('status')).toHaveText("Thank you — you're on the list.")
  await page.goto('/admin/newsletter')
  await expect(page.getByTestId('subscribers')).toContainText(`news-${id}@example.com`)
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: /^Download \d+ sign-ups/ }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('newsletter.csv')
  expect(readFileSync((await file.path())!, 'utf8')).toContain(`news-${id}@example.com,email,`)
  const anon = await playwright.request.newContext({ baseURL: page.url() })
  expect((await anon.get('/admin/newsletter/export')).status()).toBe(403)
  await anon.dispose()

  // B8: popups in list order — the first that fits the page and screen and is due shows.
  const popup = async (o: Record<string, string>) => {
    await page.goto('/admin/popups')
    for (const [label, value] of Object.entries(o)) {
      const select = page.getByRole('combobox', { name: label, exact: true })
      if ((await select.count()) > 0) {
        const option = select.locator('option', { hasText: value })
        await select.selectOption((await option.first().getAttribute('value'))!)
      } else await page.getByLabel(label, { exact: true }).fill(value)
    }
    await page.getByRole('button', { name: 'Add popup' }).click()
    await saved()
  }
  await page.goto('/admin/popups')
  await expect(page.getByText('No popups yet.')).toBeVisible()
  await a11y()
  // One popup is for the other kind of screen (never shows here); the newsletter one is for this kind.
  const [elsewhere, here] =
    page.viewportSize()!.width < 768
      ? ['Computers only', 'Phones only']
      : ['Phones only', 'Computers only']
  await popup({ Heading: `Other screen ${id}`, Screens: elsewhere, 'Delay (seconds)': '0' })
  await popup({
    Heading: `Welcome ${id}`,
    'Show on': 'Home page',
    'Delay (seconds)': '0',
    'Button text (optional)': 'Shop now',
    'Button link (e.g. /c/tea)': '/search',
  })
  await popup({
    Type: 'Product promo',
    Heading: `Treat ${id}`,
    Text: 'Today only',
    'Product (for a product promo)': gift,
    'Show on': 'Product pages',
    When: 'After scrolling',
    'Scroll depth (%)': '100',
    'Show again after (days, 0 = every visit)': '0',
  })
  await popup({
    Type: "Your order isn't finished",
    Heading: `Wait ${id}`,
    'Show on': 'Checkout',
    When: 'When leaving',
    'Show again after (days, 0 = every visit)': '0',
  })
  await popup({
    Type: 'Newsletter sign-up',
    Heading: `News ${id}`,
    'Delay (seconds)': '6',
    'Show again after (days, 0 = every visit)': '0',
    Screens: here,
  })
  await expect(page.getByTestId(`popup-Wait ${id}`)).toContainText('Checkout')

  const dialog = page.getByRole('dialog')
  await page.goto('/')
  await expect(dialog).toHaveAccessibleName(`Welcome ${id}`)
  await expect(dialog.getByRole('link', { name: 'Shop now' })).toHaveAttribute('href', '/search')
  await dialog.getByRole('button', { name: 'Close' }).click()
  // Gone from the page, not just hidden: the shop's close handler has run.
  await expect(page.locator('dialog[aria-label^="Welcome"]')).toHaveCount(0)
  // Seen today: the next fitting popup (newsletter, after 6 s) shows instead.
  await page.goto('/')
  await expect(dialog).toHaveAccessibleName(`News ${id}`, { timeout: 15_000 })
  await expect(dialog.getByLabel('Mobile number or email')).toBeVisible()
  await page.keyboard.press('Escape')
  // A Link clicked before React has hydrated it is a full page load, not an in-app move.
  const clientNav = async (link: Locator) => {
    await expect
      .poll(() => link.evaluate((a) => Object.keys(a).some((k) => k.startsWith('__reactProps'))))
      .toBe(true)
    await link.click()
  }
  // Leaving before the delay: nothing shows on the next page until its own trigger.
  await page.goto('/')
  await clientNav(page.locator('main a[href^="/p/"]').first())
  await page.waitForURL(/\/p\//)

  await page.goto(`/p/${slug(gift)}`)
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await expect(dialog).toHaveAccessibleName(`Treat ${id}`)
  await expect(dialog).toContainText(gift)
  await dialog.getByRole('button', { name: 'Buy' }).click()
  await page.waitForURL(/\/checkout$/)
  const leave = (y: number, related: boolean) =>
    page.evaluate(
      ([cy, r]) =>
        document.dispatchEvent(
          new MouseEvent('mouseout', {
            clientY: cy as number,
            relatedTarget: r ? document.body : null,
          }),
        ),
      [y, related] as const,
    )
  await leave(200, false)
  await leave(-5, true)
  await expect(dialog).toHaveCount(0)
  await leave(-5, false)
  await expect(dialog).toHaveAccessibleName(`Wait ${id}`)
  await a11y()
  await dialog.getByRole('button', { name: 'Finish my order' }).click()
  await expect(dialog).toHaveCount(0)
  // Leaving the product page (client side) before scrolling stops its scroll watch.
  const home = () => page.locator('header a[href="/"]').first()
  await page.goto(`/p/${slug(gift)}`)
  await clientNav(home())
  await page.waitForURL(/\/$/)
  await page.goto('/checkout')
  await clientNav(home())
  await page.waitForURL(/\/$/)

  await page.goto('/admin/popups')
  const news = page.getByTestId(`popup-News ${id}`)
  await news.getByRole('button', { name: 'Turn off' }).click()
  await expect(news).toContainText('Off')
  await news.getByRole('button', { name: 'Turn on' }).click()
  await expect(news).not.toContainText('Off')
  // A product promo whose product leaves the shop is not shown.
  await createProduct(page, { name: `Gone ${id}`, price: '100', stock: '3' })
  await popup({
    Type: 'Product promo',
    Heading: `Gone ${id}`,
    'Product (for a product promo)': `Gone ${id}`,
    'Delay (seconds)': '0',
    'Show again after (days, 0 = every visit)': '0',
  })
  await editProduct(page, `Gone ${id}`)
  await page.locator('#status').selectOption('archived')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/\/admin\/products$/)
  await page.goto('/search')
  await expect(page.getByRole('dialog').filter({ hasText: `Gone ${id}` })).toHaveCount(0)
  await page.goto('/admin/popups')
  for (const title of [
    `Other screen ${id}`,
    `Welcome ${id}`,
    `Treat ${id}`,
    `Wait ${id}`,
    `News ${id}`,
    `Gone ${id}`,
  ])
    await page.getByTestId(`popup-${title}`).getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByText('No popups yet.')).toBeVisible()

  // B7: a confirmed order becomes a toast (first name, area, product); off on checkout; dismiss sticks.
  await page.goto(`/p/${slug(gift)}`)
  await page.getByRole('button', { name: 'Order now' }).click()
  await page.waitForURL(/\/checkout$/)
  await fillCheckout(page)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  await page.goto(`/admin/orders?q=${no}`)
  await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
  await page.getByRole('button', { name: 'Confirm order' }).click()
  await expect(page.getByRole('button', { name: 'Confirm order' })).toHaveCount(0)
  await page.clock.install()
  await page.goto('/')
  const toast = page.getByTestId('social-proof')
  // The toast's first timer starts once the page has hydrated: step the clock until it shows.
  const toastShows = () =>
    expect
      .poll(
        async () => {
          await page.clock.fastForward(1_000)
          return toast.isVisible()
        },
        { timeout: 30_000 },
      )
      .toBe(true)
  await toastShows()
  await expect(toast).toContainText('Rahim from Mirpur ordered')
  await page.locator('main a[href^="/p/"]').first().click()
  await page.waitForURL(/\/p\//)
  await expect(toast).toBeVisible()
  await page.goto('/checkout')
  await page.clock.fastForward(8_500)
  await expect(toast).toHaveCount(0)
  await page.goto('/')
  await toastShows()
  await page.clock.fastForward(6_000)
  await expect(toast).toHaveCount(0)
  // At most three toasts a visit: after the third, the next turn does nothing.
  // runFor fires timers set along the way (fastForward fires each due timer once).
  await page.clock.runFor(110_000)
  await page.goto('/')
  await toastShows()
  await toast.getByRole('button', { name: 'Close' }).click()
  await expect(toast).toHaveCount(0)
  await page.reload()
  await page.clock.fastForward(8_500)
  await expect(toast).toHaveCount(0)
  await page.goto('/admin/layouts')
  await page.getByTestId('section-newsletter').getByRole('button', { name: 'Turn off' }).click()
})

test('AI usage & limits page (I7)', async ({ page, a11y }) => {
  const saved = () => expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  await signedIn(page)
  await page.goto('/admin/ai/usage')
  const chat = page.getByTestId('ai-chat')
  await expect(chat).toContainText('Premium')
  await expect(chat).toContainText(/\d+ of 1000 this month/)
  await expect(page.getByTestId('ai-image')).toContainText('0 of 20 pictures this month')
  await expect(chat.getByRole('link', { name: /Get more AI/ })).toHaveAttribute(
    'href',
    '/admin/plan',
  )
  await expect(page.getByTestId('ai-total')).toContainText(/\$\d+\.\d\d/)
  // Only Root Logic Lab sees the shared budget and can change a shop's limits.
  await expect(page.getByTestId('ai-budget')).toHaveCount(0)
  await expect(chat.getByLabel("This shop's monthly limit")).toHaveCount(0)
  await a11y()

  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-aiChat').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-aiChat')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-aiChat').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-aiChat')).toContainText('On')
  await page.goto('/admin/ai/usage')
  await expect(chat).toContainText('On')
  await expect(chat.getByRole('link', { name: /Get more AI/ })).toHaveCount(0)
  await expect(page.getByTestId('ai-budget')).toContainText('monthly AI budget')
  const limit = chat.getByLabel("This shop's monthly limit")
  await limit.fill('0')
  await chat.getByRole('button', { name: 'Save' }).click()
  await saved()
  await expect(chat).toContainText('Limit reached')
  await expect(chat.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  await expect(chat.getByRole('link', { name: /Get more AI/ })).toBeVisible()
  await a11y()
  await limit.fill('')
  await chat.getByRole('button', { name: 'Save' }).click()
  await saved()
  await expect(chat).toContainText(/\d+ of 1000 this month/)
  await expect(limit).toHaveValue('')
  await page.goto('/admin/features')
  await page.getByTestId('module-aiChat').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-aiChat').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-aiChat')).toContainText('Premium')
})

test('AI shop assistant: knowledge, streamed answers, products, cart and checkout (I1)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  const id = uid()
  const [tea, kurta] = [`Tea ${id}`, `Kurta ${id}`]
  const saved = () => expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  await signedIn(page)
  await page.goto('/admin/ai/knowledge')
  await expect(page.getByText(/premium feature/)).toBeVisible()
  // Closed while the module is off: no answers, whatever is sent.
  expect((await page.request.post('/api/ai/chat', { data: {} })).status()).toBe(404)

  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-aiChat').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-aiChat')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-aiChat').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-aiChat')).toContainText('On')

  // Knowledge: paste one document, upload another, switch it off and on, remove it.
  await page.goto('/admin/ai/knowledge')
  await expect(page.getByText(/No documents yet/)).toBeVisible()
  await page.getByLabel('Title (e.g. Return policy)').fill('Returns')
  await page
    .getByRole('textbox', { name: 'Paste the text' })
    .fill('Return within 7 days of delivery.')
  await page.getByRole('button', { name: 'Add document' }).click()
  await saved()
  await page.getByLabel('Title (e.g. Return policy)').fill('Care')
  await page.getByLabel(/upload a \.txt or \.md file/).setInputFiles({
    name: 'care.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Keep attar away from sunlight.'),
  })
  await page.getByRole('button', { name: 'Add document' }).click()
  const care = page.getByTestId('doc-Care')
  await expect(care).toContainText('about 8 tokens')
  await care.getByRole('button', { name: 'Turn off' }).click()
  await expect(care).toContainText('Not used')
  await care.getByRole('button', { name: 'Turn on' }).click()
  await expect(care).toContainText('Used by the assistant')
  await a11y()
  await care.getByRole('button', { name: 'Remove' }).click()
  await expect(care).toHaveCount(0)
  await createProduct(page, { name: tea, price: '300', stock: '5' })
  await createProduct(page, { name: kurta, price: '900', stock: '0' })
  await editProduct(page, kurta)
  await page.getByLabel('Options', { exact: true }).fill('Size: M')
  await page.getByRole('button', { name: 'Apply options' }).click()
  await page.getByLabel('Stock quantity — M', { exact: true }).fill('2')
  await page.getByRole('button', { name: 'Update prices and stock' }).click()

  // A request without a chat is answered, not crashed on.
  const bad = await page.request.post('/api/ai/chat', { data: {} })
  expect(await bad.text()).toContain('Please type a message.')

  await page.goto('/')
  const chat = page.getByRole('dialog', { name: 'Shop assistant' })
  const log = chat.getByRole('log')
  const ask = async (q: string) => {
    await chat.getByLabel('Type your question').fill(q)
    await chat.getByRole('button', { name: 'Send' }).click()
    await expect(chat.getByRole('button', { name: 'Send' })).toBeEnabled()
  }
  await page.waitForLoadState('networkidle')
  await page.locator('details > summary').filter({ hasText: 'Help' }).click()
  await page.getByRole('link', { name: 'Ask us (AI assistant)' }).click()
  await expect(log).toContainText('Ask me about products')
  await a11y()
  await chat.getByRole('button', { name: 'What is the delivery charge?' }).click()
  await expect(log).toContainText('Delivery: Inside Dhaka ৳60')
  await expect(chat.getByRole('button', { name: 'What is the delivery charge?' })).toHaveCount(0)
  // Empty messages are not sent.
  await chat.getByLabel('Type your question').press('Enter')
  await ask('what about returns?')
  await expect(log).toContainText('From the shop: Return within 7 days of delivery.')
  await ask(id)
  await expect(log).toContainText(`I found`)
  await expect(log.getByRole('link', { name: `${kurta} · ৳900` })).toBeVisible()
  await expect(log.getByRole('link', { name: 'Choose options' })).toHaveAttribute(
    'href',
    `/p/${slug(kurta)}`,
  )
  await ask(`add ${tea.toLowerCase()}`)
  await expect(log).toContainText(`Added ${tea} to your cart.`)
  const drawer = page.getByRole('dialog', { name: 'Cart' })
  await expect(drawer).toContainText(tea)
  await page.keyboard.press('Escape')
  await ask('please refuse')
  await expect(log).toContainText("Sorry, I can't help with that.")
  // The chat survives a reload in this tab, and closes on ×.
  await page.reload()
  await expect(log).toContainText(`Added ${tea} to your cart.`)
  await chat.getByRole('button', { name: 'Close' }).click()
  await expect(chat).toHaveCount(0)
  expect(page.url()).not.toContain('#ask')

  // Limit reached: the shopper is told, and the next answer works once the limit is lifted.
  await page.goto('/admin/ai/usage')
  const usage = page.getByTestId('ai-chat')
  await expect(usage).toContainText(/\d+ of 1000 this month/)
  // Limit = what was used so far (other runs share this shop's month).
  const used = /(\d+) of 1000/.exec((await usage.textContent())!)![1]!
  await usage.getByLabel("This shop's monthly limit").fill(used)
  await usage.getByRole('button', { name: 'Save' }).click()
  await saved()
  await page.goto('/#ask')
  await ask('hello again')
  await expect(log.getByRole('alert')).toContainText("This month's AI limit is used up")
  await page.goto('/admin/ai/usage')
  await usage.getByLabel("This shop's monthly limit").fill('')
  await usage.getByRole('button', { name: 'Save' }).click()
  await saved()
  await page.goto('/#ask')
  await ask('go to checkout')
  await page.waitForURL(/\/checkout$/)
  await page.goto('/#ask')
  await ask(tea)
  await log.getByRole('button', { name: 'Order now' }).last().click()
  await page.waitForURL(/\/checkout$/)
  await expect(page.getByRole('main')).toContainText(tea)
  // A chat saved in a form this version can't read starts over.
  await page.evaluate(() => sessionStorage.setItem('rlc-chat', '{broken'))
  await page.goto('/#ask')
  await expect(log).toContainText('Ask me about products')
  await expect(log).not.toContainText('Added')

  await page.goto('/admin/features')
  await page.getByTestId('module-aiChat').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-aiChat').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-aiChat')).toContainText('Premium')
})

test('chat-to-order: the assistant prepares, the shopper confirms with a code (I2)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  const id = uid()
  const ghee = `Ghee ${id}`
  const phone = `019${Date.now().toString().slice(-8)}`
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-aiChat').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-aiChat')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-aiChat').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-aiChat')).toContainText('On')
  await createProduct(page, { name: ghee, price: '500', stock: '5' })
  await otpToggles(page, true, false)

  await page.goto('/#ask')
  const chat = page.getByRole('dialog', { name: 'Shop assistant' })
  const log = chat.getByRole('log')
  const ask = async (q: string) => {
    await chat.getByLabel('Type your question').fill(q)
    await chat.getByRole('button', { name: 'Send' }).click()
    await expect(chat.getByRole('button', { name: 'Send' })).toBeEnabled()
  }
  await expect(log).toContainText('Ask me about products')
  // Nothing in the cart yet: there is nothing to order.
  await ask(
    `order name=Rahima Khatun; phone=${phone}; address=House 4, Road 2; area=Mirpur; district=Dhaka`,
  )
  await expect(log).toContainText('Sorry: the cart is empty.')
  await ask(`add ${ghee.toLowerCase()}`)
  await expect(log).toContainText(`Added ${ghee} to your cart.`)
  await page.keyboard.press('Escape')
  // Checkout's own rules answer: a bad phone is refused before any summary.
  await ask(
    'order name=Rahima Khatun; phone=123; address=House 4, Road 2; area=Mirpur; district=Dhaka',
  )
  await expect(log).toContainText('Sorry: validation.')
  await ask(
    `order name=Rahima Khatun; phone=${phone}; address=House 4, Road 2; area=Mirpur; district=Dhaka`,
  )
  const card = log.getByRole('form', { name: 'Your order' })
  await expect(card).toContainText(`1 × ${ghee}`)
  await expect(card).toContainText('Inside Dhaka')
  await expect(card).toContainText('৳560')
  await a11y()
  await card.getByRole('button', { name: 'Confirm order' }).click()
  await expect(card).toContainText(`We sent a code to •••••••${phone.slice(-3)}`)
  await card.getByLabel('Verification code').fill('000000')
  await card.getByRole('button', { name: 'Confirm order' }).click()
  await expect(card.getByRole('alert')).toBeVisible()
  await card.getByLabel('Verification code').fill(lastCode(phone))
  await card.getByRole('button', { name: 'Confirm order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')

  await page.goto('/admin/orders?source=chat')
  const row = page.getByRole('link').filter({ hasText: `#${no}` })
  await expect(row.getByTestId('order-source')).toHaveText('Chat')
  await otpToggles(page, false, false)
  await page.goto('/admin/features')
  await page.getByTestId('module-aiChat').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-aiChat').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-aiChat')).toContainText('Premium')
})

test('writing help: description, SEO, translation and landing text with Undo (I6)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  const id = uid()
  const tea = `Tea ${id}`
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  // Earlier tests may have left these on; switch on whatever is still off.
  const ensureOn = async (feature: string) => {
    await page.goto('/admin/plan')
    const plan = page.getByTestId(`feature-${feature}`)
    if (await plan.getByRole('button', { name: 'Grant' }).isVisible())
      await plan.getByRole('button', { name: 'Grant' }).click()
    await expect(plan).toContainText('Included')
    await page.goto('/admin/features')
    const mod = page.getByTestId(`module-${feature}`)
    if (await mod.getByRole('button', { name: 'Turn on' }).isVisible())
      await mod.getByRole('button', { name: 'Turn on' }).click()
    await expect(mod.getByRole('button', { name: 'Turn off' })).toBeVisible()
  }
  await createProduct(page, { name: tea, price: '250', stock: '9' })
  await editProduct(page, tea)
  // Off until "Do it with AI" is on.
  await expect(page.getByRole('button', { name: 'Write with AI' })).toHaveCount(0)
  await ensureOn('aiAdmin')
  await editProduct(page, tea)
  const description = page.getByRole('textbox', { name: 'Description', exact: true })
  await description.fill('')
  await page.getByLabel('Product name', { exact: true }).fill('')
  await page.getByRole('button', { name: 'Write with AI' }).click()
  await expect(
    page.getByRole('alert').filter({ hasText: 'Type a name or some notes first' }),
  ).toBeVisible()
  await page.getByLabel('Product name', { exact: true }).fill(tea)
  await description.fill('fresh leaves from Sylhet')
  await page.getByRole('button', { name: 'Write with AI' }).click()
  await expect(description).toHaveValue(`${tea} — fresh leaves from Sylhet.`)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(description).toHaveValue('fresh leaves from Sylhet')
  await page.getByRole('button', { name: 'Translate to বাংলা' }).click()
  await expect(description).toHaveValue('[বাংলা] fresh leaves from Sylhet')
  await page.getByRole('button', { name: 'Translate to English' }).click()
  await expect(description).toHaveValue('[English] [বাংলা] fresh leaves from Sylhet')
  await page.getByRole('button', { name: 'Write SEO with AI' }).click()
  await expect(page.getByLabel('SEO title')).toHaveValue(`${tea} | Buy online`)
  await expect(page.getByLabel('Meta description')).toHaveValue(
    `Order ${tea} with cash on delivery.`,
  )
  await a11y()
  // The answer is a draft: Save keeps it.
  await page.getByRole('button', { name: 'Save' }).first().click()
  await expect(page).toHaveURL(/\/admin\/products$/)
  await editProduct(page, tea)
  await expect(page.getByLabel('SEO title')).toHaveValue(`${tea} | Buy online`)

  await ensureOn('landingPages')
  await page.goto('/admin/landing')
  await page.getByRole('combobox', { name: 'Product', exact: true }).selectOption({ label: tea })
  await page.getByLabel('Page title').fill(`Tea offer ${id}`)
  await page.getByLabel(/^Address \(after/).fill(slug(`tea ${id}`))
  await page.getByRole('button', { name: 'Create page' }).click()
  await page.waitForURL(/\/admin\/landing\/[0-9a-f-]{36}$/)
  const banner = page.getByRole('textbox', { name: 'Top banner — text' })
  await banner.fill('Fresh tea every morning')
  await page.getByRole('button', { name: 'Write another way (AI)' }).first().click()
  await expect(banner).toHaveValue('Fresh take: Fresh tea every morning')
  await banner.fill('please refuse this')
  await page.getByRole('button', { name: 'Write another way (AI)' }).first().click()
  await expect(page.getByRole('alert').filter({ hasText: 'could not write this' })).toBeVisible()
  await banner.fill('provider down')
  await page.getByRole('button', { name: 'Write another way (AI)' }).first().click()
  await expect(page.getByRole('alert').filter({ hasText: 'Something went wrong' })).toBeVisible()

  await page.goto('/admin/ai/usage')
  await expect(page.getByTestId('ai-copy')).toContainText(/\d+ of 200 this month/)
  await page.goto('/admin/features')
  await page.getByTestId('module-aiAdmin').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-aiAdmin').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-aiAdmin')).toContainText('Premium')
})

test('Do it with AI: answers as tables, changes only after Confirm (I5)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  const id = uid()
  const rice = `Rice ${id}`
  await signedIn(page)
  await page.goto('/admin/ai/assistant')
  await expect(page.getByText(/Ask about sales, stock and orders/)).toBeVisible()
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-aiAdmin').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-aiAdmin')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-aiAdmin').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-aiAdmin')).toContainText('On')
  await createProduct(page, { name: rice, price: '100', stock: '3' })
  await cartWith(page, rice)
  await fillCheckout(page)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')

  await page.goto('/admin/ai/assistant')
  const log = page.getByRole('log')
  const ask = async (q: string) => {
    await page.getByLabel('e.g. How were sales today?').fill(q)
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(page.getByRole('button', { name: 'Send' })).toBeEnabled()
  }
  await page.getByRole('button', { name: 'How were sales today?' }).click()
  await expect(log.getByRole('table', { name: 'Sales (today)' })).toContainText('Orders placed')
  await page.getByRole('button', { name: 'Which products are low stock?' }).click()
  await expect(log.getByRole('table', { name: 'Low stock' })).toContainText(rice)
  await page.getByRole('button', { name: 'Show pending orders' }).click()
  await expect(log.getByRole('table', { name: 'Orders' }).last()).toContainText(`#${no}`)
  await a11y()
  // Empty messages are not sent.
  await page.getByLabel('e.g. How were sales today?').press('Enter')

  await ask(`confirm #${no}`)
  const card = log.getByRole('region', { name: 'Check before it is done' }).last()
  await expect(card).toContainText(`Move #${no} to CONFIRMED`)
  await card.getByRole('button', { name: 'Confirm' }).click()
  await expect(card.getByRole('status')).toHaveText('Done')
  await page.goto(`/admin/orders?q=${no}`)
  await expect(page.getByRole('link').filter({ hasText: `#${no}` })).toContainText('Confirmed')

  await page.goto('/admin/ai/assistant')
  await ask(`stock +5 ${slug(rice)}`)
  const stockCard = log.getByRole('region', { name: 'Check before it is done' }).last()
  await expect(stockCard).toContainText(`Add 5 ${rice}`)
  await stockCard.getByRole('button', { name: 'Cancel' }).click()
  await stockCard.getByRole('button', { name: 'Confirm' }).click()
  await expect(stockCard.getByRole('alert')).toContainText('already done or cancelled')
  await ask(`price ${slug(rice)} 120`)
  const priceCard = log.getByRole('region', { name: 'Check before it is done' }).last()
  await expect(priceCard).toContainText(`Price of ${rice}: ৳100 → ৳120`)
  await priceCard.getByRole('button', { name: 'Confirm' }).click()
  await expect(priceCard.getByRole('status')).toHaveText('Done')
  await ask('please refuse')
  await expect(log.getByRole('alert').last()).toContainText('could not write this')
  await ask('provider down')
  await expect(log.getByRole('alert').last()).toContainText('Something went wrong')
  await editProduct(page, rice)
  await expect(page.getByLabel('Price (৳)', { exact: true })).toHaveValue('120')

  await page.goto('/admin/features')
  await page.getByTestId('module-aiAdmin').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-aiAdmin').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-aiAdmin')).toContainText('Premium')
})

test('try-on: consent, an AI preview, two a day, a failed try is not counted (I3)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  const id = uid()
  const [kurta, broken] = [`Kurta ${id}`, `Provider down ${id}`]
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  for (const name of [kurta, broken]) {
    await createProduct(page, { name, price: '900', stock: '5' })
    await editProduct(page, name)
    await uploadPhoto(page)
  }
  const button = page.getByRole('button', { name: 'How will it look on me? (AI)' })
  await page.goto(`/p/${slug(kurta)}`)
  await expect(button).toHaveCount(0)
  expect(
    (await page.request.post('/api/ai/try-on', { multipart: { consent: 'on' } })).status(),
  ).toBe(404)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-aiImage').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-aiImage')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-aiImage').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-aiImage')).toContainText('On')

  // Nothing sent but the tick: answered with what is missing.
  const bare = await page.request.post('/api/ai/try-on', {
    multipart: { consent: 'on', productId: 'x' },
  })
  expect(await bare.json()).toEqual({ error: 'Please choose a photo (JPG or PNG, up to 8 MB).' })
  // A fresh browser for today's two tries (the shop counts per network address + browser).
  await page.setExtraHTTPHeaders({ 'user-agent': `rlc-e2e ${id}` })
  const dialog = page.getByRole('dialog', { name: 'See it on you' })
  const make = async (file: { name: string; mimeType: string; buffer: Buffer }) => {
    await dialog.getByLabel(/I agree to send this photo/).check()
    await dialog.getByLabel('Your photo (or a photo of your room)').setInputFiles(file)
    await dialog.getByRole('button', { name: 'Make my preview' }).click()
  }
  const preview = dialog.getByRole('img', { name: /^AI preview/ })
  await page.goto(`/p/${slug(broken)}`)
  await page.waitForLoadState('networkidle')
  await button.click()
  await make(await photo('#aa5533'))
  await expect(dialog.getByRole('alert')).toContainText('Something went wrong')

  await page.goto(`/p/${slug(kurta)}`)
  await page.waitForLoadState('networkidle')
  await button.click()
  await a11y()
  await make({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not an image') })
  await expect(dialog.getByRole('alert')).toContainText('Please choose a photo')
  await make(await photo('#aa5533'))
  await expect(dialog.getByRole('status')).toContainText(/Making your preview… [1-9] s/)
  await expect(preview).toBeVisible()
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  await make(await photo('#335577'))
  await expect(preview).toBeVisible()
  await make(await photo('#557733'))
  await expect(dialog.getByRole('alert')).toContainText("You have used today's previews")
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toHaveCount(0)
  await page.setExtraHTTPHeaders({})

  await page.goto('/admin/ai/usage')
  await expect(page.getByTestId('ai-image')).toContainText(/\d+ of 20 pictures this month/)
  await page.goto('/admin/features')
  await page.getByTestId('module-aiImage').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-aiImage').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-aiImage')).toContainText('Premium')
})

test('customers and follow-ups: numbers, tags, notes, reminders, block (F7, F5)', async ({
  page,
  a11y,
}) => {
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  test.setTimeout(120_000)
  const id = uid()
  const ghee = `Ghee ${id}`
  const phone = `017${Date.now().toString().slice(-8)}`
  const saved = () =>
    expect(page.getByRole('status').filter({ hasText: 'Saved' }).last()).toBeVisible()
  await signedIn(page)
  await createProduct(page, { name: ghee, price: '400', stock: '9' })
  await cartWith(page, ghee)
  await fillCheckout(page, phone)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')

  for (const bad of ['not-a-customer', '00000000-0000-4000-8000-000000000000'])
    expect((await page.goto(`/admin/customers/${bad}`))!.status()).toBe(404)
  await page.goto('/admin/customers?q=nobody-at-all')
  await expect(page.getByText('No customers yet.', { exact: false })).toBeVisible()
  await page.goto(`/admin/customers?q=${phone}`)
  const row = page.getByTestId('customers').getByRole('row').filter({ hasText: phone })
  await expect(row).toContainText('Rahim Uddin')
  await a11y()
  await row.getByRole('link', { name: 'Rahim Uddin' }).click()
  await expect(page.getByTestId('customer-stats')).toContainText('Orders1')
  await expect(page.getByRole('link', { name: 'WhatsApp', exact: true })).toHaveAttribute(
    'href',
    `https://wa.me/88${phone}`,
  )
  await expect(page.getByText('Nothing to follow up.', { exact: false })).toBeVisible()
  const profile = page.url()

  await page.getByLabel(/Tags, separated by commas/).fill('VIP, wholesale')
  await page.getByRole('button', { name: 'Save' }).first().click()
  await saved()
  await page.getByRole('textbox', { name: 'New note' }).fill('Prefers evening delivery')
  await page.getByRole('button', { name: 'Add note' }).click()
  await expect(page.getByTestId('notes')).toContainText('Prefers evening delivery')
  await page.getByLabel('What to do').fill(`Call ${id} about the next jar`)
  await page.getByRole('button', { name: 'Add follow-up' }).click()
  const mine = page
    .getByTestId('follow-ups')
    .getByRole('listitem')
    .filter({ hasText: `Call ${id}` })
  await expect(mine).toContainText('Due')
  await a11y()
  // The menu (Full mode) shows how many are due; on phones the More page does.
  await page.goto(`/admin/mode?to=pro&back=${encodeURIComponent('/admin/follow-ups')}`)
  const narrow = page.viewportSize()!.width < 1024
  if (narrow) await page.goto('/admin/more')
  const menu = narrow ? page.getByRole('main') : page.getByRole('navigation', { name: 'Admin' })
  await expect(menu.getByRole('link', { name: /^Follow-ups \(\d+\)$/ })).toBeVisible()

  await page.goto('/admin/customers?tag=vip')
  await expect(page.getByTestId('customers')).toContainText(phone)
  await expect(page.getByRole('combobox', { name: 'Tag' })).toHaveValue('vip')

  await page.goto('/admin/follow-ups')
  await expect(page.getByTestId('due-count')).toContainText(/\d+ due today or earlier/)
  const item = page
    .getByTestId('follow-ups')
    .getByRole('listitem')
    .filter({ hasText: `Call ${id}` })
  await item.getByRole('button', { name: 'Done' }).click()
  await expect(item).toHaveCount(0)
  await page.getByRole('link', { name: 'Show done' }).click()
  await item.getByRole('button', { name: 'Not done' }).click()
  await expect(item).toHaveCount(0)
  await page.getByRole('link', { name: 'Show open' }).click()
  await expect(item).toBeVisible()

  // A reminder on the order itself.
  await page.goto(`/admin/orders?q=${no}`)
  await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
  await page.getByLabel('What to do').fill(`Check parcel ${id}`)
  await page.getByRole('button', { name: 'Add follow-up' }).click()
  await expect(page.getByTestId('follow-ups')).toContainText(`Check parcel ${id}`)

  await page.goto(profile)
  await page.getByLabel(/Why block this phone/).fill('Fake orders')
  await page.getByRole('button', { name: 'Block this phone' }).click()
  await expect(page.getByText('Blocked', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Block this phone' })).toHaveCount(0)
})

test('expenses: one-off and monthly with a receipt, month breakdown, net profit (G1)', async ({
  page,
  a11y,
}) => {
  const id = uid()
  await signedIn(page)
  await page.goto('/admin/expenses')
  await a11y()
  const add = async (o: {
    category: string
    amount: string
    note: string
    monthly?: boolean
    receipt?: boolean
  }) => {
    await page.getByRole('combobox', { name: 'Category' }).selectOption({ label: o.category })
    await page.getByLabel('Amount (৳)').fill(o.amount)
    await page.getByLabel('Note (optional)').fill(o.note)
    if (o.monthly) await page.getByLabel('Every month on this date').check()
    if (o.receipt) await page.getByLabel('Receipt photo (optional)').setInputFiles(await photo())
    await page.getByRole('button', { name: 'Add expense' }).click()
    await expect(page.getByTestId('expenses')).toContainText(o.note)
  }
  await add({ category: 'Ads', amount: '500', note: `Boost ${id}`, receipt: true })
  await add({ category: 'Rent', amount: '12000', note: `Shop rent ${id}`, monthly: true })
  const boost = page
    .getByTestId('expenses')
    .getByRole('listitem')
    .filter({ hasText: `Boost ${id}` })
  await expect(boost).toContainText('৳500')
  await expect(boost.getByRole('link', { name: 'Receipt' })).toHaveAttribute(
    'href',
    /^\/api\/media\/[0-9a-f-]{36}\/1024$/,
  )
  await expect(
    page
      .getByTestId('expenses')
      .getByRole('listitem')
      .filter({ hasText: `Shop rent ${id}` }),
  ).toContainText('Monthly')
  await expect(page.getByTestId('by-category')).toContainText('Rent')
  await a11y()

  await page.goto('/admin')
  await expect(page.getByText('Net profit', { exact: true })).toBeVisible()
  await expect(page.getByText('Expenses', { exact: true }).first()).toBeVisible()

  // Clean up: the next run starts from its own numbers.
  await page.goto('/admin/expenses')
  for (const note of [`Boost ${id}`, `Shop rent ${id}`])
    await page
      .getByTestId('expenses')
      .getByRole('listitem')
      .filter({ hasText: note })
      .getByRole('button', { name: 'Remove' })
      .click()
  await expect(
    page.getByTestId('expenses').getByRole('listitem').filter({ hasText: id }),
  ).toHaveCount(0)
})

test('profit calculator: orders needed, net profit and verdict, history and compare (G2)', async ({
  page,
  a11y,
}) => {
  const id = uid()
  await signedIn(page)
  await page.goto('/admin/profit')
  const calc = async (name: string, price: string) => {
    await page.getByLabel('Product', { exact: true }).fill(name)
    await page.getByLabel('Cost per unit (৳)', { exact: true }).fill('300')
    await page.getByLabel('Selling price per unit (৳)', { exact: true }).fill(price)
    await page.getByLabel('Ad cost per order (৳)', { exact: true }).fill('100')
    await page.getByLabel('Packing & other cost per unit (৳)', { exact: true }).fill('20')
    await page.getByLabel('Loss per returned parcel (৳)', { exact: true }).fill('120')
    await page.getByLabel('Units you want delivered', { exact: true }).fill('100')
    await page.getByLabel('Cancelled on the confirm call (%)', { exact: true }).fill('20')
    await page.getByLabel('Returned by the courier (%)', { exact: true }).fill('10')
    await page.getByRole('button', { name: 'Calculate and save' }).click()
    await page.waitForURL(/\/admin\/profit\?id=/)
  }
  await calc(`Kurta ${id}`, '1000')
  const result = page.getByTestId('profit-result')
  await expect(result).toContainText(`Kurta ${id}`)
  await expect(result).toContainText('Excellent')
  await expect(result).toContainText('Orders you need139')
  await expect(result).toContainText('Net profit৳52,780')
  await a11y()
  await calc(`Cheap ${id}`, '320')
  await expect(result).toContainText('Loss zone')

  const history = page.getByTestId('profit-history')
  for (const name of [`Kurta ${id}`, `Cheap ${id}`])
    await history.getByRole('listitem').filter({ hasText: name }).getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Compare ticked (2–3)' }).click()
  const table = page.getByTestId('profit-compare')
  await expect(table.getByRole('columnheader', { name: `Kurta ${id}` })).toBeVisible()
  await expect(table.getByRole('columnheader', { name: `Cheap ${id}` })).toBeVisible()
  await a11y()

  for (const name of [`Kurta ${id}`, `Cheap ${id}`])
    await history
      .getByRole('listitem')
      .filter({ hasText: name })
      .getByRole('button', { name: 'Remove' })
      .click()
  await expect(history.getByRole('listitem').filter({ hasText: id })).toHaveCount(0)
})

test('reports: sales, products, customers, slow stock, stock value, CSV and the daily summary (G3)', async ({
  page,
  a11y,
  playwright,
}) => {
  test.setTimeout(120_000)
  const id = uid()
  const pen = `Pen ${id}`
  const email = `owner-${id}@example.com`
  await signedIn(page)
  await page.goto('/admin/reports')
  await expect(page.getByText(/Sales, product, category and customer reports/)).toBeVisible()
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-reports').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-reports')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-reports').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-reports')).toContainText('On')
  await createProduct(page, { name: pen, price: '50', stock: '20' })
  await cartWith(page, pen)
  await fillCheckout(page, `016${Date.now().toString().slice(-8)}`)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)

  await page.goto('/admin/reports')
  const tabs = page.getByRole('navigation', { name: 'Reports' })
  const report = page.getByTestId('report')
  const day = new Date(Date.now() + 6 * 3_600_000).toISOString().slice(0, 10)
  await expect(report).toContainText(day)
  await a11y()
  await tabs.getByRole('link', { name: 'Products', exact: true }).click()
  await expect(report).toContainText(pen)
  await tabs.getByRole('link', { name: 'Categories', exact: true }).click()
  await expect(report).toBeVisible()
  await tabs.getByRole('link', { name: 'Customers', exact: true }).click()
  await expect(report).toContainText('Rahim Uddin')
  await tabs.getByRole('link', { name: 'Stock value', exact: true }).click()
  await expect(report.getByRole('row').filter({ hasText: pen })).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download CSV' }).click()
  const csv = readFileSync((await (await download).path())!, 'utf8')
  expect(csv.split('\r\n')[0]).toBe('product,stock,cost,value')
  expect(csv).toContain(pen)
  await tabs.getByRole('link', { name: 'Slow-moving stock', exact: true }).click()
  await page.getByLabel('No sale in (days)').fill('7')
  await page.getByRole('button', { name: 'Show' }).click()
  await expect(page).toHaveURL(/days=7/)
  // A range with nothing in it.
  await page.goto('/admin/reports?type=sales&from=2001-01-01&to=2001-01-02')
  await expect(page.getByText('Nothing for this range.')).toBeVisible()
  const anon = await playwright.request.newContext({ baseURL: page.url() })
  expect((await anon.get('/admin/reports/export?type=sales')).status()).toBe(403)
  await anon.dispose()

  // The daily summary, sent by the cron once its time has come.
  await page.goto('/admin/reports')
  await page.getByLabel('Send me a summary every day').check()
  await page.getByLabel('At (Bangladesh time)').fill('00:00')
  await page.getByLabel('To (email or WhatsApp number)').fill(email)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  const cron = () =>
    page.request.get('/api/cron/outbox', {
      headers: { authorization: `Bearer ${e2eEnv.CRON_SECRET}` },
    })
  expect((await cron()).status()).toBe(200)
  const log = () => readFileSync(storeEnv().NOTIFY_LOG_FILE, 'utf8')
  expect(log()).toContain(email)
  expect(log()).toContain(`— ${day}`)
  await page.getByLabel('Send me a summary every day').uncheck()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()

  await page.goto('/admin/features')
  await page.getByTestId('module-reports').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-reports').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-reports')).toContainText('Premium')
})

test('backups: make one now, see it listed, download it; other paths refused (G6)', async ({
  page,
  a11y,
  playwright,
}) => {
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  await signedIn(page)
  await page.goto('/admin/backups')
  await page.getByRole('button', { name: 'Back up now' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Backup made' })).toBeVisible()
  const item = page
    .getByTestId('backups')
    .getByRole('listitem')
    .filter({ hasText: /-manual\.dump\.gz/ })
    .first()
  await expect(item).toContainText('MB')
  await a11y()
  const download = page.waitForEvent('download')
  await item.getByRole('link', { name: 'Download' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^rlc-.*-manual\.dump\.gz$/)
  expect(readFileSync((await file.path())!).length).toBeGreaterThan(0)
  for (const bad of ['?name=../../etc/passwd', '?name=rlc-missing.dump.gz', ''])
    expect((await page.goto(`/admin/backups/download${bad}`))!.status()).toBe(404)
  const anon = await playwright.request.newContext({ baseURL: page.url() })
  expect((await anon.get('/admin/backups/download?name=rlc-x.dump.gz')).status()).toBe(403)
  await anon.dispose()
})

test('auto-assign: ticked staff get new orders, reassign by hand, staff report (F6)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  const id = uid()
  const jar = `Jar ${id}`
  await signedIn(page)
  await page.goto('/admin/staff')
  await expect(page.getByText(/Hand new and incomplete orders to your staff/)).toBeVisible()
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-autoAssign').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-autoAssign')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-autoAssign').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-autoAssign')).toContainText('On')

  await page.goto('/admin/staff')
  await page.getByLabel('Assign new orders').check()
  await page.getByLabel('Assign incomplete orders').check()
  for (const box of await page.getByRole('checkbox', { name: /^Gets orders: / }).all())
    await box.check()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  await a11y()

  await createProduct(page, { name: jar, price: '150', stock: '9' })
  await cartWith(page, jar)
  await fillCheckout(page, `015${Date.now().toString().slice(-8)}`)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  await page.goto(`/admin/orders?q=${no}`)
  await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
  const who = page.getByLabel('Who follows this order up')
  await expect(who).not.toHaveValue('')
  const options = await who.locator('option').count()
  await who.selectOption({ index: options - 1 })
  await page.getByRole('button', { name: 'Reassign' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved' }).first()).toBeVisible()

  await page.goto('/admin/staff')
  await expect(page.getByTestId('staff-report').getByRole('row')).not.toHaveCount(1)
  await page.getByLabel('Assign new orders').uncheck()
  await page.getByLabel('Assign incomplete orders').uncheck()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  // Rules off, module on: a new order waits for someone to take it.
  await cartWith(page, jar)
  await fillCheckout(page, `015${Date.now().toString().slice(-8)}`)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const next = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  await page.goto(`/admin/orders?q=${next}`)
  await page.getByRole('link', { name: new RegExp(`#${next}`) }).click()
  await expect(page.getByLabel('Who follows this order up')).toHaveValue('')
  await page.goto('/admin/features')
  await page.getByTestId('module-autoAssign').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-autoAssign').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-autoAssign')).toContainText('Premium')
})

test('campaigns, re-order reminders and review requests; opt-out link (H6, H7, H8)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(150_000)
  const id = uid()
  const soap = `Soap ${id}`
  const phone = `016${Date.now().toString().slice(-8)}`
  const cron = () =>
    page.request.get('/api/cron/outbox', {
      headers: { authorization: `Bearer ${e2eEnv.CRON_SECRET}` },
    })
  const grant = async (f: string) => {
    await page.goto('/admin/plan')
    await page.getByTestId(`feature-${f}`).getByRole('button', { name: 'Grant' }).click()
    await expect(page.getByTestId(`feature-${f}`)).toContainText('Included')
    await page.goto('/admin/features')
    await page.getByTestId(`module-${f}`).getByRole('button', { name: 'Turn on' }).click()
    await expect(page.getByTestId(`module-${f}`)).toContainText('On')
  }
  const revoke = async (f: string) => {
    await page.goto('/admin/features')
    await page.getByTestId(`module-${f}`).getByRole('button', { name: 'Turn off' }).click()
    await page.goto('/admin/plan')
    await page.getByTestId(`feature-${f}`).getByRole('button', { name: 'Revoke' }).click()
    await expect(page.getByTestId(`feature-${f}`)).toContainText('Premium')
  }
  await signedIn(page)
  await page.goto('/admin/campaigns')
  await expect(page.getByText(/Send an SMS, WhatsApp or email offer/)).toBeVisible()
  await page.goto('/admin/reminders')
  await expect(page.getByText(/Remind buyers to order again/)).toBeVisible()
  await createProduct(page, { name: soap, price: '120', stock: '9' })
  await cartWith(page, soap)
  await fillCheckout(page, phone)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)

  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await grant('campaigns')
  await grant('reviewRequests')

  // H8 alone: only the review card shows.
  await page.goto('/admin/reminders')
  await expect(page.getByRole('heading', { name: 'Re-order reminders' })).toHaveCount(0)
  await page.getByLabel('Ask buyers for a review after delivery').check()
  await page.getByLabel('Days after delivery').fill('4')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await grant('reorderReminders')
  await page.goto('/admin/reminders')
  await expect(page.getByTestId('reorder-stats')).toContainText('Running out now')
  const days = page.getByLabel(`Remind after days: ${soap}`)
  await days.fill('25')
  await days.locator('xpath=..').getByRole('button', { name: 'Save' }).click()
  await expect(days.locator('xpath=..').getByRole('status')).toHaveText('Saved')
  await page.reload()
  await expect(page.getByLabel(`Remind after days: ${soap}`)).toHaveValue('25')
  await expect(page.getByLabel('Days after delivery')).toHaveValue('4')
  await a11y()

  // H6: who it reaches, then schedule now and one for later.
  await page.goto('/admin/campaigns')
  await expect(page.getByText('No campaigns yet.')).toBeVisible()
  await page.getByLabel('Bought this product').selectOption({ label: soap })
  await page.getByLabel('Message').fill('Hi {name}, 10% off at {store} this week: {link}')
  await page.getByRole('button', { name: 'Check who it reaches' }).click()
  await expect(page.getByTestId('reach')).toHaveText(/^Reaches 1 customers · about ৳0\.35$/)
  await page.getByLabel('Campaign name').fill(`Soap week ${id}`)
  await page.getByRole('button', { name: 'Schedule' }).click()
  await page.waitForURL(/\/admin\/campaigns$/)
  await page.goto(`/admin/campaigns?body=Later&product=`)
  await page.getByLabel('Campaign name').fill(`Later ${id}`)
  await page.getByLabel('Send at').fill('2099-01-01T10:00')
  await page.getByRole('button', { name: 'Schedule' }).click()
  await page.waitForURL(/\/admin\/campaigns$/)
  await page.getByRole('button', { name: `Cancel: Later ${id}` }).click()
  const rows = page.getByTestId('campaigns')
  await expect(rows.getByRole('row').filter({ hasText: `Later ${id}` })).toContainText('Cancelled')
  await a11y()

  expect((await cron()).status()).toBe(200)
  expect((await cron()).status()).toBe(200)
  await page.reload()
  const sent = rows.getByRole('row').filter({ hasText: `Soap week ${id}` })
  await expect(sent).toContainText('Sent')
  await expect(sent.getByRole('cell').nth(4)).toHaveText('1')
  const mine = readFileSync(storeEnv().NOTIFY_LOG_FILE, 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l) as { to: string; text: string })
    .filter((m) => m.to === phone && m.text.includes('10% off'))
  expect(mine).toHaveLength(1)
  expect(mine[0]!.text).toMatch(/^Hi .+, 10% off at .+ this week: https:\/\/\S+\n/)
  const stop = new URL(/(https:\S+\/optout\?t=\S+)/.exec(mine[0]!.text)![1]!)

  await page.context().clearCookies()
  await page.goto(`/optout?t=nope`)
  await page.getByRole('button', { name: 'Stop messages' }).click()
  await alert(page, 'This link is not valid')
  await page.goto(`${stop.pathname}${stop.search}`)
  await page.getByRole('button', { name: 'Stop messages' }).click()
  await expect(page.getByRole('status')).toHaveText(/you will not get these messages/)
  await a11y()
  // An unknown reminder link goes home; the review link brings the order number.
  await page.goto('/r/unknown')
  await expect(page).toHaveURL(/\/$/)
  await page.goto('/review?o=1234')
  await expect(page.getByLabel('Order number')).toHaveValue('1234')

  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  for (const f of ['campaigns', 'reviewRequests', 'reorderReminders']) await revoke(f)
})

test('online payment: advance via the gateway, a failed try and pay again, admin chips (C11)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(150_000)
  const id = uid()
  const lamp = `Lamp ${id}`
  await signedIn(page)
  await page.goto('/admin/payments')
  await expect(page.getByText(/Take bKash, Nagad or card payments/)).toBeVisible()
  await createProduct(page, { name: lamp, price: '500', stock: '9' })
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-onlinePayments').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-onlinePayments')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-onlinePayments').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-onlinePayments')).toContainText('On')

  await page.goto('/admin/payments')
  await page.getByRole('combobox', { name: 'Gateway', exact: true }).selectOption('sslcommerz')
  await page.getByLabel('An advance online, the rest in cash on delivery').check()
  await page.getByRole('button', { name: 'Save' }).click()
  // No keys yet for the chosen gateway: still saved, checkout stays cash only.
  await saved(page)
  await expect(page.getByTestId('keys-sslcommerz')).toHaveText('No keys saved yet.')
  await page.getByLabel('Store ID').fill('teststore')
  await page.getByLabel('Store password').fill('teststore@ssl')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await page.reload()
  await expect(page.getByTestId('keys-sslcommerz')).toHaveText(/^Keys saved/)
  await expect(page.getByRole('combobox', { name: 'Gateway', exact: true })).toHaveValue(
    'sslcommerz',
  )
  await expect(page.getByLabel('An advance online, the rest in cash on delivery')).toBeChecked()
  await expect(page.getByLabel('Store ID')).toHaveValue('')
  await a11y()

  // Advance: the delivery charge online, the shopper comes back paid.
  await cartWith(page, lamp)
  await fillCheckout(page, `015${Date.now().toString().slice(-8)}`)
  await expect(page.getByLabel(/Pay the advance now with SSLCommerz/)).toBeChecked()
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+\?paid=1$/)
  await expect(page.getByText('Payment received — thank you!')).toBeVisible()
  const first = (await page.getByTestId('order-no').textContent())!.replace('#', '')

  // Everything now, but the gateway says no: try again from the thank-you page.
  let ref = ''
  await page.route('**/api/payments/sslcommerz/**', (r) => {
    const u = new URL(r.request().url())
    ref = u.pathname.split('/').at(-1)!
    u.searchParams.set('status', 'cancel')
    return r.continue({ url: u.toString() })
  })
  await cartWith(page, lamp)
  await fillCheckout(page, `015${Date.now().toString().slice(-8)}`)
  await page.getByLabel(/Pay everything now/).check()
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+\?paid=0$/)
  await alert(page, 'The payment did not go through')
  await page.unroute('**/api/payments/sslcommerz/**')
  const second = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  // Another browser (no order cookie) only gets the plain thank-you page.
  const jar = await page.context().cookies()
  await page.context().clearCookies()
  await page.getByRole('button', { name: /^Pay ৳.+ now$/ }).click()
  await page.waitForURL(new RegExp(`/order/${second}$`))
  await expect(page.getByTestId('placed-order')).toHaveCount(0)
  await page.context().addCookies(jar)
  await page.reload()
  await page.getByRole('button', { name: /^Pay ৳.+ now$/ }).click()
  await expect(page.getByText('Payment received — thank you!')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Pay ৳.+ now$/ })).toHaveCount(0)

  // The webhook for a failed try, an unknown payment, and a button pressed without the cookie.
  const ipn = await page.request.post(`/api/payments/sslcommerz/${ref}?ipn=1`, {
    form: { val_id: 'x' },
  })
  expect(await ipn.json()).toEqual({ ok: false })
  const unknown = await page.request.get('/api/payments/sslcommerz/nope?ipn=1')
  expect(await unknown.json()).toEqual({ ok: false })
  await page.goto('/api/payments/bkash/nope')
  await expect(page).toHaveURL(/\/$/)

  await page.goto(`/admin/orders?q=${first}`)
  await expect(
    page
      .getByRole('listitem')
      .filter({ hasText: `#${first}` })
      .getByText('Due'),
  ).toBeVisible()
  await page.goto(`/admin/orders?q=${second}`)
  const row = page.getByRole('listitem').filter({ hasText: `#${second}` })
  await expect(row.getByText('Paid', { exact: true })).toBeVisible()
  await page.goto(`/admin/orders?q=${first}`)
  await page.getByRole('link', { name: new RegExp(`#${first}`) }).click()
  await page.waitForURL(/\/admin\/orders\/[0-9a-f-]{36}$/)
  await expect(page.getByTestId('order-payment')).toContainText('Due')
  await expect(page.getByTestId('order-paid')).toHaveText(/^Paid online ৳60 · Reference LOG-\w+$/)

  await page.goto('/admin/payments')
  await page.getByRole('combobox', { name: 'Gateway', exact: true }).selectOption('none')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await page.goto('/admin/features')
  await page.getByTestId('module-onlinePayments').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-onlinePayments').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-onlinePayments')).toContainText('Premium')
})

test('gift cards and reward points at checkout; points earned on delivery (C8, C9)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(180_000)
  const id = uid()
  const mug = `Mug ${id}`
  const phone = `017${Date.now().toString().slice(-8)}`
  const toggle = async (f: string, grant: boolean) => {
    await page.goto('/admin/plan')
    const plan = page.getByTestId(`feature-${f}`)
    const features = async () => {
      await page.goto('/admin/features')
      await page
        .getByTestId(`module-${f}`)
        .getByRole('button', { name: grant ? 'Turn on' : 'Turn off' })
        .click()
    }
    if (!grant) await features()
    if (!grant) await page.goto('/admin/plan')
    await plan.getByRole('button', { name: grant ? 'Grant' : 'Revoke' }).click()
    await expect(plan).toContainText(grant ? 'Included' : 'Premium')
    if (grant) await features()
  }
  const checkout = async () => {
    await cartWith(page, mug)
    await fillCheckout(page, phone)
  }
  const credits = page.getByTestId('credits')
  await signedIn(page)
  await page.goto('/admin/gift-cards')
  await expect(page.getByText(/Sell or give gift cards/)).toBeVisible()
  await createProduct(page, { name: mug, price: '300', stock: '20' })
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)

  // Points module on but not set up yet: checkout has nothing to offer.
  await toggle('rewardPoints', true)
  await checkout()
  await expect(page.getByRole('group', { name: 'Gift card or points' })).toHaveCount(0)
  await page.goto('/admin/gift-cards')
  await expect(page.getByRole('heading', { name: 'Gift cards', exact: true })).toHaveCount(0)
  await page.getByLabel('Give reward points').check()
  await page.getByLabel('Points per ৳100').fill('10')
  await page.getByLabel('One point is worth (৳)').fill('1')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)

  // First order (the mug already in the cart): no points yet; delivered, it earns 30.
  await page.goto('/checkout')
  await fillCheckout(page, phone)
  await expect(page.getByLabel('Gift card code')).toHaveCount(0)
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(credits).toHaveText('You have 0 points (worth ৳0).')
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const first = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  await page.goto(`/admin/orders?q=${first}`)
  await page.getByRole('link', { name: new RegExp(`#${first}`) }).click()
  await page.waitForURL(/\/admin\/orders\/[0-9a-f-]{36}$/)
  for (const step of ['Confirm order', 'Start processing', 'Mark shipped', 'Mark delivered']) {
    await page.getByRole('button', { name: step }).click()
    await expect(page.getByRole('button', { name: step })).toHaveCount(0)
  }

  // Gift cards on: issue one, then a bad code, then the card and the points together.
  await toggle('giftCards', true)
  await page.goto('/admin/gift-cards')
  await expect(page.getByText('No gift cards yet.')).toBeVisible()
  await page.getByLabel('Amount (৳)').fill('100')
  await page.getByLabel('Note').fill(`For ${id}`)
  await page.getByRole('button', { name: 'Issue card' }).click()
  const card = page
    .getByTestId('gift-cards')
    .getByRole('row')
    .filter({ hasText: `For ${id}` })
  await expect(card).toContainText('৳100')
  const code = (await card.getByRole('cell').first().textContent())!
  await a11y()

  await checkout()
  await page.getByLabel('Gift card code').fill('NOPE-NOPE-NOPE')
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(credits).toHaveText(
    'That gift card code is not valid. You have 30 points (worth ৳30).',
  )
  await page.getByRole('button', { name: 'Place order' }).click()
  await alert(page, 'That gift card code is not valid.')
  await page.getByLabel('Gift card code').fill(code.toLowerCase())
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(credits).toHaveText('Card balance: ৳100. You have 30 points (worth ৳30).')
  await page.getByLabel('Use my reward points').check()
  await a11y()
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const second = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  await page.goto(`/admin/orders?q=${second}`)
  await expect(
    page
      .getByRole('listitem')
      .filter({ hasText: `#${second}` })
      .getByText('Due'),
  ).toBeVisible()
  await page.getByRole('link', { name: new RegExp(`#${second}`) }).click()
  await page.waitForURL(/\/admin\/orders\/[0-9a-f-]{36}$/)
  await expect(page.getByTestId('order-paid')).toHaveText(
    `Paid online ৳130 · Reference GIFT-${code.slice(-4)}`,
  )
  await page.goto('/admin/gift-cards')
  await expect(card).toContainText('৳0')

  // Points off: only the gift card box; nothing to say without a code.
  await toggle('rewardPoints', false)
  await checkout()
  await expect(page.getByLabel('Use my reward points')).toHaveCount(0)
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(credits).toHaveText('')
  await toggle('giftCards', false)
})

test('back in stock: a shopper asks, the owner restocks, one SMS goes out (A14)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  const id = uid()
  const soap = `Soap ${id}`
  const phone = `018${Date.now().toString().slice(-8)}`
  await signedIn(page)
  await createProduct(page, { name: soap, price: '90', stock: '0' })
  await page.goto(`/p/${slug(soap)}`)
  await expect(page.getByText('Sold out', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tell me' })).toHaveCount(0)
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-backInStock').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-backInStock')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-backInStock').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-backInStock')).toContainText('On')

  await page.goto(`/p/${slug(soap)}`)
  await page.getByLabel('Your mobile number').fill('12345')
  await page.getByRole('button', { name: 'Tell me' }).click()
  await alert(page, 'Please enter a valid Bangladeshi mobile number.')
  await page.getByLabel('Your mobile number').fill(phone)
  await page.getByRole('button', { name: 'Tell me' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'we will send you an SMS' }),
  ).toBeVisible()
  await a11y()

  await page.goto('/admin/stock')
  const row = page.getByTestId('stock-alerts').getByRole('listitem').filter({ hasText: soap })
  await expect(row).toContainText('1 waiting · 0 told')
  await editProduct(page, soap)
  await page.getByLabel('Stock quantity').fill('4')
  await page.getByRole('button', { name: 'Save' }).first().click()
  await page.waitForURL(/\/admin\/products$/)
  const run = await page.request.get('/api/cron/outbox', {
    headers: { authorization: `Bearer ${e2eEnv.CRON_SECRET}` },
  })
  expect(run.status()).toBe(200)
  await page.request.get('/api/cron/outbox', {
    headers: { authorization: `Bearer ${e2eEnv.CRON_SECRET}` },
  })
  const sms = readFileSync(storeEnv().NOTIFY_LOG_FILE, 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l) as { to: string; text: string })
    .filter((m) => m.to === phone)
  expect(sms.map((m) => m.text)).toEqual([
    expect.stringMatching(new RegExp(`^${soap} is back at .+/p/${slug(soap)}$`)),
  ])
  await page.goto('/admin/stock')
  await expect(row).toContainText('0 waiting · 1 told')
  await a11y()

  await page.goto('/admin/features')
  await page.getByTestId('module-backInStock').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-backInStock').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-backInStock')).toContainText('Premium')
})

test('pre-order: sold out takes orders with the module on, tagged and below zero on confirm (A13)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  const id = uid()
  const lamp = `Lamp ${id}`
  await signedIn(page)
  await createProduct(page, { name: lamp, price: '700', stock: '0' })
  await editProduct(page, lamp)
  await page.getByLabel('When out of stock').selectOption('on')
  await page.getByLabel('Pre-order note (e.g. Ships in 2 weeks)').fill('Ships in 2 weeks')
  await page.getByRole('button', { name: 'Save' }).first().click()
  await page.waitForURL(/\/admin\/products$/)
  // Module off: still sold out.
  await page.goto(`/p/${slug(lamp)}`)
  await expect(page.getByTestId('availability')).toHaveText('Sold out')

  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-preOrder').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-preOrder')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-preOrder').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-preOrder')).toContainText('On')

  await page.goto(`/p/${slug(lamp)}`)
  await expect(page.getByTestId('availability')).toHaveText('Pre-order Ships in 2 weeks')
  await a11y()
  await cartWith(page, lamp)
  await fillCheckout(page, `016${Date.now().toString().slice(-8)}`)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  await page.goto(`/admin/orders?q=${no}`)
  const row = page.getByRole('listitem').filter({ hasText: `#${no}` })
  await expect(row.getByTestId('order-source')).toHaveText('Website · Pre-order')
  await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
  await page.getByRole('button', { name: 'Confirm order' }).click()
  await expect(page.getByRole('button', { name: 'Confirm order' })).toHaveCount(0)
  await editProduct(page, lamp)
  await expect(page.getByLabel('Stock quantity')).toHaveValue('-1')

  await page.goto('/admin/features')
  await page.getByTestId('module-preOrder').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-preOrder').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-preOrder')).toContainText('Premium')
})

test('admin dark mode: switch, stays across pages, readable, back to light (F8)', async ({
  page,
  a11y,
}) => {
  await signedIn(page)
  // Phones switch on the More page (no side menu there).
  const start = page.viewportSize()!.width < 1024 ? '/admin/more' : '/admin/orders'
  await page.goto(start)
  const shell = page.locator('[data-admin-theme]')
  await expect(shell).toHaveAttribute('data-admin-theme', 'light')
  await page
    .getByRole('navigation', { name: 'Light or dark' })
    .getByRole('link', { name: 'Dark' })
    .click()
  await page.waitForURL(new RegExp(`${start}$`))
  await expect(shell).toHaveAttribute('data-admin-theme', 'dark')
  await a11y()
  await page.goto('/admin')
  await expect(shell).toHaveAttribute('data-admin-theme', 'dark')
  await a11y()
  await page.goto(`/admin/mode?theme=nope&back=${start}`)
  await expect(shell).toHaveAttribute('data-admin-theme', 'dark')
  await page
    .getByRole('navigation', { name: 'Light or dark' })
    .getByRole('link', { name: 'Light' })
    .click()
  await expect(shell).toHaveAttribute('data-admin-theme', 'light')
})

test('purchases: supplier, order, receive into stock at the average cost, pay what is owed (G4)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  const id = uid()
  const rice = `Rice ${id}`
  const supplier = `Traders ${id}`
  await signedIn(page)
  await page.goto('/admin/purchases')
  await expect(page.getByText(/Order stock from suppliers/)).toBeVisible()
  await createProduct(page, { name: rice, price: '120', stock: '10' })
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-purchases').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-purchases')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-purchases').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-purchases')).toContainText('On')

  await page.goto('/admin/purchases')
  await page.getByLabel('Supplier name').fill(supplier)
  await page.getByLabel('Phone', { exact: true }).fill('01700000000')
  await page.getByRole('button', { name: 'Add supplier' }).click()
  const row = page.getByTestId('suppliers').getByRole('listitem').filter({ hasText: supplier })
  await expect(row).toContainText('Owed: ৳0')

  await page.locator('select[name="supplierId"]').selectOption({ label: supplier })
  await page.getByLabel('Product 1').selectOption({ label: rice })
  await page.getByLabel('Quantity 1').fill('10')
  await page.getByLabel('Cost each (৳) 1').fill('80')
  await page.getByRole('button', { name: 'Create order' }).click()
  const po = page
    .getByTestId('purchase-orders')
    .getByRole('listitem')
    .filter({ hasText: `${rice} × 10` })
  await expect(po).toContainText('Ordered')
  await a11y()
  const no = (await po.textContent())!.match(/PO #(\d+)/)![1]!
  await po.getByRole('button', { name: `Receive: PO #${no}` }).click()
  await expect(po).toContainText('Received')
  await expect(row).toContainText('Owed: ৳800')
  await row.getByLabel(`Paid (৳): ${supplier}`).fill('300')
  await row.getByRole('button', { name: 'Record payment' }).click()
  await expect(row).toContainText('Owed: ৳500')

  // A second order, cancelled: nothing changes.
  await page.locator('select[name="supplierId"]').selectOption({ label: supplier })
  await page.getByLabel('Product 1').selectOption({ label: rice })
  await page.getByLabel('Quantity 1').fill('3')
  await page.getByLabel('Cost each (৳) 1').fill('1')
  await page.getByRole('button', { name: 'Create order' }).click()
  const next = page
    .getByTestId('purchase-orders')
    .getByRole('listitem')
    .filter({ hasText: `${rice} × 3` })
  await next.getByRole('button', { name: /^Cancel: PO #/ }).click()
  await expect(next).toContainText('Cancelled')

  await editProduct(page, rice)
  await expect(page.getByLabel('Stock quantity')).toHaveValue('20')
  await page.goto('/admin/stock')
  await expect(page.getByText('Purchase received').first()).toBeVisible()

  await page.goto('/admin/features')
  await page.getByTestId('module-purchases').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-purchases').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-purchases')).toContainText('Premium')
})

test('POS: open a shift, scan and tap, cash with change, a receipt, count and close (G5)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(150_000)
  const id = uid()
  const pen = `Pen ${id}`
  const sku = `PEN-${Date.now()}`
  await signedIn(page)
  await page.goto('/admin/pos')
  await expect(page.getByText(/Sell at your shop counter/)).toBeVisible()
  await createProduct(page, { name: pen, price: '50', stock: '10', sku })
  const cap = `Cap ${id}`
  await createProduct(page, { name: cap, price: '80', stock: '5' })
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-pos').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-pos')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-pos').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-pos')).toContainText('On')

  await page.goto('/admin/pos')
  await page.getByLabel('Cash in the drawer (৳)').fill('500')
  await page.getByRole('button', { name: 'Open shift' }).click()
  const find = page.getByLabel('Scan a barcode / SKU or type a name')
  await find.fill('NO-SUCH-CODE')
  await find.press('Enter')
  await expect(page.getByText('No product with that code.')).toBeVisible()
  await find.fill(sku)
  await find.press('Enter')
  await expect(find).toHaveValue('')
  await find.fill(pen)
  await page
    .getByTestId('pos-items')
    .getByRole('button', { name: new RegExp(pen) })
    .click()
  await page.getByRole('button', { name: `One more: ${pen}` }).click()
  await page.getByRole('button', { name: `One less: ${pen}` }).click()
  // A second product, then taken off again; keys other than Enter do nothing.
  await find.press('Shift')
  await find.fill(cap)
  await page
    .getByTestId('pos-items')
    .getByRole('button', { name: new RegExp(cap) })
    .click()
  await find.fill(pen)
  await page
    .getByTestId('pos-items')
    .getByRole('button', { name: new RegExp(pen) })
    .click()
  await page.getByRole('button', { name: `One less: ${cap}` }).click()
  await page.getByRole('button', { name: `One less: ${pen}` }).click()
  await expect(page.getByTestId('pos-cart')).toHaveText(`${pen}−2+৳100`)
  await page.getByLabel('Discount (৳)').fill('10')
  await expect(page.getByTestId('pos-total')).toHaveText('Total৳90')
  await page.getByLabel('Money received (৳)').fill('50')
  await expect(page.getByTestId('pos-change')).toHaveText('ChangeNot enough')
  await page.getByLabel('Money received (৳)').fill('100')
  await expect(page.getByTestId('pos-change')).toHaveText('Change৳10')
  await a11y()
  await page.getByRole('button', { name: 'Complete sale' }).click()
  await page.waitForURL(/\/admin\/pos\?sold=[0-9a-f-]{36}$/)
  await expect(page.getByTestId('receipt')).toContainText(`${pen} × 2`)
  await expect(page.getByTestId('receipt')).toContainText('Cash')
  await expect(page.getByRole('button', { name: 'Print receipt' })).toBeVisible()

  // A bKash sale, a sale that refuses (bad phone), then the drawer.
  await page
    .getByTestId('pos-items')
    .getByRole('button', { name: new RegExp(pen) })
    .click()
  await page.getByLabel('Paid by').selectOption('bkash')
  await page.getByLabel('Customer phone (optional)').fill('123')
  await page.getByRole('button', { name: 'Complete sale' }).click()
  await alert(page, 'That phone number is not valid.')
  await page.getByLabel('Customer phone (optional)').fill('01711000009')
  await page.getByRole('button', { name: 'Complete sale' }).click()
  await page.waitForURL(/\?sold=/)
  await expect(page.getByTestId('shift-summary')).toHaveText(
    'This shift: 2 sales, ৳140. Cash expected in the drawer: ৳590.',
  )
  await page.goto('/admin/pos?sold=not-an-id')
  await expect(page.getByTestId('receipt')).toHaveCount(0)
  await page.getByLabel('Cash counted (৳)').fill('580')
  await page.getByRole('button', { name: 'Close shift' }).click()
  await expect(page.getByTestId('shift-closed')).toHaveText(
    'Shift closed. Counted minus expected: −৳10.',
  )
  await page.goto(`/admin/orders?source=pos`)
  await expect(page.getByTestId('order-source').first()).toHaveText('Shop counter')
  await editProduct(page, pen)
  await expect(page.getByLabel('Stock quantity')).toHaveValue('7')

  await page.goto('/admin/features')
  await page.getByTestId('module-pos').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-pos').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-pos')).toContainText('Premium')
})

test('video guides: Root Logic Lab adds a YouTube guide, the owner sees it on Help (J7)', async ({
  page,
  a11y,
}) => {
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/help')
  const url = page.getByLabel('YouTube guide link (empty removes it): Getting started')
  await url.fill('https://example.com/video')
  await url.locator('xpath=ancestor::form').getByRole('button', { name: 'Save' }).click()
  await alert(page, 'Paste a YouTube link.')
  await url.fill('https://youtu.be/dQw4w9WgXcQ')
  await url.locator('xpath=ancestor::form').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('button', { name: 'Watch the guide: Getting started' })).toBeVisible()
  await page.context().clearCookies()
  await signedIn(page)
  await page.goto('/admin/help')
  await expect(page.getByRole('button', { name: 'Watch the guide: Getting started' })).toBeVisible()
  await expect(page.getByLabel(/^YouTube guide link/)).toHaveCount(0)
  await a11y()
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/help')
  await url.fill('')
  await url.locator('xpath=ancestor::form').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('button', { name: 'Watch the guide: Getting started' })).toHaveCount(
    0,
  )
})

test('shop app: manifest, service worker, offline page and Android links with the module on (J6)', async ({
  page,
  a11y,
}) => {
  const fp = Array.from({ length: 32 }, () => 'AB').join(':')
  const get = (path: string) => page.request.get(path)
  await signedIn(page)
  await page.goto('/admin/app')
  await expect(page.getByText(/install your shop on their phone/)).toBeVisible()
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  expect((await get('/manifest.webmanifest')).status()).toBe(404)
  expect((await get('/sw.js')).status()).toBe(404)
  expect((await get('/.well-known/assetlinks.json')).status()).toBe(404)
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-pwa').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-pwa')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-pwa').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-pwa')).toContainText('On')

  await page.goto('/admin/app')
  await page.getByLabel('Name under the icon (up to 12 letters)').fill('My Shop')
  await page.getByLabel('Android package name').fill('not a package')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByLabel('Android package name').fill('com.myshop.app')
  await page.getByLabel('SHA-256 signing fingerprints (one per line)').fill(fp)
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await a11y()

  const manifest = await (await get('/manifest.webmanifest')).json()
  expect(manifest).toMatchObject({ short_name: 'My Shop', display: 'standalone', start_url: '/' })
  const sw = await get('/sw.js')
  expect(sw.headers()['content-type']).toContain('javascript')
  expect(await sw.text()).toContain("const OFFLINE = '/offline'")
  expect(await (await get('/.well-known/assetlinks.json')).json()).toMatchObject([
    { target: { package_name: 'com.myshop.app', sha256_cert_fingerprints: [fp] } },
  ])
  await page.goto('/')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    'href',
    '/manifest.webmanifest',
  )
  await expect
    .poll(() =>
      page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
    )
    .toBe(1)
  await page.goto('/offline')
  await expect(page.getByRole('heading', { name: "You're offline" })).toBeVisible()
  await a11y()

  await page.goto('/admin/app')
  await page.getByLabel('Android package name').fill('')
  await page.getByLabel('SHA-256 signing fingerprints (one per line)').fill('')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  expect((await get('/.well-known/assetlinks.json')).status()).toBe(404)
  await page.evaluate(async () => {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister()
  })
  await page.goto('/admin/features')
  await page.getByTestId('module-pwa').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-pwa').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-pwa')).toContainText('Premium')
})

test('pixel event report: server Purchase events counted per day (H4)', async ({ page, a11y }) => {
  test.setTimeout(120_000)
  const lamp = `Glow ${uid()}`
  const field = (label: string) => page.getByLabel(label, { exact: true })
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/tracking/report')
  await expect(page.getByText(/See every Purchase your shop sent/)).toBeVisible()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-pixelReport').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-pixelReport')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-pixelReport').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-pixelReport')).toContainText('On')
  await page.goto('/admin/tracking/report')
  await expect(page.getByTestId('pixel-days')).toBeVisible()

  await page.goto('/admin/tracking')
  await field('Meta Pixel IDs (comma-separated)').fill('55556666, 9999999999')
  await field('Conversions API access token').fill('meta-secret')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await createProduct(page, { name: lamp, price: '300', stock: '5' })
  await cartWith(page, lamp)
  await fillCheckout(page, `017${Date.now().toString().slice(-8)}`)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  await page.goto(`/admin/orders?q=${no}`)
  await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
  await page.getByRole('button', { name: 'Confirm order' }).click()
  await expect(page.getByRole('button', { name: 'Confirm order' })).toHaveCount(0)

  await page.goto('/admin/tracking/report')
  const row = page.getByTestId('pixel-days').getByRole('row').filter({ hasText: 'Meta' })
  await expect(row).toContainText('Purchase')
  await expect(row.getByRole('cell').nth(3)).not.toHaveText('0')
  // The all-nines pixel stands in for a refusal in development.
  await expect(page.getByTestId('pixel-errors')).toContainText('meta events answered 400')
  await a11y()

  await page.goto('/admin/tracking')
  await field('Meta Pixel IDs (comma-separated)').fill('')
  await page.getByLabel('Remove the saved token').first().check()
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await page.goto('/admin/features')
  await page.getByTestId('module-pixelReport').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-pixelReport').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-pixelReport')).toContainText('Premium')
})

test('blog: write, link products, publish, read on the shop, sitemap, unpublish (B14)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  const id = uid()
  const kettle = `Kettle ${id}`
  const title = `Tea care ${id}`
  await signedIn(page)
  await page.goto('/admin/blog')
  await expect(page.getByText(/Write posts about your products/)).toBeVisible()
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  expect((await page.goto('/blog'))!.status()).toBe(404)
  await createProduct(page, { name: kettle, price: '900', stock: '4' })
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-blog').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-blog')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-blog').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-blog')).toContainText('On')

  await page.goto('/admin/blog')
  await page.getByLabel('Title', { exact: true }).fill(title)
  await page.getByLabel('Category', { exact: true }).fill(`Care ${id}`)
  await page.getByLabel('Short summary (lists and Google)').fill('Keep it fresh.')
  await page
    .locator('textarea[name="body"]')
    .fill('## Store it dry\n\n- Airtight jar\n- **No sunlight**\n\nThat is all.')
  await page.getByLabel(kettle).check()
  await page.getByRole('button', { name: 'Save' }).click()
  await page.waitForURL(/\/admin\/blog$/)
  const row = page.getByTestId('blog-posts').getByRole('listitem').filter({ hasText: title })
  await expect(row).toContainText('Draft')
  await a11y()
  expect((await page.goto(`/blog/${slug(title)}`))!.status()).toBe(404)
  await page.goto('/admin/blog')
  await row.getByRole('link', { name: title }).click()
  await page.waitForURL(/\/admin\/blog\?edit=/)
  await expect(page.getByRole('heading', { name: 'Edit post' })).toBeVisible()
  await page.getByLabel('Published (shows on the shop)').check()
  await page.getByRole('button', { name: 'Save' }).click()
  await page.waitForURL(/\/admin\/blog$/)
  await expect(row).toContainText('Live')

  await page.goto('/blog')
  await page.getByRole('link', { name: `Care ${id}`, exact: true }).click()
  await expect(page.getByTestId('posts').getByRole('listitem')).toHaveCount(1)
  await page.getByRole('link', { name: title }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Store it dry' })).toBeVisible()
  await expect(page.locator('strong', { hasText: 'No sunlight' })).toBeVisible()
  await expect(page.getByRole('link', { name: new RegExp(kettle) }).first()).toBeVisible()
  expect(await page.locator('script[type="application/ld+json"]').allTextContents()).toContainEqual(
    expect.stringContaining('"@type":"BlogPosting"'),
  )
  await a11y()
  expect(await (await page.request.get('/sitemap.xml')).text()).toContain(`/blog/${slug(title)}`)
  await page.goto(`/blog?category=${encodeURIComponent(`Care ${id}`)}`)
  await page.getByRole('link', { name: `Care ${id}`, exact: true }).click()
  await page.waitForURL(/\/blog$/)

  await page.goto('/admin/blog')
  await row.getByRole('button', { name: `Delete: ${title}` }).click()
  await expect(row).toHaveCount(0)
  await page.goto('/admin/features')
  await page.getByTestId('module-blog').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-blog').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-blog')).toContainText('Premium')
})

test('affiliates: link, order through it, commission on delivery, pay out (H9)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(150_000)
  const id = uid()
  const cup = `Cup ${id}`
  const who = `Nadia ${id}`
  await signedIn(page)
  await page.goto('/admin/affiliates')
  await expect(page.getByText(/Give people their own link/)).toBeVisible()
  await createProduct(page, { name: cup, price: '200', stock: '9' })
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-affiliates').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-affiliates')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-affiliates').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-affiliates')).toContainText('On')

  await page.goto('/admin/affiliates')
  await page.getByLabel('Name', { exact: true }).fill(who)
  await page.getByLabel('Commission (%)').fill('10')
  await page.getByRole('button', { name: 'Add affiliate' }).click()
  const row = page.getByTestId('affiliates').getByRole('listitem').filter({ hasText: who })
  await expect(row).toContainText('10% of goods')
  const link = (await row.locator('code').textContent())!
  await a11y()

  await page.goto(new URL(link).pathname + new URL(link).search)
  await expect
    .poll(async () => (await page.context().cookies()).some((c) => c.name === 'rlc-ref'))
    .toBe(true)
  await cartWith(page, cup)
  await fillCheckout(page, `019${Date.now().toString().slice(-8)}`)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)
  const no = (await page.getByTestId('order-no').textContent())!.replace('#', '')
  await page.goto('/admin/affiliates')
  await expect(row).toContainText('1 orders · waiting ৳20 · to pay ৳0 · paid ৳0')
  await page.goto(`/admin/orders?q=${no}`)
  await page.getByRole('link', { name: new RegExp(`#${no}`) }).click()
  for (const step of ['Confirm order', 'Start processing', 'Mark shipped', 'Mark delivered']) {
    await page.getByRole('button', { name: step }).click()
    await expect(page.getByRole('button', { name: step })).toHaveCount(0)
  }
  await page.goto('/admin/affiliates')
  await expect(row).toContainText('to pay ৳20')
  await row.getByRole('button', { name: `Mark paid out: ${who}` }).click()
  await expect(row).toContainText('paid ৳20')
  await expect(row.getByRole('button')).toHaveCount(0)

  await page.goto('/admin/features')
  await page.getByTestId('module-affiliates').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-affiliates').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-affiliates')).toContainText('Premium')
})

test('auto-calling: a new order gets a call, the provider answers, the order moves (F10)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(120_000)
  const lamp = `Bulb ${uid()}`
  const phone = `016${Date.now().toString().slice(-8)}`
  const callbackOf = () => {
    const calls = readFileSync(storeEnv().NOTIFY_LOG_FILE, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as { channel: string; to: string; callbackUrl?: string })
      .filter((m) => m.channel === 'call' && m.to === phone)
    return new URL(calls.at(-1)!.callbackUrl!).pathname
  }
  await signedIn(page)
  await page.goto('/admin/auto-call')
  await expect(page.getByText(/New orders get an automatic phone call/)).toBeVisible()
  await createProduct(page, { name: lamp, price: '150', stock: '9' })
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-autoCall').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-autoCall')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-autoCall').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-autoCall')).toContainText('On')

  await page.goto('/admin/auto-call')
  await expect(page.getByText('No calls yet.')).toBeVisible()
  await page.getByLabel('Call every new order').check()
  await page
    .getByLabel('Provider call link (from your IVR provider)')
    .fill('https://ivr.example/call')
  await page.getByLabel('Provider API token').fill('ivr-secret')
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await expect(page.getByLabel('Provider API token')).toHaveAttribute(
    'placeholder',
    'A token is saved. Leave empty to keep it.',
  )
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await a11y()

  const order = async () => {
    await cartWith(page, lamp)
    await fillCheckout(page, phone)
    await page.getByRole('button', { name: 'Place order' }).click()
    await page.waitForURL(/\/order\/\d+$/)
    return (await page.getByTestId('order-no').textContent())!.replace('#', '')
  }
  const first = await order()
  await expect.poll(() => callbackOf()).toMatch(/^\/api\/calls\//)
  const hook = callbackOf()
  expect(await (await page.request.post(hook, { data: { digit: '1' } })).json()).toEqual({
    status: 'confirmed',
  })
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  expect((await page.request.post(hook, { data: { digit: '1' } })).status()).toBe(404)
  expect(
    (
      await page.request.post('/api/calls/nope', {
        data: Buffer.from('{not json'),
        headers: { 'content-type': 'application/json' },
      })
    ).status(),
  ).toBe(404)
  // No content type at all: still just "not found".
  expect((await page.request.fetch('/api/calls/nope', { method: 'POST' })).status()).toBe(404)
  await order()
  await expect.poll(() => callbackOf()).not.toBe(hook)
  const second = callbackOf()
  expect(await (await page.request.post(second, { form: { digit: '2' } })).json()).toEqual({
    status: 'cancelled',
  })
  await order()
  await expect.poll(() => callbackOf()).not.toBe(second)
  expect(await (await page.request.post(callbackOf(), { form: {} })).json()).toEqual({
    status: 'no_answer',
  })

  await page.goto('/admin/auto-call')
  const calls = page.getByTestId('calls')
  await expect(calls).toContainText(`#${first}`)
  await expect(calls).toContainText('Confirmed')
  await expect(calls).toContainText('Cancelled')
  await expect(calls).toContainText('No answer')
  await page.goto(`/admin/orders?q=${first}`)
  // Match the number itself: a later order's row can mention this one (e.g. a repeat of it).
  const firstRow = page
    .getByRole('listitem')
    .filter({ has: page.getByText(`#${first}`, { exact: true }) })
  await expect(firstRow).toContainText('Confirmed')

  await page.goto('/admin/auto-call')
  await page.getByLabel('Call every new order').uncheck()
  await page.getByRole('button', { name: 'Save' }).click()
  await saved(page)
  await page.goto('/admin/features')
  await page.getByTestId('module-autoCall').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-autoCall').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-autoCall')).toContainText('Premium')
})

/** The browser's speech engine, replaced: start() "hears" window.__said, then ends. */
const fakeSpeech = (page: Page) =>
  page.addInitScript(() => {
    class Fake {
      lang = ''
      interimResults = true
      onresult: ((e: unknown) => void) | null = null
      onend: (() => void) | null = null
      onerror: ((e: { error: string }) => void) | null = null
      // '(hold)' keeps listening until stop(); '!code' ends with that browser error.
      start() {
        setTimeout(() => {
          const said = (window as unknown as { __said: string }).__said
          if (said === '(hold)') return
          if (said.startsWith('!')) this.onerror?.({ error: said.slice(1) })
          else this.onresult?.({ results: [[{ transcript: said }]] })
          this.onend?.()
        }, 50)
      }
      stop() {
        this.onend?.()
      }
    }
    // 'none': no engine; 'webkit': only the prefixed one; 'both': the standard one too.
    const mode = localStorage.getItem('speech') ?? 'webkit'
    const set = (k: string, on: boolean) =>
      Object.defineProperty(window, k, { value: on ? Fake : undefined, configurable: true })
    set('webkitSpeechRecognition', mode !== 'none')
    set('SpeechRecognition', mode === 'both')
  })
const speech = (page: Page, mode: 'none' | 'webkit' | 'both') =>
  page.evaluate((m) => localStorage.setItem('speech', m), mode)
const say = (page: Page, words: string) =>
  page.evaluate((w) => Object.assign(window, { __said: w }), words)

test('voice: say your details at checkout (I4) and ask the assistant by voice (F11)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(150_000)
  const tea = `Voice tea ${uid()}`
  const phone = `015${Date.now().toString().slice(-8)}`
  await fakeSpeech(page)
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await createProduct(page, { name: tea, price: '250', stock: '9' })
  await cartWith(page, tea)
  await expect(page.getByRole('button', { name: 'Say your name' })).toHaveCount(0)
  for (const f of ['aiVoice', 'aiAdmin']) {
    await page.goto('/admin/plan')
    await page.getByTestId(`feature-${f}`).getByRole('button', { name: 'Grant' }).click()
    await expect(page.getByTestId(`feature-${f}`)).toContainText('Included')
    await page.goto('/admin/features')
    await page.getByTestId(`module-${f}`).getByRole('button', { name: 'Turn on' }).click()
    await expect(page.getByTestId(`module-${f}`)).toContainText('On')
  }

  // Without a speech engine neither button shows.
  await speech(page, 'none')
  await page.goto('/admin/ai/assistant')
  await expect(page.locator('#assistant-q')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Speak your question' })).toHaveCount(0)
  await page.goto('/checkout')
  await expect(page.getByLabel('Full name')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Say your name' })).toHaveCount(0)
  await speech(page, 'webkit')
  await page.goto('/checkout')
  // The mic stays pressed (blue) while it listens; a second tap stops it.
  const nameMic = page.getByRole('button', { name: 'Say your name' })
  await say(page, '(hold)')
  await nameMic.click()
  await expect(page.getByLabel('Full name')).toBeFocused()
  const listening = page.getByRole('button', { name: 'Listening…' })
  await expect(listening).toHaveAttribute('aria-pressed', 'true')
  await listening.click()
  await expect(nameMic).toHaveAttribute('aria-pressed', 'false')
  // What doesn't fit the field is still typed in, with a warning; errors say what to do.
  await say(page, 'my name is 017')
  await nameMic.click()
  await expect(page.getByLabel('Full name')).toHaveValue('017')
  await expect(page.getByText(/sounds like a number, not a name/)).toBeVisible()
  const phoneMic = page.getByRole('button', { name: 'Say your phone number' })
  await say(page, 'hello there')
  await phoneMic.click()
  await expect(page.getByText(/couldn’t hear a phone number/)).toBeVisible()
  await say(page, 'one two three')
  await phoneMic.click()
  await expect(page.getByLabel('Phone number', { exact: true })).toHaveValue('123')
  await expect(page.getByText(/doesn’t look like a mobile number/)).toBeVisible()
  await say(page, '!not-allowed')
  await nameMic.click()
  await expect(page.getByText(/microphone is blocked/)).toBeVisible()
  await say(page, '!network')
  await nameMic.click()
  await expect(page.getByText(/isn’t working in this browser/)).toBeVisible()
  // Each field has its own mic: what was said goes into that field only.
  await say(page, 'my name is Rahim Voice.')
  await page.getByRole('button', { name: 'Say your name' }).click()
  await expect(page.getByLabel('Full name')).toHaveValue('Rahim Voice')
  await say(page, phone.split('').join(' '))
  await page.getByRole('button', { name: 'Say your phone number' }).click()
  await expect(page.getByLabel('Phone number', { exact: true })).toHaveValue(phone)
  await expect(page.getByText(/doesn’t look like a mobile number|isn’t working/)).toHaveCount(0)
  // The address goes through the AI, which also picks out the area and district.
  await say(page, 'please refuse')
  await page.getByRole('button', { name: 'Say your address' }).click()
  await expect(page.getByTestId('voice-note')).not.toHaveText(/Filling in|^$/)
  await say(page, 'House 9, Road 4; area Banani; district Dhaka')
  await page.getByRole('button', { name: 'Say your address' }).click()
  await expect(page.getByTestId('voice-note')).toHaveText(/Filled in from what you said/)
  await expect(page.getByLabel('Full name')).toHaveValue('Rahim Voice')
  await expect(page.getByLabel('Area / Thana')).toHaveValue('Banani')
  await expect(page.getByTestId('zone-detected')).toBeVisible()
  await a11y()
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.waitForURL(/\/order\/\d+$/)

  // F11: the assistant's question by voice (the standard engine this time).
  await speech(page, 'both')
  await page.goto('/admin/ai/assistant')
  await say(page, 'How were sales today?')
  await page.getByRole('button', { name: 'Speak your question' }).click()
  await expect(page.locator('#assistant-q')).toHaveValue('How were sales today?')

  for (const f of ['aiVoice', 'aiAdmin']) {
    await page.goto('/admin/features')
    await page.getByTestId(`module-${f}`).getByRole('button', { name: 'Turn off' }).click()
    await page.goto('/admin/plan')
    await page.getByTestId(`feature-${f}`).getByRole('button', { name: 'Revoke' }).click()
    await expect(page.getByTestId(`feature-${f}`)).toContainText('Premium')
  }
})

test('office: clock in, breaks, report, requests, approvals, pay and payroll (F9)', async ({
  page,
  a11y,
}) => {
  test.setTimeout(150_000)
  const step = (name: string) => page.getByRole('button', { name, exact: true })
  await signedIn(page)
  await page.goto('/admin/me')
  await expect(page.getByText(/Clock in and out, breaks/)).toBeVisible()
  await page.goto('/admin/office')
  await expect(page.getByText(/Clock in and out, breaks/)).toBeVisible()
  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/plan')
  await page.getByTestId('feature-office').getByRole('button', { name: 'Grant' }).click()
  await expect(page.getByTestId('feature-office')).toContainText('Included')
  await page.goto('/admin/features')
  await page.getByTestId('module-office').getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByTestId('module-office')).toContainText('On')
  await page.context().clearCookies()
  await signedIn(page)

  await page.goto('/admin/me')
  await expect(page.getByTestId('my-day')).toHaveText('You have not clocked in today.')
  await step('Clock in').click()
  await expect(step('Start break')).toBeVisible()
  await step('Start break').click()
  await expect(step('End break')).toBeVisible()
  await step('End break').click()
  await expect(step('Start break')).toBeVisible()
  await step('Clock out').click()
  await expect(step('Clock out')).toHaveCount(0)
  await expect(page.getByTestId('my-day')).toHaveText(
    /^In \d\d:\d\d · out \d\d:\d\d · breaks 0 min$/,
  )
  await expect(page.getByTestId('month').getByRole('row')).toHaveCount(2)
  await page.getByLabel("Today's report").fill('Packed 20 parcels')
  await page.getByRole('button', { name: 'Send report' }).click()
  await expect(
    page
      .locator('form')
      .filter({ has: page.getByLabel("Today's report") })
      .getByRole('status'),
  ).toHaveText('Saved')
  await page.getByLabel('What').selectOption('leave')
  await page.getByLabel('To', { exact: true }).fill('2099-01-03')
  await page.getByLabel('From', { exact: true }).fill('2099-01-01')
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.getByTestId('my-requests').getByRole('listitem')).toHaveCount(1)
  await page.getByLabel('What').selectOption('advance')
  await page.getByLabel('From', { exact: true }).fill('2099-02-01')
  await page.getByLabel('To', { exact: true }).fill('2099-02-01')
  await page.getByLabel('Amount (৳)').fill('1000')
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.getByTestId('my-requests').getByRole('listitem')).toHaveCount(2)
  await expect(page.getByTestId('my-requests')).toContainText('2099-01-01 → 2099-01-03')
  await expect(page.getByTestId('my-requests')).toContainText('৳1,000')
  await a11y()

  // A second person, who never clocks in today.
  const helper = `Helper ${uid()}`
  await page.goto('/admin/users')
  await page.getByLabel('Full name').fill(helper)
  await page.getByLabel('Email').fill(`${helper.replace(' ', '-').toLowerCase()}@e2e.test`)
  await page.getByLabel('Temporary password').fill('staff-pass-123')
  await page.getByRole('button', { name: 'Invite a team member' }).click()
  await saved(page)

  await page.goto('/admin/office')
  const forms = page.locator('form').filter({ has: page.locator('input[name="userId"]') })
  const me = forms.filter({ hasText: 'Rahim' }).first()
  await me.getByLabel(/^Monthly salary \(৳\)/).fill('26000')
  await me.getByLabel(/^Orders to confirm a day/).fill('5')
  await me.getByRole('button', { name: 'Save' }).click()
  await expect(me.getByRole('status')).toHaveText('Saved')
  const other = forms.filter({ hasText: helper })
  await other.getByRole('button', { name: 'Save' }).click()
  await expect(other.getByRole('status')).toHaveText('Saved')
  await page.reload()
  const today = page.getByTestId('team-today')
  await expect(today.getByRole('row').filter({ hasText: 'Rahim' })).toContainText(
    'Packed 20 parcels',
  )
  await expect(today).toContainText('Not in')
  await page.getByRole('button', { name: /^Approve: Rahim 2099-01-01/ }).click()
  await expect(page.getByRole('button', { name: /^Approve: Rahim 2099-01-01/ })).toHaveCount(0)
  await page.getByRole('button', { name: /^Reject: Rahim 2099-02-01/ }).click()
  await expect(page.getByText('Nothing waiting.')).toBeVisible()
  await expect(
    page.getByTestId('payroll').getByRole('row').filter({ hasText: 'Rahim' }),
  ).toContainText('1/')
  await a11y()
  await page.goto('/admin/office?month=2099-01')
  await expect(page.locator('input[name="month"]')).toHaveValue('2099-01')
  await page.goto('/admin/office?month=nope')
  await today.getByRole('link', { name: 'Rahim' }).click()
  await expect(page.getByTestId('payslip')).toContainText('days present')
  await page.goto(`${page.url()}?month=2099-01`)
  await expect(page.getByTestId('payslip')).toContainText(/[1-3] on leave/)
  test.info().annotations.push({ type: 'allow-status', description: '404' })
  expect((await page.goto('/admin/office/nobody'))!.status()).toBe(404)
  await page.goto('/admin/me')
  await expect(page.getByTestId('my-requests')).toContainText('Approved')
  await expect(page.getByTestId('my-requests')).toContainText('Not approved')

  await page.context().clearCookies()
  await signedIn(page, e2eEnv.BOOTSTRAP_SUPER_EMAIL, e2eEnv.BOOTSTRAP_SUPER_PASSWORD)
  await page.goto('/admin/features')
  await page.getByTestId('module-office').getByRole('button', { name: 'Turn off' }).click()
  await page.goto('/admin/plan')
  await page.getByTestId('feature-office').getByRole('button', { name: 'Revoke' }).click()
  await expect(page.getByTestId('feature-office')).toContainText('Premium')
})
