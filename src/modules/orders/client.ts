// Client-safe entry: pure rules only, so browser bundles don't pull in the orders service.
export { freeShipping, type FreeShippingRule } from './domain/rules'
export {
  detectDistrict,
  searchDistricts,
  zoneOf,
  type AddressRule,
  type District,
} from './domain/districts'
export { spokenName, spokenPhone } from './domain/spoken'
