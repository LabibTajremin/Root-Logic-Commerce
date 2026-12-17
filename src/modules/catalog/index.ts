export { createCatalog, type Catalog, type CatalogAudit } from './application/catalog'
export type {
  Brand,
  CatalogRepo,
  Category,
  CategoryData,
  Product,
  ProductFilter,
  SizeChart,
  ProductWrite,
  Variant,
  SortOrder,
} from './application/ports'
export { slugify } from './domain/slug'
export type { DemoItem } from './domain/demo-packs'
export { cardBadges, stockLeft, type CardBadge } from './domain/merchandising'
export { badgeTones, type BadgeTone, type BrandInput, type ProductInput } from './domain/rules'
export { contentFromText, contentToText, type ProductContent } from './domain/content'
export {
  mergeMatrix,
  optionsFromText,
  optionsToText,
  variantLabel,
  type ProductOptions,
  type VariantData,
  type VariantOptions,
} from './domain/variants'
export { chartFromText, chartToText, type SizeChartInput } from './domain/size-chart'
export {
  applyListing,
  gridCols,
  hasFilters,
  listingHref,
  listingSorts,
  parseListing,
  perPages,
  type Listing,
  type ListItem,
} from './domain/listing'
export { csvColumns, parseCsv, toCsv } from './domain/csv'
export { demoPacks } from './domain/demo-packs'
export { feedCsv, feedItems, feedXml, type FeedItem, type FeedProduct } from './domain/feed'
export { didYouMean, searchProducts, type Searchable } from './domain/search'
