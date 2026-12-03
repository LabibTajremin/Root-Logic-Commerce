import { and, desc, eq, gte, lt, sql } from 'drizzle-orm'
import type { OfficeRepo } from '@/modules/office'
import type { Db } from '../client'
import { attendance, hrProfiles, hrRequests, orderEvents, orders, workReports } from '../schema'

const day = {
  day: attendance.day,
  inAt: attendance.inAt,
  outAt: attendance.outAt,
  breakMinutes: attendance.breakMinutes,
  breakFrom: attendance.breakFrom,
}
const request = {
  id: hrRequests.id,
  userId: hrRequests.userId,
  kind: hrRequests.kind,
  fromDay: hrRequests.fromDay,
  toDay: hrRequests.toDay,
  amount: hrRequests.amount,
  note: hrRequests.note,
  status: hrRequests.status,
}
const BD = 6 * 3_600_000

export const createOfficeRepo = (db: Db): OfficeRepo => ({
  profiles: (storeId) =>
    db
      .select({
        userId: hrProfiles.userId,
        salary: hrProfiles.salary,
        shiftStart: hrProfiles.shiftStart,
        shiftEnd: hrProfiles.shiftEnd,
        graceMinutes: hrProfiles.graceMinutes,
        breakMinutes: hrProfiles.breakMinutes,
        dailyTarget: hrProfiles.dailyTarget,
      })
      .from(hrProfiles)
      .where(eq(hrProfiles.storeId, storeId))
      .orderBy(hrProfiles.userId),
  async saveProfile(storeId, p) {
    const { userId, ...rest } = p
    await db
      .insert(hrProfiles)
      .values({ storeId, ...p })
      .onConflictDoUpdate({ target: [hrProfiles.storeId, hrProfiles.userId], set: rest })
  },
  async day(storeId, userId, d) {
    const [row] = await db
      .select(day)
      .from(attendance)
      .where(
        and(eq(attendance.storeId, storeId), eq(attendance.userId, userId), eq(attendance.day, d)),
      )
    return row ?? null
  },
  async clockIn(storeId, userId, d, at) {
    const done = await db
      .insert(attendance)
      .values({ storeId, userId, day: d, inAt: at })
      .onConflictDoNothing()
      .returning({ day: attendance.day })
    return done.length > 0
  },
  async updateDay(storeId, userId, d, patch) {
    await db
      .update(attendance)
      .set(patch)
      .where(
        and(eq(attendance.storeId, storeId), eq(attendance.userId, userId), eq(attendance.day, d)),
      )
  },
  month: (storeId, userId, month) =>
    db
      .select(day)
      .from(attendance)
      .where(
        and(
          eq(attendance.storeId, storeId),
          eq(attendance.userId, userId),
          sql`${attendance.day}::text like ${`${month}-%`}`,
        ),
      )
      .orderBy(attendance.day),
  teamOn: (storeId, d) =>
    db
      .select({ ...day, userId: attendance.userId })
      .from(attendance)
      .where(and(eq(attendance.storeId, storeId), eq(attendance.day, d))),
  async saveReport(storeId, userId, d, text) {
    await db
      .insert(workReports)
      .values({ storeId, userId, day: d, text })
      .onConflictDoUpdate({
        target: [workReports.storeId, workReports.userId, workReports.day],
        set: { text },
      })
  },
  reports: (storeId, d) =>
    db
      .select({ userId: workReports.userId, text: workReports.text })
      .from(workReports)
      .where(and(eq(workReports.storeId, storeId), eq(workReports.day, d))),
  async addRequest(storeId, userId, r) {
    await db.insert(hrRequests).values({ storeId, userId, ...r })
  },
  requests: (storeId, f) =>
    db
      .select(request)
      .from(hrRequests)
      .where(
        and(
          eq(hrRequests.storeId, storeId),
          f.userId ? eq(hrRequests.userId, f.userId) : undefined,
          f.status ? eq(hrRequests.status, f.status) : undefined,
        ),
      )
      .orderBy(desc(hrRequests.createdAt)),
  async decide(storeId, id, status, by) {
    const done = await db
      .update(hrRequests)
      .set({ status, decidedBy: by })
      .where(
        and(
          eq(hrRequests.storeId, storeId),
          eq(hrRequests.id, id),
          eq(hrRequests.status, 'pending'),
        ),
      )
      .returning({ id: hrRequests.id })
    return done.length > 0
  },
  async confirmedBy(storeId, userId, d) {
    const start = new Date(Date.parse(`${d}T00:00:00Z`) - BD)
    const [r] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(orderEvents)
      .innerJoin(orders, eq(orders.id, orderEvents.orderId))
      .where(
        and(
          eq(orders.storeId, storeId),
          eq(orderEvents.actorId, userId),
          eq(orderEvents.toStatus, 'CONFIRMED'),
          gte(orderEvents.createdAt, start),
          lt(orderEvents.createdAt, new Date(start.getTime() + 86_400_000)),
        ),
      )
    return r!.n
  },
})
