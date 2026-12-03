import { DomainError, validate } from '@/modules/shared'
import {
  lostTime,
  payslip,
  profileInput,
  requestInput,
  type Profile,
  type ProfileInput,
  type RequestInput,
} from '../domain/office'

export type Attendance = {
  day: string
  inAt: Date
  outAt: Date | null
  breakMinutes: number
  breakFrom: Date | null
}
export type HrRequest = {
  id: string
  userId: string
  kind: 'leave' | 'advance' | 'other'
  fromDay: string
  toDay: string
  amount: number
  note: string
  status: 'pending' | 'approved' | 'rejected'
}

export type OfficeRepo = {
  profiles(storeId: string): Promise<Profile[]>
  saveProfile(storeId: string, p: Profile): Promise<void>
  day(storeId: string, userId: string, day: string): Promise<Attendance | null>
  /** false when there is already a row for that day. */
  clockIn(storeId: string, userId: string, day: string, at: Date): Promise<boolean>
  updateDay(storeId: string, userId: string, day: string, patch: Partial<Attendance>): Promise<void>
  month(storeId: string, userId: string, month: string): Promise<Attendance[]>
  teamOn(storeId: string, day: string): Promise<(Attendance & { userId: string })[]>
  saveReport(storeId: string, userId: string, day: string, text: string): Promise<void>
  reports(storeId: string, day: string): Promise<{ userId: string; text: string }[]>
  addRequest(
    storeId: string,
    userId: string,
    r: Omit<HrRequest, 'id' | 'userId' | 'status'>,
  ): Promise<void>
  requests(
    storeId: string,
    f: { userId?: string; status?: HrRequest['status'] },
  ): Promise<HrRequest[]>
  /** pending → decided; false when it was not pending. */
  decide(storeId: string, id: string, status: 'approved' | 'rejected', by: string): Promise<boolean>
  /** Orders this person confirmed on the day (for the daily target). */
  confirmedBy(storeId: string, userId: string, day: string): Promise<number>
}

const BD = 6 * 3_600_000
const bdDay = (d: Date) => new Date(d.getTime() + BD).toISOString().slice(0, 10)
const bdMinutes = (d: Date) => {
  const t = new Date(d.getTime() + BD)
  return t.getUTCHours() * 60 + t.getUTCMinutes()
}
const minutesBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 60_000)
const asDay = (a: Attendance) => ({
  inMin: bdMinutes(a.inAt),
  outMin: a.outAt && bdMinutes(a.outAt),
  breakMin: a.breakMinutes,
})
/** Days of leave approved inside the month. */
const leaveIn = (rs: HrRequest[], month: string) =>
  rs
    .filter((r) => r.kind === 'leave' && r.status === 'approved')
    .reduce((n, r) => {
      let c = 0
      for (
        let d = new Date(`${r.fromDay}T00:00:00Z`);
        d <= new Date(`${r.toDay}T00:00:00Z`);
        d = new Date(d.getTime() + 86_400_000)
      )
        if (d.toISOString().startsWith(month) && d.getUTCDay() !== 5) c++
      return n + c
    }, 0)
const advancesIn = (rs: HrRequest[], month: string) =>
  rs
    .filter((r) => r.kind === 'advance' && r.status === 'approved' && r.fromDay.startsWith(month))
    .reduce((n, r) => n + r.amount, 0)

