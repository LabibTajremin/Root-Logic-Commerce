import { sql } from 'drizzle-orm'
import type { OrderSource } from '@/modules/orders'
import type { CourierProvider, ParcelState, SessionKind } from '@/modules/courier'
import {
  type AnyPgColumn,
  bigint,
  boolean,
  date,
  index,
  integer,
  real,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import type { ProductContent, ProductOptions, VariantOptions } from '@/modules/catalog'
import type { LandingBlock, LandingDesign } from '@/modules/landing'
import type { AiActionKind, AiActionPayload, AiFeature } from '@/modules/ai'
import type { ExpenseCategory } from '@/modules/expenses'
import type { ProfitInput } from '@/modules/profit'
import type { CampaignStatus, Segment } from '@/modules/marketing'
import type { PaymentProvider } from '@/modules/payments'
import type { PointsKind } from '@/modules/loyalty'
import type { PurchaseStatus } from '@/modules/purchases'
import type { CommissionStatus } from '@/modules/affiliates'
import type { CallStatus } from '@/modules/auto-call'

const id = () => uuid().primaryKey().defaultRandom()
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow()
const updatedAt = () => timestamp({ withTimezone: true }).notNull().defaultNow()
const storeId = () =>
  uuid()
    .notNull()
    .references(() => stores.id, { onDelete: 'cascade' })

export const roleEnum = pgEnum('role', ['SUPER_ADMIN', 'OWNER', 'STAFF'])
export const productStatusEnum = pgEnum('product_status', ['draft', 'active', 'archived'])
export const orderStatusEnum = pgEnum('order_status', [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'RETURNED',
  // C13 (appended: Postgres enums only grow at the end without a rewrite).
  'ON_HOLD',
  'SCHEDULED',
  'COURIER_HOLD',
  'PARTIAL_DELIVERED',
  'RETURNING',
  'RETURN_RECEIVED',
  'RETURN_MISSING',
])
export const paymentStatusEnum = pgEnum('payment_status', ['unpaid', 'paid', 'refunded'])
export const stockReasonEnum = pgEnum('stock_reason', [
  'order_confirmed',
  'order_restocked',
  'manual',
  'purchase',
])
export const reviewStatusEnum = pgEnum('review_status', ['pending', 'approved', 'rejected'])
export const outboxStatusEnum = pgEnum('outbox_status', ['pending', 'sent', 'failed'])
export const channelEnum = pgEnum('channel', ['email', 'sms', 'whatsapp'])

export const stores = pgTable('stores', {
  id: id(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  active: boolean().notNull().default(true),
  // Row-locked counter → human-friendly order numbers per store without races.
  orderSeq: integer().notNull().default(1000),
  createdAt: createdAt(),
})

export const storeDomains = pgTable(
  'store_domains',
  {
    id: id(),
    storeId: storeId(),
    host: text().notNull().unique(),
    primary: boolean().notNull().default(false),
  },
  (t) => [index('store_domains_store_id_idx').on(t.storeId)],
)

export const storeEntitlements = pgTable(
  'store_entitlements',
  { storeId: storeId(), entitlement: text().notNull(), createdAt: createdAt() },
  (t) => [primaryKey({ columns: [t.storeId, t.entitlement] })],
)

// Per-store module switches (J5); a missing row means "use the catalogue default".
// Activity log (F3): who changed what, from where; settings entries can be undone.
export const activityLog = pgTable(
  'activity_log',
  {
    id: id(),
    storeId: storeId(),
    action: text().notNull(),
    actorId: text(),
    actorIp: text().notNull(),
    before: jsonb(),
    after: jsonb(),
    undoneAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('activity_store_created_idx').on(t.storeId, t.createdAt)],
)

// Admin notifications (F2): new orders today; more kinds later.
export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    storeId: storeId(),
    kind: text().$type<'order'>().notNull(),
    ref: text().notNull(),
    data: jsonb().$type<{ orderNo: number }>().notNull(),
    readAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('notifications_store_created_idx').on(t.storeId, t.createdAt)],
)

// CMS pages (J8): body is plain text with light markup, rendered as text (never HTML).
export const pages = pgTable(
  'pages',
  {
    id: id(),
    storeId: storeId(),
    slug: text().notNull(),
    title: text().notNull(),
    body: text().notNull(),
    published: boolean().notNull(),
    inFooter: boolean().notNull(),
    sortOrder: integer().notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('pages_store_slug_uq').on(t.storeId, t.slug)],
)

export const storeFeatures = pgTable(
  'store_features',
  {
    storeId: storeId(),
    feature: text().notNull(),
    enabled: boolean().notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.feature] })],
)

// Better Auth core tables (plural names) + role/store for authorization.
export const users = pgTable(
  'users',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    email: text().notNull().unique(),
    emailVerified: boolean().notNull().default(false),
    image: text(),
    role: roleEnum().notNull().default('STAFF'),
    storeId: uuid().references(() => stores.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('users_store_id_idx').on(t.storeId)],
)

export const sessions = pgTable(
  'sessions',
  {
    id: text().primaryKey(),
    token: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('sessions_user_id_idx').on(t.userId)],
)

