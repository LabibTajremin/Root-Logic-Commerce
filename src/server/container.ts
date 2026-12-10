import { translate } from '@/i18n'
import { createHash, createHmac, randomBytes, randomInt, randomUUID } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { createAccess } from '@/modules/access'
import { createCatalog } from '@/modules/catalog'
import { createLanding } from '@/modules/landing'
import { createReels } from '@/modules/promotions'
import { createNewsletter } from '@/modules/newsletter'
import { createCrm } from '@/modules/customers'
import { createExpenses } from '@/modules/expenses'
import { createProfitCalc } from '@/modules/profit'
import { createReports } from '@/modules/reports'
import { createAssign } from '@/modules/assign'
import { createMarketing } from '@/modules/marketing'
import { createPayments } from '@/modules/payments'
import { createLoyalty } from '@/modules/loyalty'
import { createStockAlerts } from '@/modules/stock-alerts'
import { createPurchases } from '@/modules/purchases'
import { createPos } from '@/modules/pos'
import { createGuides } from '@/modules/guides'
import { createAffiliates } from '@/modules/affiliates'
import { createAutoCall } from '@/modules/auto-call'
import { createOffice } from '@/modules/office'
import { createOfficeRepo } from '@/infrastructure/db/repositories/office-repo'
import { createCallsRepo } from '@/infrastructure/db/repositories/calls-repo'
import { createCallers } from '@/infrastructure/calls/callers'
import { canTransition } from '@/modules/orders'
import { createAffiliatesRepo } from '@/infrastructure/db/repositories/affiliates-repo'
import { createBlog } from '@/modules/blog'
import { createBlogRepo } from '@/infrastructure/db/repositories/blog-repo'
import { createPixelLog } from '@/infrastructure/db/repositories/pixel-log'
import { createGuidesRepo } from '@/infrastructure/db/repositories/guides-repo'
import { createPosRepo } from '@/infrastructure/db/repositories/pos-repo'
import { createPurchasesRepo } from '@/infrastructure/db/repositories/purchases-repo'
import { createAlertsRepo } from '@/infrastructure/db/repositories/alerts-repo'
import { createLoyaltyRepo } from '@/infrastructure/db/repositories/loyalty-repo'
import { createPaymentsRepo } from '@/infrastructure/db/repositories/payments-repo'
import { createGateways } from '@/infrastructure/payments/gateways'
import { createAssignRepo } from '@/infrastructure/db/repositories/assign-repo'
import { normalizeBdPhone } from '@/modules/customers'
import { createBackups } from '@/modules/backups'
import { createLocalBackups } from '@/infrastructure/backups/local-backups'
import { createReportsRepo } from '@/infrastructure/db/repositories/reports-repo'
import { createProfitRepo } from '@/infrastructure/db/repositories/profit-repo'
import { createExpensesRepo } from '@/infrastructure/db/repositories/expenses-repo'
import { createCrmRepo } from '@/infrastructure/db/repositories/crm-repo'
import {
  createAiUsage,
  createAssistant,
  createCopy,
  createKnowledge,
  createShopChat,
  createTryOn,
  createVoiceOrder,
} from '@/modules/ai'
import { createAnthropicChat } from '@/infrastructure/ai/anthropic-chat'
import { createScriptedChat } from '@/infrastructure/ai/scripted-chat'
import { createAnthropicText } from '@/infrastructure/ai/anthropic-text'
import { createScriptedText } from '@/infrastructure/ai/scripted-text'
import { createScriptedVoice } from '@/infrastructure/ai/scripted-voice'
import { createNominatim, createScriptedGeocoder } from '@/infrastructure/geo/nominatim'
import { createScriptedAssistant } from '@/infrastructure/ai/scripted-assistant'
import { createAiActionsRepo } from '@/infrastructure/db/repositories/ai-actions-repo'
import { createAdminLookups } from './admin-lookups'
import { cleanPhoto } from '@/infrastructure/ai/photo'
import { createGeminiImage } from '@/infrastructure/ai/gemini-image'
import { createScriptedImage } from '@/infrastructure/ai/scripted-image'
import { createVisitorTriesRepo } from '@/infrastructure/db/repositories/visitor-tries-repo'
import { createKnowledgeRepo } from '@/infrastructure/db/repositories/knowledge-repo'
import { createShopLookups } from './shop-lookups'
import { createInsights } from '@/modules/insights'
import { createPromotions } from '@/modules/promotions'
import { createMedia } from '@/modules/media'
import { createMessaging, createOtp } from '@/modules/messages'
import { createFraud } from '@/modules/fraud'
import { createCourier } from '@/modules/courier'
import { createTracking } from '@/modules/tracking'
import { createTrackingSender } from '@/infrastructure/tracking/sender'
import { createCourierApis } from '@/infrastructure/courier/couriers'
import { createCourierRepo } from '@/infrastructure/db/repositories/courier-repo'
import { createDrafts, createOrders, type OrderEvents } from '@/modules/orders'
import { createNotifications } from '@/modules/notifications'
import { createActivity } from '@/modules/activity'
import { auditActor } from './audit-context'
import { createCoupons } from '@/modules/coupons'
import { createPages } from '@/modules/pages'
import { createReviews, lookupFromTracking } from '@/modules/reviews'
import { createFeatures, createPlans } from '@/modules/plans'
import { createEventBus, createRateLimiter, formatMoney } from '@/modules/shared'
import { createSiteSettings } from '@/modules/site-settings'
import { createStock } from '@/modules/stock'
import type { Db } from '@/infrastructure/db/client'
import { createCatalogRepo } from '@/infrastructure/db/repositories/catalog-repo'
import { createLandingRepo } from '@/infrastructure/db/repositories/landing-repo'
import { createReelsRepo } from '@/infrastructure/db/repositories/reels-repo'
import { createSubscribersRepo } from '@/infrastructure/db/repositories/subscribers-repo'
import { createAiUsageRepo } from '@/infrastructure/db/repositories/ai-usage-repo'
import { createBannersRepo } from '@/infrastructure/db/repositories/banners-repo'
import { createInsightsRepo } from '@/infrastructure/db/repositories/insights-repo'
import { createMediaRepo } from '@/infrastructure/db/repositories/media-repo'
import { createDrive } from '@/infrastructure/media/drive'
import { sharpImages } from '@/infrastructure/media/sharp-images'
import { createLocalStorage } from '@/infrastructure/storage/local-storage'
import { createS3Storage } from '@/infrastructure/storage/s3-storage'
import { createDriveStorage } from '@/infrastructure/storage/gdrive-storage'
import { createOtpRepo } from '@/infrastructure/db/repositories/otp-repo'
import { createEntitlementsRepo } from '@/infrastructure/db/repositories/entitlements-repo'
import { createFeaturesRepo } from '@/infrastructure/db/repositories/features-repo'
import { createCouponsRepo } from '@/infrastructure/db/repositories/coupons-repo'
import { createPagesRepo } from '@/infrastructure/db/repositories/pages-repo'
import { createReviewsRepo } from '@/infrastructure/db/repositories/reviews-repo'
import { createActivityRepo } from '@/infrastructure/db/repositories/activity-repo'
import { createNotificationsRepo } from '@/infrastructure/db/repositories/notifications-repo'
import { createOrdersRepo } from '@/infrastructure/db/repositories/orders-repo'
import { createDraftsRepo } from '@/infrastructure/db/repositories/drafts-repo'
import { createFraudRepo } from '@/infrastructure/db/repositories/fraud-repo'
import { createSettingsRepo } from '@/infrastructure/db/repositories/settings-repo'
import { createStockRepo } from '@/infrastructure/db/repositories/stock-repo'
import { createStoreDirectory } from '@/infrastructure/db/repositories/store-directory'
import { createUsersRepo } from '@/infrastructure/db/repositories/users-repo'
import { createSecretBox } from '@/infrastructure/crypto/secret-box'
import { createOutboxRepo } from '@/infrastructure/db/repositories/outbox-repo'
import { createMarketingRepo } from '@/infrastructure/db/repositories/marketing-repo'
import { createDeliver } from '@/infrastructure/notify/channels'
import type { AppConfig } from './config'