/** F9: attendance, breaks, requests and approvals, daily reports, targets and payroll. */
export const createOffice = ({
  repo,
  names,
  now = () => new Date(),
}: {
  repo: OfficeRepo
  /** The store's people; profiles of anyone who has left are skipped. */
  names: (storeId: string) => Promise<{ id: string; name: string }[]>
  now?: () => Date
}) => {
  /** Profiles of people still in the shop, with their names. */
  const staff = async (storeId: string) => {
    const [profiles, people] = await Promise.all([repo.profiles(storeId), names(storeId)])
    return profiles.flatMap((p) => {
      const who = people.find((x) => x.id === p.userId)
      return who ? [{ ...p, name: who.name }] : []
    })
  }
  const today = () => bdDay(now())
  const mine = async (storeId: string, userId: string) => {
    const d = await repo.day(storeId, userId, today())
    if (!d) throw new DomainError('office.not_in')
    if (d.outAt) throw new DomainError('office.already_out')
    return d
  }
  const profileOf = async (storeId: string, userId: string) => {
    const p = (await repo.profiles(storeId)).find((x) => x.userId === userId)
    return p ?? profileInput.parse({ userId, salary: 0 })
  }
  const monthOf = async (storeId: string, userId: string, month: string) => {
    const [p, days, rs] = await Promise.all([
      profileOf(storeId, userId),
      repo.month(storeId, userId, month),
      repo.requests(storeId, { userId }),
    ])
    return {
      profile: p,
      days: days.map((d) => ({ ...d, ...lostTime(p, asDay(d)) })),
      slip: payslip(p, month, days.map(asDay), leaveIn(rs, month), advancesIn(rs, month)),
    }
  }
  return {
    today,
    thisMonth: () => today().slice(0, 7),
    myDay: (storeId: string, userId: string) => repo.day(storeId, userId, today()),
    async clockIn(storeId: string, userId: string) {
      if (!(await repo.clockIn(storeId, userId, today(), now())))
        throw new DomainError('office.already_in')
    },
    async breakStart(storeId: string, userId: string) {
      const d = await mine(storeId, userId)
      if (d.breakFrom) throw new DomainError('office.on_break')
      await repo.updateDay(storeId, userId, d.day, { breakFrom: now() })
    },
    async breakEnd(storeId: string, userId: string) {
      const d = await mine(storeId, userId)
      if (!d.breakFrom) throw new DomainError('office.not_on_break')
      await repo.updateDay(storeId, userId, d.day, {
        breakFrom: null,
        breakMinutes: d.breakMinutes + minutesBetween(d.breakFrom, now()),
      })
    },
    /** Ends any running break too. */
    async clockOut(storeId: string, userId: string) {
      const d = await mine(storeId, userId)
      const extra = d.breakFrom ? minutesBetween(d.breakFrom, now()) : 0
      await repo.updateDay(storeId, userId, d.day, {
        outAt: now(),
        breakFrom: null,
        breakMinutes: d.breakMinutes + extra,
      })
    },
    async report(storeId: string, userId: string, text: string) {
      const t = text.trim().slice(0, 2000)
      if (!t) throw new DomainError('office.report_empty')
      await repo.saveReport(storeId, userId, today(), t)
    },
    async request(storeId: string, userId: string, input: RequestInput) {
      const r = validate(requestInput, input)
      await repo.addRequest(storeId, userId, r)
    },
    myRequests: (storeId: string, userId: string) => repo.requests(storeId, { userId }),
    /** Requests waiting for a decision, with names (anyone who has left is skipped). */
    async pending(storeId: string) {
      const [rs, people] = await Promise.all([
        repo.requests(storeId, { status: 'pending' }),
        names(storeId),
      ])
      return rs.flatMap((r) => {
        const who = people.find((x) => x.id === r.userId)
        return who ? [{ ...r, name: who.name }] : []
      })
    },
    async decide(storeId: string, id: string, approve: boolean, by: string) {
      if (!(await repo.decide(storeId, id, approve ? 'approved' : 'rejected', by)))
        throw new DomainError('office.decided')
    },
    profiles: (storeId: string) => repo.profiles(storeId),
    saveProfile: async (storeId: string, input: ProfileInput) =>
      repo.saveProfile(storeId, validate(profileInput, input)),
    /** Today for everyone with a profile: in/out, lost minutes, report, done vs target. */
    async team(storeId: string) {
      const day = today()
      const [profiles, rows, reports] = await Promise.all([
        staff(storeId),
        repo.teamOn(storeId, day),
        repo.reports(storeId, day),
      ])
      return Promise.all(
        profiles.map(async (p) => {
          const r = rows.find((x) => x.userId === p.userId) ?? null
          return {
            profile: p,
            day: r && { ...r, ...lostTime(p, asDay(r)) },
            report: reports.find((x) => x.userId === p.userId)?.text ?? '',
            done: await repo.confirmedBy(storeId, p.userId, day),
          }
        }),
      )
    },
    /** One worker's month: each day with its lost time, and the payslip. */
    month: monthOf,
    async payroll(storeId: string, month: string) {
      const profiles = await staff(storeId)
      return Promise.all(
        profiles.map(async (p) => ({
          userId: p.userId,
          name: p.name,
          slip: (await monthOf(storeId, p.userId, month)).slip,
        })),
      )
    },
  }
}

export type Office = ReturnType<typeof createOffice>