export const accounts = pgTable(
  'accounts',
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('accounts_user_id_idx').on(t.userId)],
)

export const verifications = pgTable('verifications', {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

// BUG-15: Better Auth's login limits, shared by every server instance (serverless included).
export const rateLimits = pgTable('rate_limits', {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: 'number' }).notNull(),
})

export const siteSettings = pgTable('site_settings', {
  storeId: uuid()
    .primaryKey()
    .references(() => stores.id, { onDelete: 'cascade' }),
  design: jsonb().notNull(),
  business: jsonb().notNull(),
  layout: jsonb(),
  version: integer().notNull().default(1),
  updatedAt: updatedAt(),
})

export const media = pgTable(
  'media',
  {
    id: id(),
    storeId: storeId(),
    kind: text().notNull(),
    ref: text().notNull(),
    width: integer(),
    height: integer(),
    bytes: integer().notNull().default(0),
    blurhash: text(),
    dominantColor: text(),
    focalX: integer().notNull().default(50),
    focalY: integer().notNull().default(50),
    alt: text(),
    orphanedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index('media_store_id_idx').on(t.storeId),
    index('media_orphaned_at_idx').on(t.orphanedAt),
  ],
)

export const sizeCharts = pgTable('size_charts', {
  id: id(),
  storeId: storeId(),
  name: text().notNull(),
  // A5: the first row is the header.
  rows: jsonb().$type<string[][]>().notNull(),
  createdAt: createdAt(),
})

export const categories = pgTable(
  'categories',
  {
    id: id(),
    storeId: storeId(),
    parentId: uuid().references((): AnyPgColumn => categories.id, { onDelete: 'restrict' }),
    sizeChartId: uuid().references(() => sizeCharts.id, { onDelete: 'set null' }),
    name: text().notNull(),
    slug: text().notNull(),
    sortOrder: integer().notNull().default(0),
    archived: boolean().notNull().default(false),
    seoTitle: text(),
    seoDescription: text(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('categories_store_slug_uq').on(t.storeId, t.slug),
    index('categories_store_parent_sort_idx').on(t.storeId, t.parentId, t.sortOrder),
  ],
)

export const brands = pgTable(
  'brands',
  {
    id: id(),
    storeId: storeId(),
    name: text().notNull(),
    slug: text().notNull(),
    logoId: uuid().references(() => media.id, { onDelete: 'set null' }),
    archived: boolean().notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('brands_store_slug_uq').on(t.storeId, t.slug)],
)

export const products = pgTable(
  'products',
  {
    id: id(),
    storeId: storeId(),
    categoryId: uuid().references(() => categories.id, { onDelete: 'set null' }),
    brandId: uuid().references(() => brands.id, { onDelete: 'set null' }),
    sizeChartId: uuid().references(() => sizeCharts.id, { onDelete: 'set null' }),
    // A8 owner picks (ids may go stale; the storefront only shows live products).
    relatedIds: jsonb().$type<string[]>().notNull().default([]),
    fbtIds: jsonb().$type<string[]>().notNull().default([]),
    name: text().notNull(),
    slug: text().notNull(),
    description: text().notNull().default(''),
    price: integer().notNull(),
    compareAtPrice: integer(),
    costPrice: integer().notNull().default(0),
    stock: integer().notNull().default(0),
    lowStockThreshold: integer().notNull().default(5),
    // A13: orderable when out of stock; the ETA text shoppers see.
    preOrder: boolean().notNull().default(false),
    preOrderNote: text().notNull().default(''),
    minQty: integer(),
    maxQty: integer(),
    sku: text(),
    status: productStatusEnum().notNull().default('draft'),
    // J3: a sample from a demo pack; parkedStatus is the status "hide mine" saved.
    demo: boolean().notNull().default(false),
    parkedStatus: productStatusEnum(),
    sortOrder: integer().notNull().default(0),
    videoUrl: text(),
    seoTitle: text(),
    seoDescription: text(),
    // A3: owner's badge { text, tone } — validated by the catalog schema.
    badge: jsonb().$type<{ text: string; tone: 'accent' | 'success' | 'danger' | 'neutral' }>(),
    // A6 content tabs (specs, how-to, FAQ, benefits, why buy) — validated by the catalog schema.
    content: jsonb()
      .$type<ProductContent>()
      .notNull()
      .default({ specs: [], howTo: [], faq: [], benefits: [], whyBuy: [] }),
    // A1 options (size, colour…); with options, stock is the sum of the variants' stock.
    options: jsonb().$type<ProductOptions>().notNull().default([]),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('products_store_slug_uq').on(t.storeId, t.slug),
    index('products_store_status_sort_idx').on(t.storeId, t.status, t.sortOrder),
    index('products_store_category_idx').on(t.storeId, t.categoryId),
  ],
)

export const productMedia = pgTable(
  'product_media',
  {
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
    sortOrder: integer().notNull().default(0),
    // The colour (or other option value) this photo shows; picking it shows the photo.
    optionValue: text(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.mediaId] })],
)

