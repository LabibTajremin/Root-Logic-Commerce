import type { Office } from '@/modules/office'

const time = (d: Date) => new Date(d.getTime() + 6 * 3_600_000).toISOString().slice(11, 16)

/** F9: a month of attendance with the payslip under it (owner's worker view and "My day"). */
export const MonthView = ({
  m,
  t,
  money,
}: {
  m: Awaited<ReturnType<Office['month']>>
  t: (k: string, v?: Record<string, string | number>) => string
  money: (minor: number) => string
}) => (
  <>
    <table className="w-full text-sm" data-testid="month">
      <thead>
        <tr className="border-b border-line text-left">
          <th className="py-2 pr-3">{t('office.day')}</th>
          <th className="py-2 pr-3">{t('office.in')}</th>
          <th className="py-2 pr-3">{t('office.out')}</th>
          <th className="py-2 pr-3">{t('office.breaks')}</th>
          <th className="py-2 pr-3">{t('office.late')}</th>
          <th className="py-2 pr-3">{t('office.lost')}</th>
        </tr>
      </thead>
      <tbody>
        {m.days.map((d) => (
          <tr key={d.day} className="border-b border-line">
            <td className="py-2 pr-3">{d.day}</td>
            <td className="py-2 pr-3">{time(d.inAt)}</td>
            <td className="py-2 pr-3">{d.outAt ? time(d.outAt) : '—'}</td>
            <td className="py-2 pr-3">{d.breakMinutes}</td>
            <td className="py-2 pr-3">{d.late}</td>
            <td className="py-2 pr-3">{d.lost}</td>
          </tr>
        ))}
      </tbody>
    </table>
    <p className="mt-3 text-sm" data-testid="payslip">
      {t('office.slip', {
        present: m.slip.present,
        workdays: m.slip.workdays,
        leave: m.slip.leaveDays,
        absent: m.slip.absent,
        lost: m.slip.lostMinutes,
        salary: money(m.profile.salary),
        deductions: money(m.slip.deductions),
        advances: money(m.slip.advances),
        net: money(m.slip.net),
      })}
    </p>
  </>
)
