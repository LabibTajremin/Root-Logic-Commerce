'use client'

import type { ComponentProps } from 'react'
import { detectDistrict, zoneOf, type AddressRule } from '@/modules/orders/client'

/**
 * District box that moves the form's delivery zone along with it. Staff see the new zone and
 * can still pick another one before (or after) saving.
 */
export const DistrictInput = ({
  rule,
  zoneIds,
  kept,
  ...input
}: ComponentProps<'input'> & {
  rule: AddressRule
  zoneIds: string[]
  /** The zone the order already has: its option is '', which keeps the charge that was agreed. */
  kept?: string
}) => (
  <input
    {...input}
    name="district"
    onInput={({ currentTarget: el }) => {
      // Half a name says nothing yet, so the zone stays.
      if (!detectDistrict(el.value)) return
      const zone = zoneOf(el.value, rule, zoneIds)
      const same = zone === kept || el.value === el.defaultValue
      ;(el.form!.elements.namedItem('zoneId') as HTMLSelectElement).value = same ? '' : zone
    }}
  />
)