export const customers = pgTable(
  'customers',
  {
    id: id(),
    storeId: storeId(),
    phone: text().notNull(),
    name: text().notNull(),
    email: text(),
    // F7: the owner's labels, e.g. "vip", "wholesale".
    tags: text().array().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('customers_store_phone_uq').on(t.storeId, t.phone)],
)

export const orders = pgTable(
  'orders',
  {
    id: id(),
    storeId: storeId(),
    orderNo: integer().notNull(),
    // The random half of the order ID on the invoice; the database fills it for every order.
    trackCode: text()
      .notNull()
      .default(sql`upper(left(gen_random_uuid()::text, 8))`),
    customerId: uuid()
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    status: orderStatusEnum().notNull().default('PENDING'),
    // C13: when a SCHEDULED order falls due; trashed orders are hidden, not deleted.
    scheduledFor: timestamp({ withTimezone: true }),
    deletedAt: timestamp({ withTimezone: true }),
    subtotal: integer().notNull(),
    deliveryCharge: integer().notNull(),
    // C2: what the coupon took off (goods or delivery), and its code.
    discount: integer().notNull().default(0),
    couponCode: text(),
    total: integer().notNull(),
    deliveryZone: text().notNull(),
    shipName: text().notNull(),
    shipPhone: text().notNull(),
    shipAddress: text().notNull(),
    shipArea: text().notNull(),
    shipDistrict: text().notNull(),
    // C6 extra checkout fields.
    shipAltPhone: text(),
    preferredTime: text().notNull().default('any'),
    giftWrap: boolean().notNull().default(false),
    // C5: shared from the shopper's device on tap (accuracy in metres).
    shipLocation: jsonb().$type<{ lat: number; lng: number; accuracy: number }>(),
    note: text(),
    paymentMethod: text().notNull().default('COD'),
    // C15: web, landing, chat, voice, pos, manual, import.
    source: text().$type<OrderSource>().notNull().default('web'),
    // H5: the landing page the order was placed on (its orders and conversion).
    landingId: uuid(),
    // D3/D4: who placed a web order (IP and the first-party device cookie).
    clientIp: text(),
    deviceId: text(),
    paymentStatus: paymentStatusEnum().notNull().default('unpaid'),
    // C11: what is to be paid online, what has been, and the gateway's reference.
    // G5: the counter shift a POS sale was made in.
    shiftId: uuid(),
    // A13: placed for a pre-order product that had no stock.
    preOrder: boolean().notNull().default(false),
    payOnline: integer().notNull().default(0),
    paidAmount: integer().notNull().default(0),
    paymentRef: text(),
    stockDeducted: boolean().notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('orders_store_order_no_uq').on(t.storeId, t.orderNo),
    index('orders_store_status_created_idx').on(t.storeId, t.status, t.createdAt),
    index('orders_store_phone_idx').on(t.storeId, t.shipPhone),
  ],
)