type Deps = {
  config: Pick<
    AppConfig,
    | 'entitlements'
    | 'unlockAll'
    | 'aiBudgetUsd'
    | 'aiTransport'
    | 'geocodeTransport'
    | 'backupDir'
    | 'backupTransport'
    | 'databaseUrl'
    | 'aiChatModel'
    | 'geminiApiKey'
    | 'aiImageModel'
    | 'aiImageCostUsd'
    | 'storage'
    | 'mediaDir'
    | 's3'
    | 'gdrive'
    | 'store'
    | 'settingsKey'
    | 'messagesTransport'
    | 'courierTransport'
    | 'paymentTransport'
    | 'callTransport'
    | 'trackingTransport'
    | 'authSecret'
  > & { notifyLogFile?: string }
  db: Db
  onEventError: (error: unknown, type: string) => void
}

// Composition root: the only place that knows which adapter backs which port.
export const createContainer = ({ config, db, onEventError }: Deps) => {
  const bus = createEventBus<OrderEvents>((e, t) => onEventError(e, String(t)))
  const activity = createActivity({
    repo: createActivityRepo(db),
    now: () => new Date(),
    retentionDays: 30,
  })
  // F3: every audited change is logged against the actor of the current admin action.
  const audit = async (storeId: string, action: string, before: unknown, after: unknown) => {
    const { actorId, ip } = auditActor()
    await activity.record(storeId, { action, before, after, actorId, actorIp: ip })
  }
  const settings = createSiteSettings({ repo: createSettingsRepo(db), audit })
  const coupons = createCoupons({ repo: createCouponsRepo(db) })
  const fraud = createFraud({ repo: createFraudRepo(db) })
  const orders = createOrders({ repo: createOrdersRepo(db), bus, coupons, fraud })
  const secrets = createSecretBox(config.settingsKey)
  const plans = createPlans({ repo: createEntitlementsRepo(db), configured: config.entitlements })
  const features = createFeatures({
    repo: createFeaturesRepo(db),
    plans,
    paidOn: config.unlockAll,
  })
  const aiUsage = createAiUsage({
    repo: createAiUsageRepo(db),
    // A module the owner switched off is as closed as one never bought (J5).
    isOn: features.isOn,
    imagePro: (storeId) => plans.has(storeId, 'aiImagePro'),
    budgetUsd: config.aiBudgetUsd,
  })
  const knowledge = createKnowledge({ repo: createKnowledgeRepo(db) })
  const stock = createStock({ repo: createStockRepo(db) })
  const media = createMedia({
    repo: createMediaRepo(db),
    storage: {
      local: () => createLocalStorage(config.mediaDir, config.storage.minFreeDiskBytes),
      s3: () => createS3Storage(config.s3),
      gdrive: () => createDriveStorage(config.gdrive),
    }[config.storage.driver](),
    images: sharpImages,
    drive: createDrive(),
    quotaBytes: config.storage.quotaBytes,
    videoMaxBytes: config.storage.videoMaxBytes,
    newId: randomUUID,
  })

  const catalog = createCatalog({
    repo: createCatalogRepo(db),
    shortId: () => randomBytes(3).toString('hex'),
    audit,
  })
  const storeSettings = (storeId: string) => settings.get(storeId, { storeName: config.store.name })
  const deliver = createDeliver({
    mode: config.messagesTransport,
    logFile: config.notifyLogFile,
    settings: async (id) => {
      const s = await storeSettings(id)
      return { business: s.business, storeName: s.design.brand.name }
    },
    box: secrets,
  })
  const messaging = createMessaging({
    repo: createOutboxRepo(db),
    order: async (storeId, id) => {
      const o = await orders.getOrder(storeId, id)
      return (
        o && {
          orderNo: o.orderNo,
          total: formatMoney(o.total),
          name: o.shipName,
          phone: o.shipPhone,
          email: o.customerEmail,
        }
      )
    },
    store: async (id) => {
      const { business: b, design } = await storeSettings(id)
      const m = b.messages
      return {
        name: design.brand.name,
        locale: config.store.locale,
        channels: { email: m.email.enabled, sms: m.sms.enabled, whatsapp: m.whatsapp.enabled },
        ownerPhone: m.ownerPhone,
        ownerEmail: m.ownerEmail,
      }
    },
    deliver,
    now: () => new Date(),
  })
  for (const s of ['placed', 'confirmed', 'shipped', 'delivered', 'cancelled'] as const)
    bus.on(`order.${s}`, (e) => messaging.onOrderEvent(`order.${s}`, e))
  const notifications = createNotifications({ repo: createNotificationsRepo(db) })
  bus.on('order.placed', (e) => notifications.onOrderPlaced(e))
  const assign = createAssign({
    repo: createAssignRepo(db),
    rule: async (storeId) => (await storeSettings(storeId)).business.autoAssign,
    isOn: (storeId) => features.isOn(storeId, 'autoAssign'),
  })
  // F6: who calls the customer; orders paid online need no confirmation call.
  bus.on('order.placed', async (e) => {
    const o = (await orders.getOrder(e.storeId, e.orderId))!
    await assign.onOrder(e.storeId, {
      id: o.id,
      phone: o.shipPhone,
      paid: o.paymentStatus === 'paid',
    })
  })
  const marketingRepo = createMarketingRepo(db)
  const marketing = createMarketing({
    repo: marketingRepo,
    enqueue: createOutboxRepo(db).enqueue,
    async shop(storeId) {
      const [{ business, design }, host] = await Promise.all([
        storeSettings(storeId),
        marketingRepo.host(storeId),
      ])
      return {
        name: design.brand.name,
        origin: `https://${host}`,
        reviewRequests: business.reviewRequests,
      }
    },
    isOn: (storeId, id) => features.isOn(storeId, id),
    sign: (s) =>
      createHmac('sha256', config.authSecret)
        .update(`optout:${s}`)
        .digest('base64url')
        .slice(0, 22),
    token: () => randomBytes(12).toString('base64url'),
  })
  const payments = createPayments({
    repo: createPaymentsRepo(db),
    gateways: createGateways({ mode: config.paymentTransport }),
    settings: async (storeId) => (await storeSettings(storeId)).business.payments,
    isOn: (storeId) => features.isOn(storeId, 'onlinePayments'),
    open: (s) => secrets.open(s),
    seal: (s) => secrets.seal(s),
    ref: () => randomBytes(10).toString('hex'),
  })
  // No 0/O or 1/I: codes are read out over the phone.
  const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const loyalty = createLoyalty({
    repo: createLoyaltyRepo(db),
    credit: (storeId, orderId, amount, ref) => payments.credit(storeId, orderId, amount, ref),
    async order(storeId, id) {
      const o = (await orders.getOrder(storeId, id))!
      return { phone: o.shipPhone, total: o.total }
    },
    rule: async (storeId) => (await storeSettings(storeId)).business.points,
    isOn: (storeId, id) => features.isOn(storeId, id),
    code: () => Array.from(randomBytes(12), (b) => CODE[b % 32]).join(''),
  })
  bus.on('order.delivered', (e) => loyalty.onDelivered(e.storeId, e.orderId))
  const alerts = createStockAlerts({
    repo: createAlertsRepo(db),
    enqueue: createOutboxRepo(db).enqueue,
    async shop(storeId) {
      const [{ design }, host] = await Promise.all([
        storeSettings(storeId),
        marketingRepo.host(storeId),
      ])
      return { name: design.brand.name, origin: `https://${host}` }
    },
    isOn: (storeId) => features.isOn(storeId, 'backInStock'),
  })
  bus.on('order.returned', (e) => loyalty.onReturned(e.storeId, e.orderId))
  const affiliates = createAffiliates({
    repo: createAffiliatesRepo(db),
    isOn: (storeId) => features.isOn(storeId, 'affiliates'),
    code: () => Array.from(randomBytes(8), (b) => CODE[b % 32]).join(''),
  })
  for (const s of ['delivered', 'cancelled', 'returned'] as const)
    bus.on(`order.${s}`, (e) => affiliates.onStatus(e.storeId, e.orderId, s))
  const autoCall = createAutoCall({
    repo: createCallsRepo(db),
    async settings(storeId) {
      const { business } = await storeSettings(storeId)
      return {
        ...business.autoCall,
        defaultScript: translate(config.store.locale, 'call.defaultScript'),
      }
    },
    isOn: (storeId) => features.isOn(storeId, 'autoCall'),
    caller: createCallers({
      mode: config.callTransport,
      logFile: config.notifyLogFile,
      open: secrets.open,
    }),
    async order(storeId, id) {
      const o = (await orders.getOrder(storeId, id))!
      return { orderNo: o.orderNo, phone: o.shipPhone, total: formatMoney(o.total) }
    },
    async confirm(storeId, id, to) {
      const o = (await orders.getOrder(storeId, id))!
      if (!canTransition(o.status, to)) return false
      await orders.changeStatus(storeId, id, to, null, 'system: auto-call')
      return true
    },
    origin: async (storeId) => `https://${await marketingRepo.host(storeId)}`,
    token: () => randomBytes(16).toString('base64url'),
  })
  bus.on('order.placed', (e) => autoCall.onPlaced(e.storeId, e.orderId))
  const access = createAccess({ repo: createUsersRepo(db), hash: hashPassword })
  const drafts = createDrafts({
    repo: createDraftsRepo(db),
    allow: createRateLimiter({ limit: 60, windowMs: 10 * 60_000 }).allow,
  })
  // C21: a scheduled order falling due shows in the bell like a new one.
  bus.on('order.pending', (e) => notifications.onOrderPlaced(e))
  const insights = createInsights({
    repo: createInsightsRepo(db),
    hash: (s) => createHmac('sha256', config.authSecret).update(s).digest('hex'),
    money: async (storeId, id) => {
      const o = await orders.getOrder(storeId, id)
      return (
        o && {
          revenue: o.subtotal,
          cost: o.items.reduce((sum, i) => sum + i.unitCost * i.quantity, 0),
        }
      )
    },
    now: () => new Date(),
  })
  for (const s of ['placed', 'confirmed', 'delivered', 'cancelled', 'returned'] as const)
    bus.on(`order.${s}`, (e) => insights.onOrderEvent(s, e))
  const tracking = createTracking({
    settings: async (id) => {
      const { business } = await storeSettings(id)
      return { tracking: business.tracking, currency: business.currency }
    },
    order: async (storeId, id) => {
      const o = await orders.getOrder(storeId, id)
      return (
        o && {
          orderNo: o.orderNo,
          total: o.total,
          phone: o.shipPhone,
          email: o.customerEmail,
          items: o.items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
          })),
        }
      )
    },
    open: (s) => secrets.open(s),
    sha256: (s) => createHash('sha256').update(s).digest('hex'),
    send: createTrackingSender({
      mode: config.trackingTransport,
      logFile: config.notifyLogFile,
    }),
    log: createPixelLog(db),
    now: () => new Date(),
  })
  for (const s of ['placed', 'confirmed', 'delivered'] as const)
    bus.on(`order.${s}`, (e) => tracking.onOrderEvent(s, e))
  const courier = createCourier({
    repo: createCourierRepo(db),
    api: createCourierApis({ mode: config.courierTransport }),
    box: secrets,
    orders,
    token: () => randomBytes(24).toString('base64url'),
    now: () => new Date(),
  })
  return {
    bus,
    courier,
    messaging,
    insights,
    promotions: createPromotions({ repo: createBannersRepo(db) }),
    reels: createReels({ repo: createReelsRepo(db) }),
    crm: createCrm({ repo: createCrmRepo(db) }),
    expenses: createExpenses({ repo: createExpensesRepo(db) }),
    profit: createProfitCalc({ repo: createProfitRepo(db) }),
    backups: createBackups({
      port: createLocalBackups({
        dir: config.backupDir,
        databaseUrl: config.databaseUrl,
        mode: config.backupTransport,
      }),
    }),
    reports: createReports({
      repo: createReportsRepo(db),
      send: deliver,
      async shop(storeId) {
        const { business, design } = await storeSettings(storeId)
        return {
          name: design.brand.name,
          money: (minor) => formatMoney(minor, { currency: business.currency }),
          summary: business.dailySummary,
        }
      },
      lowStock: async (storeId) => (await stock.lowStock(storeId)).length,
    }),
    newsletter: createNewsletter({ repo: createSubscribersRepo(db) }),
    // Per store + client IP, per process (spec §8: rate-limit checkout and tracking).
    limits: {
      checkout: createRateLimiter({ limit: 10, windowMs: 10 * 60_000 }),
      track: createRateLimiter({ limit: 20, windowMs: 10 * 60_000 }),
      chat: createRateLimiter({ limit: 30, windowMs: 10 * 60_000 }),
    },
    secrets,
    stores: createStoreDirectory(db),
    catalog,
    orders,
    fraud,
    drafts: {
      ...drafts,
      // F6: an incomplete order gets someone to call, once it is saved.
      async save(storeId: string, client: string, input: Parameters<typeof drafts.save>[2]) {
        const saved = await drafts.save(storeId, client, input)
        if (saved) await assign.onDraft(storeId, normalizeBdPhone(input.phone)!)
        return saved
      },
    },
    assign,
    marketing,
    payments,
    loyalty,
    affiliates,
    autoCall,
    office: createOffice({ repo: createOfficeRepo(db), names: (storeId) => access.names(storeId) }),
    tracking,
    alerts,
    purchases: createPurchases({ repo: createPurchasesRepo(db) }),
    blog: createBlog({ repo: createBlogRepo(db) }),
    guides: createGuides({ repo: createGuidesRepo(db) }),
    pos: createPos({ repo: createPosRepo(db), recordSale: orders.recordSale }),
    coupons,
    stock,
    plans,
    features,
    aiUsage,
    knowledge,
    assistant: createAssistant({
      model:
        config.aiTransport === 'log'
          ? createScriptedAssistant()
          : createAnthropicChat({ model: config.aiChatModel, effort: 'medium' }),
      usage: aiUsage,
      actions: createAiActionsRepo(db),
      admin: createAdminLookups({ catalog, orders, insights, stock, settings: storeSettings }),
    }),
    tryOn: createTryOn({
      gen:
        config.aiTransport === 'log'
          ? createScriptedImage()
          : createGeminiImage({ apiKey: config.geminiApiKey, model: config.aiImageModel }),
      usage: aiUsage,
      visitors: createVisitorTriesRepo(db),
      async productPicture(storeId, productId) {
        const p = await catalog.getProduct(storeId, productId)
        const first = p?.status === 'active' && (await media.forProducts(storeId, [p.id]))[0]
        const pic = first && (await media.read(storeId, first.media.id, 1024))
        return pic ? { data: Buffer.from(pic.data), type: pic.type, name: p!.name } : null
      },
      clean: cleanPhoto,
      costUsd: config.aiImageCostUsd,
    }),
    geocoder: config.geocodeTransport === 'log' ? createScriptedGeocoder() : createNominatim(fetch),
    voice: createVoiceOrder({
      model:
        config.aiTransport === 'log'
          ? createScriptedVoice()
          : createAnthropicText({ model: config.aiChatModel }),
      usage: aiUsage,
    }),
    copy: createCopy({
      model:
        config.aiTransport === 'log'
          ? createScriptedText()
          : createAnthropicText({ model: config.aiChatModel }),
      usage: aiUsage,
    }),
    shopChat: createShopChat({
      model:
        config.aiTransport === 'log'
          ? createScriptedChat()
          : createAnthropicChat({ model: config.aiChatModel }),
      usage: aiUsage,
      shop: createShopLookups({ catalog, orders, knowledge, settings: storeSettings, features }),
    }),
    pages: createPages({ repo: createPagesRepo(db) }),
    landing: createLanding({
      repo: createLandingRepo(db),
      product: (storeId, id) => createCatalogRepo(db).getProduct(storeId, id),
    }),
    reviews: createReviews({
      repo: createReviewsRepo(db),
      // A7: the shopper proves the order with its number + phone, as on tracking.
      lookup: lookupFromTracking(orders.trackOrder),
    }),
    notifications,
    activity,
    settings,
    access,
    media,
    otp: createOtp({
      repo: createOtpRepo(db),
      send: deliver,
      hash: (s) => createHash('sha256').update(s).digest('hex'),
      code: () => String(randomInt(0, 1_000_000)).padStart(6, '0'),
      now: () => new Date(),
    }),
  }
}

export type Container = ReturnType<typeof createContainer>
