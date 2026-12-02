import { describe, expect, it } from 'vitest'
import { createOffice, profileInput } from '@/modules/office'
import { createOfficeRepo } from '@/infrastructure/db/repositories/office-repo'
import { shopRules } from '@/modules/orders'
import { products } from '@/infrastructure/db/schema'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

// Bangladesh time is UTC+6: 04:15Z is 10:15 in Dhaka.
const at = (iso: string) => new Date(iso)

describe('office (F9)', () => {
  it('clocks, breaks, reports, requests, targets and payroll', async () => {
    const db = await createTestDb()
    const c = createContainer({
      config: testConfig(),
      db,
      onEventError: (e) => {
        throw e
      },
    })
    const store = await seedStore(db)
    let now = at('2026-11-02T04:15:00Z')
    const people = [
      { id: 'u1', name: 'Asha' },
      { id: 'u2', name: 'Bilal' },
    ]
    const o = createOffice({
      repo: createOfficeRepo(db),
      names: async () => people,
      now: () => now,
    })
    expect([o.today(), o.thisMonth()]).toEqual(['2026-11-02', '2026-11'])
    await o.saveProfile(store, { userId: 'u1', salary: 2_600_000, dailyTarget: 5 })
    await o.saveProfile(store, { userId: 'u2', salary: 1_300_000 })
    await o.saveProfile(store, { userId: 'gone', salary: 1 })
    await expect(o.saveProfile(store, { userId: 'u1', salary: -1 } as never)).rejects.toThrow()

    await expect(o.breakStart(store, 'u1')).rejects.toThrow('office.not_in')
    await o.clockIn(store, 'u1')
    await expect(o.clockIn(store, 'u1')).rejects.toThrow('office.already_in')
    await expect(o.breakEnd(store, 'u1')).rejects.toThrow('office.not_on_break')
    now = at('2026-11-02T07:00:00Z')
    await o.breakStart(store, 'u1')
    await expect(o.breakStart(store, 'u1')).rejects.toThrow('office.on_break')
    now = at('2026-11-02T08:15:00Z')
    await o.breakEnd(store, 'u1')
    now = at('2026-11-02T09:00:00Z')
    await o.breakStart(store, 'u1')
    // Clock out (15:10) ends the running 10-minute break too.
    now = at('2026-11-02T09:10:00Z')
    await o.clockOut(store, 'u1')
    await expect(o.clockOut(store, 'u1')).rejects.toThrow('office.already_out')
    // No running break: clocking out adds no break time.
    await o.clockIn(store, 'gone')
    await o.clockOut(store, 'gone')
    expect(await o.myDay(store, 'gone')).toMatchObject({ breakMinutes: 0, breakFrom: null })
    expect(await o.myDay(store, 'u1')).toMatchObject({
      day: '2026-11-02',
      breakMinutes: 85,
      breakFrom: null,
    })
    await expect(o.report(store, 'u1', '  ')).rejects.toThrow('office.report_empty')
    await o.report(store, 'u1', 'Called 12 customers')
    await o.report(store, 'u1', 'Called 14 customers')

    const team = await o.team(store)
    expect(team.map((m) => m.profile.name)).toEqual(['Asha', 'Bilal'])
    // In 10:15 (15 late, past the 10-minute grace), out 15:10 (230 early), breaks 85 (25 over).
    expect(team[0]).toMatchObject({
      report: 'Called 14 customers',
      done: 0,
      day: { late: 15, early: 230, overBreak: 25, lost: 270 },
    })
    expect(team[1]).toMatchObject({ day: null, report: '', done: 0 })

    await o.request(store, 'u1', { kind: 'leave', fromDay: '2026-11-05', toDay: '2026-11-07' })
    await o.request(store, 'u1', {
      kind: 'advance',
      fromDay: '2026-11-10',
      toDay: '2026-11-10',
      amount: 300_000,
    })
    await o.request(store, 'u2', {
      kind: 'other',
      fromDay: '2026-11-10',
      toDay: '2026-11-10',
      note: 'Day off',
    })
    await o.request(store, 'gone', { kind: 'other', fromDay: '2026-11-10', toDay: '2026-11-10' })
    await expect(
      o.request(store, 'u1', { kind: 'leave', fromDay: '2026-11-07', toDay: '2026-11-05' }),
    ).rejects.toThrow()
    const pending = await o.pending(store)
    expect(pending.map((r) => [r.name, r.kind]).sort()).toEqual([
      ['Asha', 'advance'],
      ['Asha', 'leave'],
      ['Bilal', 'other'],
    ])
    for (const r of pending) await o.decide(store, r.id, r.kind !== 'other', 'owner')
    await expect(o.decide(store, pending[0]!.id, true, 'owner')).rejects.toThrow('office.decided')
    expect((await o.myRequests(store, 'u2'))[0]!.status).toBe('rejected')

    const m = await o.month(store, 'u1', '2026-11')
    // 26 workdays; Nov 5–7 leave is 2 working days (the 6th is a Friday); 1 present.
    expect(m.slip).toMatchObject({
      workdays: 26,
      present: 1,
      leaveDays: 2,
      absent: 23,
      lostMinutes: 270,
      advances: 300_000,
    })
    expect(m.days[0]).toMatchObject({ day: '2026-11-02', lost: 270 })
    const payroll = await o.payroll(store, '2026-11')
    expect(payroll.map((p) => p.name)).toEqual(['Asha', 'Bilal'])
    expect(payroll[1]!.slip).toMatchObject({ present: 0, absent: 26, net: 0 })
    // A person without a profile gets the defaults.
    expect((await o.month(store, 'u3', '2026-11')).profile).toEqual(
      profileInput.parse({ userId: 'u3', salary: 0 }),
    )
    expect(await o.profiles(store)).toHaveLength(3)

    // Orders confirmed by the person today count towards the target; the container wires it.
    const [tea] = await db
      .insert(products)
      .values({
        storeId: store,
        name: 'Tea',
        slug: 'tea',
        price: 30000,
        stock: 99,
        status: 'active',
      })
      .returning()
    const ord = await c.orders.placeOrder(
      store,
      {
        name: 'Asha',
        phone: '01711000001',
        address: 'House 1',
        area: 'Mirpur',
        district: 'Dhaka',
        zoneId: 'dhaka',
        items: [{ productId: tea!.id, quantity: 1 }],
      },
      { ...shopRules, zones: [{ id: 'dhaka', label: 'Inside Dhaka', charge: 6000 }] },
    )
    await c.orders.changeStatus(store, ord.id, 'CONFIRMED', 'u1')
    const live = await c.office.team(store)
    expect(live).toEqual([])
    const real = createOffice({ repo: createOfficeRepo(db), names: async () => people })
    expect((await real.team(store))[0]!.done).toBe(1)
  })
})