// A1: one row per option combination of a product.
export const productVariants = pgTable(
  'product_variants',
  {
    id: id(),
    storeId: storeId(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    options: jsonb().$type<VariantOptions>().notNull(),
    price: integer().notNull(),
    compareAtPrice: integer(),
    costPrice: integer().notNull().default(0),
    stock: integer().notNull().default(0),
    sku: text(),
    sortOrder: integer().notNull().default(0),
  },
  (t) => [index('product_variants_product_idx').on(t.productId, t.sortOrder)],
)

// C2: owner-made discount codes; `used` is bumped atomically when an order redeems one.
export const coupons = pgTable(
  'coupons',
  {
    id: id(),
    storeId: storeId(),
    code: text().notNull(),
    kind: text().$type<'percent' | 'fixed' | 'free_shipping'>().notNull(),
    value: integer().notNull(),
    minSubtotal: integer().notNull().default(0),
    productIds: jsonb().$type<string[]>().notNull().default([]),
    categoryIds: jsonb().$type<string[]>().notNull().default([]),
    startsAt: timestamp({ withTimezone: true }),
    endsAt: timestamp({ withTimezone: true }),
    totalLimit: integer(),
    perPhoneLimit: integer(),
    autoApply: boolean().notNull().default(false),
    active: boolean().notNull().default(true),
    used: integer().notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('coupons_store_code_uq').on(t.storeId, t.code)],
)

export const couponRedemptions = pgTable(
  'coupon_redemptions',
  {
    id: id(),
    storeId: storeId(),
    couponId: uuid()
      .notNull()
      .references(() => coupons.id, { onDelete: 'cascade' }),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    phone: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('coupon_redemptions_coupon_phone_idx').on(t.couponId, t.phone)],
)

/** D3: phones, IPs and devices that may not order. */
export const blocks = pgTable(
  'blocks',
  {
    id: id(),
    storeId: storeId(),
    kind: text().$type<'phone' | 'ip' | 'device'>().notNull(),
    value: text().notNull(),
    note: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('blocks_store_kind_value_uq').on(t.storeId, t.kind, t.value)],
)

/** D5: refused order attempts (blocked, too many, duplicate). */
export const fraudAttempts = pgTable(
  'fraud_attempts',
  {
    id: id(),
    storeId: storeId(),
    reason: text().$type<'blocked' | 'too_many' | 'duplicate'>().notNull(),
    phone: text().notNull(),
    ip: text().notNull(),
    deviceId: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('fraud_attempts_store_idx').on(t.storeId, t.createdAt)],
)

/** C14: a return or exchange recorded against a delivered order. */
export const orderReturns = pgTable(
  'order_returns',
  {
    id: id(),
    storeId: storeId(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    kind: text().$type<'return' | 'exchange'>().notNull(),
    reason: text().notNull(),
    note: text().notNull(),
    items: jsonb().$type<{ itemId: string; quantity: number }[]>().notNull(),
    refund: integer().notNull(),
    refundMethod: text().notNull(),
    restocked: boolean().notNull(),
    exchangeOrderId: uuid().references(() => orders.id, { onDelete: 'set null' }),
    actorId: uuid(),
    createdAt: createdAt(),
  },
  (t) => [index('order_returns_order_idx').on(t.orderId)],
)

/** C1: one per store + phone; replaced on every save, deleted when that phone orders. */
export const checkoutDrafts = pgTable(
  'checkout_drafts',
  {
    id: id(),
    storeId: storeId(),
    phone: text().notNull(),
    name: text().notNull(),
    email: text().notNull(),
    district: text().notNull(),
    area: text().notNull(),
    address: text().notNull(),
    note: text().notNull(),
    zoneId: text().notNull(),
    items: jsonb()
      .$type<{ productId: string; variantId: string | null; quantity: number }[]>()
      .notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('checkout_drafts_store_phone_uq').on(t.storeId, t.phone)],
)

export const orderItems = pgTable(
  'order_items',
  {
    id: id(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid().references(() => products.id, { onDelete: 'set null' }),
    variantId: uuid().references(() => productVariants.id, { onDelete: 'set null' }),
    name: text().notNull(),
    // "M / Red" at the time of the order — the variant may change or go later.
    variantLabel: text(),
    unitPrice: integer().notNull(),
    unitCost: integer().notNull(),
    quantity: integer().notNull(),
  },
  (t) => [index('order_items_order_id_idx').on(t.orderId)],
)

// A7: one review per delivered order and product; shown once approved.
export const reviews = pgTable(
  'reviews',
  {
    id: id(),
    storeId: storeId(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    rating: integer().notNull(),
    body: text().notNull(),
    status: reviewStatusEnum().notNull().default('pending'),
    reply: text(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('reviews_order_product_uq').on(t.orderId, t.productId),
    index('reviews_store_product_idx').on(t.storeId, t.productId, t.status),
  ],
)

// A7: chat screenshots the owner shows as "What customers say".
export const reviewScreenshots = pgTable('review_screenshots', {
  id: id(),
  storeId: storeId(),
  mediaId: uuid()
    .notNull()
    .references(() => media.id, { onDelete: 'cascade' }),
  caption: text().notNull().default(''),
  createdAt: createdAt(),
})

export const orderEvents = pgTable(
  'order_events',
  {
    id: id(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    fromStatus: orderStatusEnum(),
    toStatus: orderStatusEnum().notNull(),
    actorId: text(),
    note: text(),
    createdAt: createdAt(),
  },
  (t) => [index('order_events_order_id_idx').on(t.orderId)],
)

export const stockMovements = pgTable(
  'stock_movements',
  {
    id: id(),
    storeId: storeId(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    variantId: uuid().references(() => productVariants.id, { onDelete: 'set null' }),
    delta: integer().notNull(),
    reason: stockReasonEnum().notNull(),
    note: text(),
    orderId: uuid().references(() => orders.id, { onDelete: 'set null' }),
    actorId: text(),
    createdAt: createdAt(),
  },
  (t) => [index('stock_movements_store_product_idx').on(t.storeId, t.productId, t.createdAt)],
)

export const banners = pgTable(
  'banners',
  {
    id: id(),
    storeId: storeId(),
    kind: text().notNull(),
    data: jsonb().notNull(),
    active: boolean().notNull().default(true),
    sortOrder: integer().notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index('banners_store_sort_idx').on(t.storeId, t.sortOrder)],
)

export const messageTemplates = pgTable(
  'message_templates',
  {
    storeId: storeId(),
    event: text().notNull(),
    channel: channelEnum().notNull(),
    locale: text().notNull(),
    body: text().notNull(),
    enabled: boolean().notNull().default(true),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.event, t.channel, t.locale] })],
)

export const messageOutbox = pgTable(
  'message_outbox',
  {
    id: id(),
    storeId: storeId(),
    channel: channelEnum().notNull(),
    recipient: text().notNull(),
    body: text().notNull(),
    dedupeKey: text().notNull(),
    status: outboxStatusEnum().notNull().default('pending'),
    attempts: integer().notNull().default(0),
    nextAttemptAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    lastError: text(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('message_outbox_dedupe_uq').on(t.storeId, t.dedupeKey),
    index('message_outbox_due_idx').on(t.status, t.nextAttemptAt),
  ],
)

export const otpCodes = pgTable(
  'otp_codes',
  {
    id: id(),
    storeId: storeId(),
    target: text().notNull(),
    codeHash: text().notNull(),
    attempts: integer().notNull().default(0),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    consumedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('otp_codes_store_target_idx').on(t.storeId, t.target, t.createdAt)],
)

export const pageViews = pgTable(
  'page_views',
  {
    id: id(),
    storeId: storeId(),
    visitorHash: text().notNull(),
    path: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('page_views_store_created_idx').on(t.storeId, t.createdAt)],
)

export const dailyStats = pgTable(
  'daily_stats',
  {
    storeId: storeId(),
    date: date().notNull(),
    visitors: integer().notNull().default(0),
    pageViews: integer().notNull().default(0),
    ordersPlaced: integer().notNull().default(0),
    ordersConfirmed: integer().notNull().default(0),
    ordersDelivered: integer().notNull().default(0),
    ordersCancelled: integer().notNull().default(0),
    ordersReturned: integer().notNull().default(0),
    revenue: bigint({ mode: 'number' }).notNull().default(0),
    cost: bigint({ mode: 'number' }).notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.date] })],
)

/** E1: a shop's merchant account with a courier; keys are sealed (AES-GCM) with SETTINGS_KEY. */
export const courierAccounts = pgTable(
  'courier_accounts',
  {
    id: id(),
    storeId: storeId(),
    provider: text().$type<CourierProvider>().notNull(),
    label: text().notNull(),
    credentials: text().notNull(),
    // E2: the courier calls /api/courier/hook/<token>; the token is the webhook's secret.
    webhookToken: text().notNull().unique(),
    isDefault: boolean().notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index('courier_accounts_store_idx').on(t.storeId)],
)

/** E1/E2: one parcel per order, with the courier's reference and latest status. */
export const courierShipments = pgTable(
  'courier_shipments',
  {
    id: id(),
    storeId: storeId(),
    orderId: uuid()
      .notNull()
      .unique()
      .references(() => orders.id, { onDelete: 'cascade' }),
    accountId: uuid().references(() => courierAccounts.id, { onDelete: 'set null' }),
    provider: text().$type<CourierProvider>().notNull(),
    ref: text().notNull(),
    tracking: text().notNull(),
    cod: bigint({ mode: 'number' }).notNull(),
    charge: bigint({ mode: 'number' }),
    rawStatus: text().notNull(),
    state: text().$type<ParcelState>().notNull(),
    // E5: the courier's collected cash (owner-entered) and when it was paid to the shop.
    codCollected: bigint({ mode: 'number' }),
    paidOutAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('courier_shipments_account_ref_idx').on(t.accountId, t.ref),
    index('courier_shipments_state_updated_idx').on(t.state, t.updatedAt),
  ],
)

/** E2: every status a courier reported, raw payload kept for support questions. */
export const courierEvents = pgTable(
  'courier_events',
  {
    id: id(),
    storeId: storeId(),
    shipmentId: uuid()
      .notNull()
      .references(() => courierShipments.id, { onDelete: 'cascade' }),
    rawStatus: text().notNull(),
    state: text().$type<ParcelState>().notNull(),
    payload: jsonb().$type<unknown>(),
    createdAt: createdAt(),
  },
  (t) => [index('courier_events_shipment_idx').on(t.shipmentId)],
)

/** E4: a hand-over to a courier's rider, or a session receiving returned parcels. */
export const parcelHandovers = pgTable(
  'parcel_handovers',
  {
    id: id(),
    storeId: storeId(),
    kind: text().$type<SessionKind>().notNull(),
    provider: text().$type<CourierProvider>().notNull(),
    riderName: text().notNull().default(''),
    riderPhone: text().notNull().default(''),
    createdAt: createdAt(),
  },
  (t) => [index('parcel_handovers_store_idx').on(t.storeId, t.createdAt)],
)

/** E4: each parcel scanned in a session, once. */
export const parcelHandoverItems = pgTable(
  'parcel_handover_items',
  {
    id: id(),
    storeId: storeId(),
    handoverId: uuid()
      .notNull()
      .references(() => parcelHandovers.id, { onDelete: 'cascade' }),
    shipmentId: uuid()
      .notNull()
      .references(() => courierShipments.id, { onDelete: 'cascade' }),
    scannedAt: createdAt(),
  },
  (t) => [uniqueIndex('parcel_handover_items_uq').on(t.handoverId, t.shipmentId)],
)

/** H5: product landing pages — blocks in order, each shown or hidden. */
export const landingPages = pgTable(
  'landing_pages',
  {
    id: id(),
    storeId: storeId(),
    slug: text().notNull(),
    title: text().notNull(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    design: text().$type<LandingDesign>().notNull(),
    siteChrome: boolean().notNull().default(false),
    hidden: boolean().notNull().default(false),
    blocks: jsonb().$type<LandingBlock[]>().notNull(),
    visits: integer().notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('landing_pages_store_slug_uq').on(t.storeId, t.slug)],
)

/** B4: reels — an uploaded video or a link, a cover, a caption and the products it shows. */
export const reels = pgTable('reels', {
  id: id(),
  storeId: storeId(),
  videoId: uuid(),
  url: text(),
  coverId: uuid(),
  caption: text().notNull().default(''),
  productIds: jsonb().$type<string[]>().notNull().default([]),
  sortOrder: integer().notNull().default(0),
  createdAt: createdAt(),
})

/** B13: newsletter / offer sign-ups (phone or email) with their consent time. */
export const subscribers = pgTable(
  'subscribers',
  {
    id: id(),
    storeId: storeId(),
    contact: text().notNull(),
    kind: text().$type<'phone' | 'email'>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('subscribers_store_contact_uq').on(t.storeId, t.contact)],
)

// I7: one row per store, AI feature and month (Bangladesh time).
export const aiUsage = pgTable(
  'ai_usage',
  {
    storeId: storeId(),
    feature: text().$type<AiFeature>().notNull(),
    period: text().notNull(),
    units: integer().notNull().default(0),
    inputTokens: bigint({ mode: 'number' }).notNull().default(0),
    outputTokens: bigint({ mode: 'number' }).notNull().default(0),
    costMicros: bigint({ mode: 'number' }).notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.feature, t.period] })],
)

