// Fills a fresh shop with a realistic demo (pnpm db:seed). Runs only when SEED_DEMO names a demo
// and the shop has no products yet, so it is safe in every build. Everything goes through the
// shop's own services; only the dates are moved back afterwards so the last 30 days look lived-in.
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { eq } from 'drizzle-orm'
import { dailyStats, orderEvents, orders, reviews, stores } from '@/infrastructure/db/schema'
import { dhakaDate } from '@/modules/insights'
import { shopRulesOf, activeModules } from '@/server/shop-rules'
import { runtime } from '@/server/runtime'
import { mergeDesign } from '@/modules/site-settings'
import type { OrderStatus } from '@/modules/orders'
import { loadTheme } from '@/themes'
import { entitlementIds, featureCatalog } from '@/modules/plans'
import {
  attarSizes,
  categories,
  items,
  posters,
  spraySizes,
  type Item,
} from './demo/attar-aloy/catalog'

const tk = (n: number) => n * 100
const img = (key: string) => new Uint8Array(readFileSync(`scripts/demo/attar-aloy/img/${key}.webp`))

// A fixed seed keeps every build's demo the same.
let state = 20261206
const rand = () => (state = (state * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!

const people: [string, string, string, string][] = [
  ['Nusrat Jahan', '01711234567', 'Dhanmondi', 'Dhaka'],
  ['Tanvir Ahmed', '01819876543', 'Uttara Sector 7', 'Dhaka'],
  ['Farhana Akter', '01912345678', 'Mirpur 10', 'Dhaka'],
  ['Rakib Hasan', '01556789012', 'Agrabad', 'Chattogram'],
  ['Sadia Islam', '01633445566', 'Bashundhara R/A', 'Dhaka'],
  ['Mahmudul Karim', '01755667788', 'Zindabazar', 'Sylhet'],
  ['Ayesha Siddika', '01877889900', 'Mohammadpur', 'Dhaka'],
  ['Imran Hossain', '01399887766', 'Shaheb Bazar', 'Rajshahi'],
  ['Tahmina Rahman', '01922113344', 'Gulshan 2', 'Dhaka'],
  ['Shakil Mia', '01744556677', 'Kandirpar', 'Cumilla'],
  ['Jannatul Ferdous', '01866778899', 'Banani', 'Dhaka'],
  ['Arif Chowdhury', '01588990011', 'Nasirabad', 'Chattogram'],
  ['Mim Akter', '01611223344', 'Khilgaon', 'Dhaka'],
  ['Sabbir Rahman', '01733221100', 'Sonadanga', 'Khulna'],
  ['Rumana Haque', '01955664433', 'Wari', 'Dhaka'],
  ['Kamrul Islam', '01822334455', 'Chashara', 'Narayanganj'],
  ['Fatema Tuz Zohra', '01344556677', 'Badda', 'Dhaka'],
  ['Nayeem Uddin', '01766554433', 'Board Bazar', 'Gazipur'],
  ['Sharmin Sultana', '01988776655', 'Lalmatia', 'Dhaka'],
  ['Ehsanul Haque', '01677889911', 'Mymensingh Sadar', 'Mymensingh'],
  ['Lamia Rahman', '01799001122', 'Bashabo', 'Dhaka'],
  ['Tasnim Ara', '01833445566', 'Rampura', 'Dhaka'],
  ['Mehedi Hasan', '01522334411', 'Jhawtala', 'Cumilla'],
  ['Rafia Begum', '01944332211', 'Shantinagar', 'Dhaka'],
  ['Zahid Hasan', '01711998877', 'Ambarkhana', 'Sylhet'],
  ['Sumaiya Khan', '01866554422', 'Mohakhali DOHS', 'Dhaka'],
]
const roads = ['Road 4', 'Road 11', 'Road 27', 'Lane 3', 'Block C', 'Sector 4', 'House 18/A']

const reviewTexts: [number, string][] = [
  [5, 'Lasts the whole day, my office colleagues keep asking what I am wearing.'],
  [5, 'Exactly like the shop in Chawkbazar but delivered home. Bottle is beautiful.'],
  [5, 'Bought for my father for Eid, he loved it. Packaging was premium.'],
  [4, 'Very nice scent. Delivery took 3 days outside Dhaka but they called before.'],
  [5, 'Original quality, not watery at all. Will order the 12 ml next time.'],
  [4, 'Soft and pleasant. I wish the 3 ml came with a roller.'],
  [5, 'Gift box was so pretty, my wife was very happy. Thank you Attar Aloy!'],
  [5, 'Third time ordering. Cash on delivery and the rider was polite.'],
  [4, 'Good projection for a body spray, smells fresh after gym.'],
  [5, 'Best attar I have bought online in Bangladesh.'],
]

type Plan = { day: number; to: OrderStatus[] }
// Oldest first: delivered, a few cancelled or returned; then shipped, packed, new.
const plan = (): Plan[] => {
  const out: Plan[] = []
  const done: OrderStatus[] = ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']
  for (let day = 30; day >= 0; day--) {
    const n = day === 0 ? 4 : 1 + Math.floor(rand() * 2.2)
    for (let i = 0; i < n; i++) {
      const r = rand()
      if (day > 6)
        out.push({
          day,
          to:
            r < 0.08
              ? ['CANCELLED']
              : r < 0.13
                ? ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'RETURNING', 'RETURN_RECEIVED']
                : done,
        })
      else if (day > 2) out.push({ day, to: r < 0.5 ? done : done.slice(0, 3) })
      else if (day > 0) out.push({ day, to: r < 0.5 ? ['CONFIRMED', 'PROCESSING'] : ['CONFIRMED'] })
      else out.push({ day, to: [] })
    }
  }
  return out
}

type Container = Awaited<ReturnType<typeof runtime>>['container']
const video = (key: string) =>
  new Uint8Array(readFileSync(`scripts/demo/attar-aloy/video/${key}.mp4`))

const addPosters = async (c: Container, sid: string) => {
  for (const [i, poster] of posters.entries()) {
    const media = await c.media.upload(sid, 'banner', img(poster.key))
    await c.promotions.create(sid, {
      kind: 'poster',
      background: poster.bg[0],
      imageId: media.id,
      headline: i === 0 ? 'The Eid Attar Edit' : 'New: Blossom Mist',
      sub:
        i === 0
          ? 'Oud, musk and rose, hand-blended and boxed for gifting.'
          : 'Light, gas-free body sprays from ৳420.',
      cta: 'Shop now',
      href: i === 0 ? `/c/attar` : `/c/body-spray`,
    })
  }
}

const reelPlan = [
  { key: 'wrist-spray', caption: 'Two sprays, all-day freshness', product: 'velvet-oud' },
  {
    key: 'satin-bottle',
    caption: 'Black Musk Kasturi: made to be noticed',
    product: 'black-musk-kasturi',
  },
  { key: 'amber-glow', caption: 'Mukhallat Amber in winter light', product: 'mukhallat-amber' },
  { key: 'fresh-mist', caption: 'Aqua Fresh for Dhaka summers', product: 'aqua-fresh' },
] as const

const posts = [
  {
    title: 'How to wear attar so it lasts all day',
    excerpt: 'Pulse points, the right amount and why you should never rub your wrists together.',
    body: 'Attar is concentrated perfume oil, so a little goes a long way.\n\nDab once on each wrist, once behind each ear and once at the base of the throat. These pulse points are warm, and warmth slowly lifts the scent through the day.\n\nDo not rub your wrists together: it crushes the top notes. Let the oil settle for a minute instead.\n\nFor clothes, touch the applicator lightly to the collar or cuff. Natural fabrics like cotton hold attar for days.',
    category: 'Guides',
    products: ['oud-al-layl', 'white-musk'],
  },
  {
    title: 'Attar or body spray: which one is for you?',
    excerpt: 'Oil or spray, close to the skin or a fresh cloud: a simple guide to choosing.',
    body: 'Attar sits close to the skin and lasts eight hours or more. It is alcohol-free, which many people prefer for prayer.\n\nA body spray is lighter and fresher, perfect after a shower or the gym, and easy to top up during the day.\n\nMany of our customers wear both: a body spray in the morning and a dab of attar in the evening.',
    category: 'Guides',
    products: ['aqua-fresh', 'jannatul-firdaus'],
  },
  {
    title: 'Five Eid gifts under ৳2,500',
    excerpt: 'From a single 6 ml attar to our velvet gift box, ideas for everyone on your list.',
    body: 'Eid Gift Box (Trio of Attars): three of our best loved attars in a keepsake box.\n\nHis & Hers Couple Set: a body spray for each, packed together.\n\nOud Al Layl 6 ml: our signature night oud, for the one who loves deep scents.\n\nBeli Phool 6 ml: the scent of a beli garland after rain.\n\nBlossom Mist 200 ml: light and pretty for every day.',
    category: 'Gifting',
    products: ['eid-gift-trio', 'couple-set', 'oud-al-layl', 'beli-phool'],
  },
]

// Single-size attars, so the shop shows a pre-order and a "tell me when it is back" product.
const extras = [
  {
    key: 'royal-oud-reserve',
    name: 'Royal Oud Reserve Attar 12 ml',
    description:
      'Our rarest oud, aged for three years in small batches. Deep, resinous and very long-lasting.\n\nThe next batch is being bottled now: order today and we deliver as soon as it is ready.',
    price: 3200,
    preOrder: true,
    preOrderNote: 'ships from 20 December',
  },
  {
    key: 'musk-tahara',
    name: 'Musk Tahara Attar 6 ml',
    description:
      'The clean, soft white musk many wear after wudu and before prayer.\n\nSold out for now: leave your number and we will text you when it is back.',
    price: 480,
    preOrder: false,
    preOrderNote: '',
  },
] as const

const addExtras = async (c: Container, sid: string) => {
  const names = new Set((await c.catalog.listProducts(sid)).map((p) => p.name))
  const attar = (await c.catalog.listCategories(sid)).find((x) => x.name === 'Attar')!
  for (const x of extras.filter((e) => !names.has(e.name))) {
    const p = await c.catalog.createProduct(sid, {
      name: x.name,
      description: x.description,
      price: tk(x.price),
      costPrice: Math.round(tk(x.price) * 0.45),
      stock: 0,
      preOrder: x.preOrder,
      preOrderNote: x.preOrderNote,
      status: 'active',
      categoryId: attar.id,
      badge: x.preOrder ? { text: 'Pre-order', tone: 'accent' } : null,
      sku: `AA-${x.key.toUpperCase()}`,
    })
    const media = await c.media.upload(sid, 'product', img(x.key))
    await c.media.attach(sid, p.id, media.id)
  }
}

// The premium demo: every paid module granted and switched on, with something to show for each.
const premium = async (c: Container, sid: string, fresh: boolean) => {
  for (const id of entitlementIds) await c.plans.grant(sid, id)
  for (const f of featureCatalog) await c.features.setEnabled(sid, f.id, true)
  await addExtras(c, sid)
  if ((await c.reels.list(sid)).length) return console.log('[seed] premium demo already set up')

  const products = await c.catalog.listProducts(sid, { status: 'active' })
  const byKey = new Map(
    items.map((item) => [item.key, products.find((p) => p.name === item.name)!.id]),
  )
  const id = (key: string) => byKey.get(key)!

  // A shop seeded before the photos: swap its pictures and posters for the new ones.
  if (!fresh) {
    for (const item of items) {
      for (const { media } of await c.media.forProducts(sid, [id(item.key)]))
        await c.media.detach(sid, id(item.key), media.id)
      const media = await c.media.upload(sid, 'product', img(item.key))
      await c.media.attach(sid, id(item.key), media.id)
    }
    for (const b of await c.promotions.list(sid)) await c.promotions.remove(sid, b.id)
    await addPosters(c, sid)
  }

  const s = await c.settings.get(sid, {
    storeName: 'Attar Aloy',
    design: (await loadTheme('attar-aloy')).defaults,
  })
  const now = Date.now()
  const version = await c.settings.saveBusiness(
    sid,
    {
      ...s.business,
      points: { on: true, earnPer100: 2, pointValue: 100, expiryDays: 365 },
      combos: [
        {
          id: randomUUID(),
          name: 'Eid Gift Duo',
          slug: 'eid-gift-duo',
          items: [
            { productId: id('eid-gift-trio'), qty: 1 },
            { productId: id('couple-set'), qty: 1 },
          ],
          price: tk(3150),
        },
      ],
      flashSale: {
        name: 'Winter Oud Week',
        startsAt: new Date(now - 86_400_000),
        endsAt: new Date(now + 45 * 86_400_000),
        cap: 3,
        items: [
          { productId: id('oud-al-layl'), percent: 15 },
          { productId: id('white-musk'), percent: 20 },
          { productId: id('jannatul-firdaus'), percent: 15 },
          { productId: id('blossom-mist'), percent: 10 },
        ],
      },
      popups: [
        {
          id: randomUUID(),
          kind: 'offer',
          title: '10% off your first order',
          text: 'Use code ALOY10 on orders over ৳1,000. Cash on delivery all over Bangladesh.',
          cta: 'Shop attar',
          href: '/c/attar',
          pages: 'home',
          trigger: 'delay',
          delay: 8,
          everyDays: 3,
        },
      ],
    },
    s.version,
  )
  const ref = (sectionId: string) => ({ sectionId, enabled: true, settings: {} })
  await c.settings.saveLayout(
    sid,
    {
      preset: 'general',
      home: [
        ref('promo-banners'),
        ref('hero'),
        ref('flash-sale'),
        ref('category-nav'),
        ref('product-grid'),
        ref('reels'),
        ref('combos'),
        ref('budget-bands'),
        ref('trust-strip'),
        ref('newsletter'),
      ],
    },
    version,
  )

  // Each part checks what is there, so a build that stopped half-way can finish the rest.
  if (!(await c.blog.all(sid)).length)
    for (const p of posts)
      await c.blog.save(sid, {
        title: p.title,
        excerpt: p.excerpt,
        body: p.body,
        category: p.category,
        productIds: p.products.map(id),
        published: true,
      })
  if (!(await c.landing.list(sid)).length)
    await c.landing.create(
      sid,
      {
        title: 'Oud Al Layl: the night oud',
        slug: 'oud-al-layl',
        productId: id('oud-al-layl'),
        design: 'night',
      },
      'en',
    )
  if (!(await c.loyalty.cards(sid)).length)
    for (const [amount, note] of [
      [tk(1000), 'Eid gift card'],
      [tk(2500), 'Corporate gift'],
    ] as const)
      await c.loyalty.issue(sid, { amount, note })
  // Reels last: they mark the premium demo as done.
  for (const r of reelPlan) {
    const v = await c.media.uploadVideo(sid, video(r.key))
    const cover = await c.media.upload(sid, 'product', img(`reel-${r.key}`))
    await c.reels.add(sid, {
      videoId: v.id,
      coverId: cover.id,
      caption: r.caption,
      productIds: [id(r.product)],
    })
  }
  console.log('[seed] premium demo: all modules on, 4 reels, combo, flash sale, blog, landing page')
}

const main = async () => {
  const demo = process.env.SEED_DEMO
  if (demo !== 'attar-aloy') return console.log('[seed] SEED_DEMO not set; skipped')
  const { config, container: c, db } = await runtime()
  const store = await c.stores.findBySlug(config.defaultStoreSlug)
  if (!store) throw new Error('[seed] no store yet: set BOOTSTRAP_OWNER_EMAIL/PASSWORD')
  const counts = await c.catalog.demoCounts(store.id)
  const sid = store.id
  if (counts.mine + counts.demo > 0) {
    console.log('[seed] shop has products; catalogue kept')
    return premium(c, sid, false)
  }

  // Look: the Attar Aloy theme, a poster slider and an announcement bar.
  const defaults = {
    storeName: config.store.name,
    design: (await loadTheme(config.store.theme)).defaults,
  }
  let s = await c.settings.get(sid, defaults)
  const theme = await loadTheme('attar-aloy')
  await c.settings.saveDesign(
    sid,
    mergeDesign(s.design, theme.defaults, {
      themeId: 'attar-aloy',
      brand: { name: 'Attar Aloy', showName: true },
      heroSlider: { enabled: true, interval: 5, effect: 'fade' },
      announcement: {
        messages: [
          'Free delivery on orders over ৳2,000',
          'Eid gift boxes are here, with a handwritten card',
          'Cash on delivery all over Bangladesh',
        ],
        mode: 'rotate',
        link: '',
        closable: true,
      },
    }),
    s.version,
  )
  s = await c.settings.get(sid, defaults)
  await c.settings.saveBusiness(
    sid,
    {
      ...s.business,
      contact: {
        phone: '01700-112233',
        whatsapp: '8801700112233',
        messenger: 'attaraloy',
        address: 'Shop 214, Level 2, Bashundhara City, Panthapath, Dhaka 1215',
        mapUrl: '',
      },
      deliveryZones: [
        { id: 'inside-dhaka', label: 'Inside Dhaka', charge: tk(70) },
        { id: 'outside-dhaka', label: 'Outside Dhaka', charge: tk(130) },
      ],
      freeShipping: { ...s.business.freeShipping, minSubtotal: tk(2000) },
      orderPaths: {
        buttons: [
          { id: 'cart', on: true },
          { id: 'now', on: true },
          { id: 'whatsapp', on: true },
          { id: 'call', on: false },
        ],
        stickyBar: true,
      },
      budgetBands: [
        { label: 'Under ৳500', max: tk(500) },
        { label: 'Under ৳1,000', max: tk(1000) },
        { label: 'Under ৳2,000', max: tk(2000) },
      ],
      seo: {
        titleTemplate: '%s | Attar Aloy',
        metaDescription:
          'Attar Aloy: alcohol-free attar and body sprays, delivered across Bangladesh with cash on delivery.',
      },
    },
    s.version,
  )
  await db.update(stores).set({ name: 'Attar Aloy' }).where(eq(stores.id, sid))

  // Catalog.
  const cats = {
    attar: await c.catalog.createCategory(sid, categories.attar),
    spray: await c.catalog.createCategory(sid, categories.spray),
    box: await c.catalog.createCategory(sid, categories.box),
  }
  const made = new Map<
    string,
    { id: string; item: Item; variants: { id: string; price: number }[] }
  >()
  for (const item of items) {
    const base = item.kind === 'box' ? item.price : item.prices[0]
    const was = item.kind === 'box' ? item.was : item.was?.[0]
    const p = await c.catalog.createProduct(sid, {
      name: item.name,
      description: item.description,
      price: tk(base),
      compareAtPrice: was ? tk(was) : null,
      costPrice: Math.round(tk(base) * 0.45),
      stock: item.kind === 'box' ? item.stock : 0,
      lowStockThreshold: 5,
      status: 'active',
      categoryId: cats[item.kind].id,
      badge: item.badge ? { text: item.badge[0], tone: item.badge[1] } : null,
      sku: `AA-${item.key.toUpperCase()}`.slice(0, 64),
    })
    const media = await c.media.upload(sid, 'product', img(item.key))
    await c.media.attach(sid, p.id, media.id)
    let variants: { id: string; price: number }[] = []
    if (item.kind !== 'box') {
      const sizes = item.kind === 'attar' ? attarSizes : spraySizes
      await c.catalog.setOptions(sid, p.id, [{ name: 'Size', values: [...sizes] }])
      const rows = await c.catalog.listVariants(sid, [p.id])
      const patches = rows.map((v) => {
        const i = sizes.indexOf(v.options.Size as never)
        const price = tk(item.prices[i]!)
        const was = item.was?.[i]
        return {
          id: v.id,
          price,
          compareAtPrice: was ? tk(was) : null,
          costPrice: Math.round(price * 0.45),
          stock: item.stock[i]!,
          sku: `AA-${item.key.toUpperCase()}-${sizes[i]!.replace(' ', '')}`.slice(0, 64),
        }
      })
      await c.catalog.updateVariants(sid, p.id, patches)
      variants = patches.map((v) => ({ id: v.id, price: v.price }))
    }
    made.set(item.key, { id: p.id, item, variants })
  }

  await addPosters(c, sid)

  await c.pages.addTemplates(sid, 'en')
  await c.coupons.create(sid, {
    code: 'ALOY10',
    kind: 'percent',
    value: 10,
    minSubtotal: tk(1000),
    perPhoneLimit: 1,
  })

  // Orders over the last 30 days, moved through their statuses like the team would.
  const { business } = await c.settings.get(sid, defaults)
  const rules = shopRulesOf(business, activeModules(await c.features.list(sid)))
  const instock = [...made.values()].filter((m) => m.item.key !== 'rose-taifi')
  const delivered: {
    orderNo: number
    phone: string
    name: string
    productIds: string[]
    day: number
  }[] = []
  const now = Date.now()
  const day = 86_400_000
  // The dashboard reads per-day counters; the live ones all landed today, so they are rebuilt.
  type Day = {
    visitors: number
    pageViews: number
    ordersPlaced: number
    ordersConfirmed: number
    ordersDelivered: number
    ordersCancelled: number
    ordersReturned: number
    revenue: number
    cost: number
  }
  const stats = new Map<string, Day>()
  const bump = (at: Date, k: Exclude<keyof Day, 'visitors' | 'pageViews'>, n = 1) => {
    const key = dhakaDate(at)
    const d = stats.get(key) ?? {
      visitors: 0,
      pageViews: 0,
      ordersPlaced: 0,
      ordersConfirmed: 0,
      ordersDelivered: 0,
      ordersCancelled: 0,
      ordersReturned: 0,
      revenue: 0,
      cost: 0,
    }
    d[k] += n
    stats.set(key, d)
  }
  const counter: Partial<
    Record<string, 'ordersConfirmed' | 'ordersDelivered' | 'ordersCancelled' | 'ordersReturned'>
  > = {
    CONFIRMED: 'ordersConfirmed',
    DELIVERED: 'ordersDelivered',
    CANCELLED: 'ordersCancelled',
    RETURNED: 'ordersReturned',
  }
  for (const o of plan()) {
    const [name, phone, area, district] = pick(people)
    const lines = Array.from({ length: rand() < 0.65 ? 1 : 2 }, () => pick(instock))
    const items = [...new Map(lines.map((m) => [m.id, m])).values()].map((m) => ({
      productId: m.id,
      variantId: m.variants.length ? pick(m.variants).id : null,
      quantity: rand() < 0.85 ? 1 : 2,
    }))
    const order = await c.orders
      .placeOrder(
        sid,
        {
          name,
          phone,
          district,
          area,
          address: `${pick(roads)}, ${area}`,
          zoneId: district === 'Dhaka' ? 'inside-dhaka' : 'outside-dhaka',
          couponCode: rand() < 0.12 ? 'ALOY10' : null,
          note: null,
          items,
        },
        rules,
        { source: rand() < 0.8 ? 'web' : 'manual' },
      )
      .catch(() =>
        // ALOY10 is once per phone; a repeat customer orders without it.
        c.orders.placeOrder(
          sid,
          {
            name,
            phone,
            district,
            area,
            address: `${pick(roads)}, ${area}`,
            zoneId: district === 'Dhaka' ? 'inside-dhaka' : 'outside-dhaka',
            note: null,
            items,
          },
          rules,
          { source: 'web' },
        ),
      )
    for (const to of o.to) await c.orders.changeStatus(sid, order.id, to, null)
    // Placed at a shop-hours time that day, each later step some hours after.
    const at = new Date(now - o.day * day)
    at.setHours(
      o.day === 0 ? 9 + Math.floor(rand() * 3) : 10 + Math.floor(rand() * 11),
      Math.floor(rand() * 60),
    )
    const events = await db
      .select()
      .from(orderEvents)
      .where(eq(orderEvents.orderId, order.id))
      .orderBy(orderEvents.createdAt)
    await db.update(orders).set({ createdAt: at, updatedAt: at }).where(eq(orders.id, order.id))
    bump(at, 'ordersPlaced')
    let t = at.getTime()
    for (const [n, e] of events.entries()) {
      t += n === 0 ? 0 : (o.day > 2 ? 10 : 2) * 3_600_000 * (0.4 + rand())
      const when = new Date(Math.min(t, now - 60_000))
      await db.update(orderEvents).set({ createdAt: when }).where(eq(orderEvents.id, e.id))
      await db.update(orders).set({ updatedAt: when }).where(eq(orders.id, order.id))
      const k = counter[e.toStatus]
      if (k) bump(when, k)
      if (e.toStatus === 'DELIVERED') {
        const full = (await c.orders.getOrder(sid, order.id))!
        bump(when, 'revenue', full.subtotal)
        bump(
          when,
          'cost',
          full.items.reduce((sum, i) => sum + i.unitCost * i.quantity, 0),
        )
      }
    }
    if (o.to.at(-1) === 'DELIVERED')
      delivered.push({
        orderNo: order.orderNo,
        phone,
        name,
        productIds: items.map((i) => i.productId),
        day: o.day,
      })
  }

  // Reviews from about two thirds of the delivered orders, approved by the shop.
  const reviewed: string[] = []
  for (const d of delivered.filter(() => rand() < 0.7)) {
    const [rating, body] = pick(reviewTexts)
    const r = await c.reviews.submit(sid, {
      orderNo: d.orderNo,
      phone: d.phone,
      productId: d.productIds[0]!,
      rating,
      body,
      name: d.name.split(' ')[0]!,
    })
    await c.reviews.moderate(sid, r.id, 'approved')
    await db
      .update(reviews)
      .set({ createdAt: new Date(now - (d.day - 1) * day) })
      .where(eq(reviews.id, r.id))
    reviewed.push(r.id)
  }
  // Visitors: a few hundred a day, busier on Fridays and towards today.
  for (let n = 30; n >= 0; n--) {
    const at = new Date(now - n * day)
    const key = dhakaDate(at)
    const d = stats.get(key) ?? {
      visitors: 0,
      pageViews: 0,
      ordersPlaced: 0,
      ordersConfirmed: 0,
      ordersDelivered: 0,
      ordersCancelled: 0,
      ordersReturned: 0,
      revenue: 0,
      cost: 0,
    }
    d.visitors = Math.round((140 + (30 - n) * 4 + rand() * 90) * (at.getDay() === 5 ? 1.4 : 1))
    d.pageViews = Math.round(d.visitors * (2.6 + rand() * 1.2))
    stats.set(key, d)
  }
  await db.delete(dailyStats).where(eq(dailyStats.storeId, sid))
  await db.insert(dailyStats).values([...stats].map(([date, d]) => ({ storeId: sid, date, ...d })))
  console.log(
    `[seed] attar-aloy: ${made.size} products, ${[...stats.values()].reduce((n, d) => n + d.ordersPlaced, 0)} orders, ${reviewed.length} reviews`,
  )
  await premium(c, sid, true)
}

main().then(
  () => process.exit(0),
  (e: unknown) => {
    console.error(e)
    process.exit(1)
  },
)