// I7: a store's own monthly cap set by SUPER_ADMIN (no row = plan default).
export const aiQuotas = pgTable(
  'ai_quotas',
  {
    storeId: storeId(),
    feature: text().$type<AiFeature>().notNull(),
    monthlyCap: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.feature] })],
)

// I1: the owner's shop documents the chat may quote.
export const aiKnowledgeDocs = pgTable('ai_knowledge_docs', {
  id: id(),
  storeId: storeId(),
  title: text().notNull(),
  text: text().notNull(),
  enabled: boolean().notNull().default(true),
  createdAt: createdAt(),
})

// I5: changes the assistant proposed; run only when the owner confirms.
export const aiActions = pgTable('ai_actions', {
  id: id(),
  storeId: storeId(),
  kind: text().$type<AiActionKind>().notNull(),
  payload: jsonb().$type<AiActionPayload>().notNull(),
  summary: text().notNull(),
  status: text().$type<'pending' | 'done' | 'cancelled'>().notNull().default('pending'),
  createdBy: uuid(),
  createdAt: createdAt(),
  doneAt: timestamp({ withTimezone: true }),
})

// I3: try-ons per visitor (a hashed device/IP key) per day.
export const aiVisitorTries = pgTable(
  'ai_visitor_tries',
  {
    storeId: storeId(),
    visitor: text().notNull(),
    day: text().notNull(),
    tries: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.visitor, t.day] })],
)

// F7: the owner's notes on a customer.
export const customerNotes = pgTable(
  'customer_notes',
  {
    id: id(),
    storeId: storeId(),
    customerId: uuid()
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    text: text().notNull(),
    createdBy: uuid(),
    createdAt: createdAt(),
  },
  (t) => [index('customer_notes_customer_idx').on(t.customerId)],
)

// F5: "call back on Friday" — a reminder on a customer or an order.
export const followUps = pgTable(
  'follow_ups',
  {
    id: id(),
    storeId: storeId(),
    customerId: uuid().references(() => customers.id, { onDelete: 'cascade' }),
    orderId: uuid().references(() => orders.id, { onDelete: 'cascade' }),
    dueOn: date({ mode: 'string' }).notNull(),
    note: text().notNull(),
    done: boolean().notNull().default(false),
    createdBy: uuid(),
    createdAt: createdAt(),
  },
  (t) => [index('follow_ups_store_due_idx').on(t.storeId, t.done, t.dueOn)],
)

// G1: the shop's running costs.
export const expenses = pgTable(
  'expenses',
  {
    id: id(),
    storeId: storeId(),
    category: text().$type<ExpenseCategory>().notNull(),
    amount: integer().notNull(),
    spentOn: date({ mode: 'string' }).notNull(),
    note: text().notNull().default(''),
    recurring: boolean().notNull().default(false),
    receiptId: uuid().references(() => media.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('expenses_store_spent_idx').on(t.storeId, t.spentOn)],
)

// G2: saved profit calculations (inputs only; results are recalculated).
export const profitCalcs = pgTable('profit_calcs', {
  id: id(),
  storeId: storeId(),
  input: jsonb().$type<ProfitInput>().notNull(),
  createdAt: createdAt(),
})

// G3: one daily summary per store per day (the insert is the "send once" guard).
export const reportSends = pgTable(
  'report_sends',
  {
    storeId: storeId(),
    day: text().notNull(),
    sentAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.day] })],
)

// F6: who follows up an order (ref = order id) or an incomplete checkout (ref = phone).
export const assignments = pgTable(
  'assignments',
  {
    storeId: storeId(),
    kind: text().$type<'order' | 'draft'>().notNull(),
    ref: text().notNull(),
    phone: text().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    day: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.storeId, t.kind, t.ref] }),
    index('assignments_store_day_idx').on(t.storeId, t.day),
    index('assignments_store_phone_idx').on(t.storeId, t.phone),
  ],
)

// H6: a message to a customer segment, sent by the cron at sendAt.
export const campaigns = pgTable(
  'campaigns',
  {
    id: id(),
    storeId: storeId(),
    name: text().notNull(),
    channel: channelEnum().notNull(),
    body: text().notNull(),
    segment: jsonb().$type<Segment>().notNull(),
    sendAt: timestamp({ withTimezone: true }).notNull(),
    status: text().$type<CampaignStatus>().notNull().default('scheduled'),
    recipients: integer().notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index('campaigns_due_idx').on(t.status, t.sendAt)],
)

// H6: phones that asked for no more marketing (campaigns, reminders, review requests).
export const marketingOptOuts = pgTable(
  'marketing_opt_outs',
  { storeId: storeId(), phone: text().notNull(), createdAt: createdAt() },
  (t) => [primaryKey({ columns: [t.storeId, t.phone] })],
)

// H7: remind a buyer N days after delivery that the product may be running out.
export const reorderRules = pgTable(
  'reorder_rules',
  {
    storeId: storeId(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    days: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.productId] })],
)

// H7/H8: one reminder per order line, one review request per order; opened via the token.
export const marketingSends = pgTable(
  'marketing_sends',
  {
    id: id(),
    storeId: storeId(),
    kind: text().$type<'reorder' | 'review'>().notNull(),
    ref: text().notNull(),
    phone: text().notNull(),
    token: text().notNull().unique(),
    openedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('marketing_sends_ref_uq').on(t.storeId, t.kind, t.ref)],
)

// C11: every attempt to pay an order online; `ref` is what the gateway knows it by.
export const payments = pgTable(
  'payments',
  {
    id: id(),
    storeId: storeId(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    provider: text().$type<PaymentProvider>().notNull(),
    ref: text().notNull().unique(),
    amount: integer().notNull(),
    status: text().$type<'started' | 'paid' | 'failed'>().notNull().default('started'),
    providerRef: text(),
    createdAt: createdAt(),
  },
  (t) => [index('payments_order_idx').on(t.orderId)],
)

// C8: gift cards; the balance only moves through the ledger below.
export const giftCards = pgTable(
  'gift_cards',
  {
    id: id(),
    storeId: storeId(),
    code: text().notNull(),
    initial: integer().notNull(),
    balance: integer().notNull(),
    note: text().notNull().default(''),
    expiresOn: date(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('gift_cards_code_uq').on(t.storeId, t.code)],
)

export const giftCardLedger = pgTable(
  'gift_card_ledger',
  {
    id: id(),
    storeId: storeId(),
    cardId: uuid()
      .notNull()
      .references(() => giftCards.id, { onDelete: 'cascade' }),
    orderId: uuid().references(() => orders.id, { onDelete: 'set null' }),
    // + issued, − spent on an order.
    amount: integer().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('gift_card_ledger_card_idx').on(t.cardId)],
)

// C9: reward points per phone; earned on delivery, spent at checkout, reversed on return.
export const pointsLedger = pgTable(
  'points_ledger',
  {
    id: id(),
    storeId: storeId(),
    phone: text().notNull(),
    points: integer().notNull(),
    kind: text().$type<PointsKind>().notNull(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    expiresAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('points_ledger_order_kind_uq').on(t.orderId, t.kind),
    index('points_ledger_phone_idx').on(t.storeId, t.phone),
  ],
)

// A14: "tell me when it is back" — one waiting alert per phone and product.
export const stockAlerts = pgTable(
  'stock_alerts',
  {
    id: id(),
    storeId: storeId(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    phone: text().notNull(),
    sentAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    // Waiting once per phone and product; after the SMS they may ask again.
    uniqueIndex('stock_alerts_waiting_uq')
      .on(t.storeId, t.productId, t.phone)
      .where(sql`${t.sentAt} is null`),
    index('stock_alerts_due_idx').on(t.sentAt),
  ],
)

// G4: who the shop buys from, what it ordered and what it has paid them.
export const suppliers = pgTable('suppliers', {
  id: id(),
  storeId: storeId(),
  name: text().notNull(),
  phone: text().notNull().default(''),
  note: text().notNull().default(''),
  createdAt: createdAt(),
})

export const purchaseOrders = pgTable(
  'purchase_orders',
  {
    id: id(),
    storeId: storeId(),
    no: integer().notNull(),
    supplierId: uuid()
      .notNull()
      .references(() => suppliers.id, { onDelete: 'restrict' }),
    status: text().$type<PurchaseStatus>().notNull().default('ordered'),
    note: text().notNull().default(''),
    total: integer().notNull(),
    receivedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('purchase_orders_no_uq').on(t.storeId, t.no)],
)

export const purchaseLines = pgTable(
  'purchase_lines',
  {
    id: id(),
    storeId: storeId(),
    purchaseId: uuid()
      .notNull()
      .references(() => purchaseOrders.id, { onDelete: 'cascade' }),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    quantity: integer().notNull(),
    unitCost: integer().notNull(),
  },
  (t) => [index('purchase_lines_purchase_idx').on(t.purchaseId)],
)

export const supplierPayments = pgTable('supplier_payments', {
  id: id(),
  storeId: storeId(),
  supplierId: uuid()
    .notNull()
    .references(() => suppliers.id, { onDelete: 'restrict' }),
  amount: integer().notNull(),
  paidOn: date().notNull(),
  note: text().notNull().default(''),
  createdAt: createdAt(),
})

// G5: a cashier's shift at the counter; POS sales carry it (orders.shiftId).
export const posShifts = pgTable(
  'pos_shifts',
  {
    id: id(),
    storeId: storeId(),
    userId: text().notNull(),
    openingCash: integer().notNull(),
    countedCash: integer(),
    openedAt: createdAt(),
    closedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    uniqueIndex('pos_shifts_open_uq')
      .on(t.storeId, t.userId)
      .where(sql`${t.closedAt} is null`),
  ],
)

// J7: Root Logic Lab's video guides — platform-wide, one per help topic.
export const helpVideos = pgTable('help_videos', {
  topic: text().primaryKey(),
  url: text().notNull(),
  updatedAt: updatedAt(),
})

// H4: each server-side pixel event and how it went (kept for the report).
export const pixelEvents = pgTable(
  'pixel_events',
  {
    id: id(),
    storeId: storeId(),
    platform: text().notNull(),
    event: text().notNull(),
    ok: boolean().notNull(),
    error: text(),
    createdAt: createdAt(),
  },
  (t) => [index('pixel_events_store_created_idx').on(t.storeId, t.createdAt)],
)

// B14: blog posts (published when publishedAt is set).
export const blogPosts = pgTable(
  'blog_posts',
  {
    id: id(),
    storeId: storeId(),
    slug: text().notNull(),
    title: text().notNull(),
    excerpt: text().notNull().default(''),
    body: text().notNull().default(''),
    category: text().notNull().default(''),
    productIds: uuid().array().notNull().default([]),
    seoTitle: text().notNull().default(''),
    seoDescription: text().notNull().default(''),
    publishedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('blog_posts_slug_uq').on(t.storeId, t.slug),
    index('blog_posts_published_idx').on(t.storeId, t.publishedAt),
  ],
)

// H9: people who send buyers with a ?ref= link, and what each order earns them.
export const affiliates = pgTable(
  'affiliates',
  {
    id: id(),
    storeId: storeId(),
    name: text().notNull(),
    phone: text().notNull().default(''),
    code: text().notNull(),
    commissionPct: real().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('affiliates_code_uq').on(t.storeId, t.code)],
)

export const affiliateCommissions = pgTable(
  'affiliate_commissions',
  {
    id: id(),
    storeId: storeId(),
    affiliateId: uuid()
      .notNull()
      .references(() => affiliates.id, { onDelete: 'cascade' }),
    orderId: uuid()
      .notNull()
      .unique()
      .references(() => orders.id, { onDelete: 'cascade' }),
    amount: integer().notNull(),
    status: text().$type<CommissionStatus>().notNull().default('pending'),
    paidAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('affiliate_commissions_aff_idx').on(t.affiliateId)],
)

// F10: an automatic confirmation call for an order; the provider answers via the token.
export const autoCalls = pgTable(
  'auto_calls',
  {
    id: id(),
    storeId: storeId(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    phone: text().notNull(),
    token: text().notNull().unique(),
    status: text().$type<CallStatus>().notNull().default('calling'),
    digit: text(),
    answeredAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('auto_calls_store_idx').on(t.storeId, t.createdAt)],
)

// F9: office — pay and hours per worker, attendance, requests and daily reports.
export const hrProfiles = pgTable(
  'hr_profiles',
  {
    storeId: storeId(),
    userId: text().notNull(),
    salary: integer().notNull(),
    shiftStart: text().notNull(),
    shiftEnd: text().notNull(),
    graceMinutes: integer().notNull(),
    breakMinutes: integer().notNull(),
    dailyTarget: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.userId] })],
)

export const attendance = pgTable(
  'attendance',
  {
    storeId: storeId(),
    userId: text().notNull(),
    day: date().notNull(),
    inAt: timestamp({ withTimezone: true }).notNull(),
    outAt: timestamp({ withTimezone: true }),
    breakMinutes: integer().notNull().default(0),
    breakFrom: timestamp({ withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.userId, t.day] })],
)

export const hrRequests = pgTable(
  'hr_requests',
  {
    id: id(),
    storeId: storeId(),
    userId: text().notNull(),
    kind: text().$type<'leave' | 'advance' | 'other'>().notNull(),
    fromDay: date().notNull(),
    toDay: date().notNull(),
    amount: integer().notNull().default(0),
    note: text().notNull().default(''),
    status: text().$type<'pending' | 'approved' | 'rejected'>().notNull().default('pending'),
    decidedBy: text(),
    createdAt: createdAt(),
  },
  (t) => [index('hr_requests_store_idx').on(t.storeId, t.status)],
)

export const workReports = pgTable(
  'work_reports',
  {
    storeId: storeId(),
    userId: text().notNull(),
    day: date().notNull(),
    text: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.userId, t.day] })],
)
