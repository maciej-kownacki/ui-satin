import * as React from 'react'
import { Heatmap, type HeatmapDatum } from '@uisatin/pro/heatmap'
import { Card } from '@uisatin/ui/card'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

// ---- A workspace's year, made up but steady: the same seeded numbers on every load. Weekdays
// are busy (Tuesday most), weekends quiet, the team grows through the year, and nobody works
// over Christmas and New Year or in one week of August. "Today" is Sunday 13 December 2026.

const NOW = new Date(2026, 11, 13)

const METRIC = { label: 'Updates', one: 'update', other: 'updates', perDay: 11, seed: 7 }

/** A small seeded generator (mulberry32), so the demo draws the same year every time. */
function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Sunday … Saturday.
const WEEKDAY = [0.08, 1, 1.1, 1.05, 1, 0.75, 0.12]
const quiet = (d: Date) => {
  const m = d.getMonth()
  const day = d.getDate()
  return (m === 11 && day >= 22) || (m === 0 && day <= 4) || (m === 7 && day >= 10 && day <= 16)
}

function year(metric: typeof METRIC): HeatmapDatum[] {
  const rand = seeded(metric.seed)
  const days: HeatmapDatum[] = []
  for (let i = 364; i >= 0; i--) {
    const date = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - i)
    const trend = 0.7 + (0.45 * (364 - i)) / 364
    const base = metric.perDay * WEEKDAY[date.getDay()] * trend * (quiet(date) ? 0.04 : 1)
    const value = rand() < 0.06 ? 0 : Math.round(base * (0.35 + rand() * 1.3))
    days.push({ date, value })
  }
  return days
}

const DAYS = year(METRIC)

const count = new Intl.NumberFormat('en-US')

const code = `import { Heatmap } from '@uisatin/pro/heatmap'
import { Card } from '@uisatin/ui/card'

export function WorkspaceActivity({ days, total }: { days: { date: string; value: number }[]; total: number }) {
  return (
    <Card title="Workspace activity">
      <p className="text-sm text-text-default">{total} updates in the last year</p>
      {/* A cell a day for the last 52 weeks, opened on the latest week. */}
      <Heatmap
        data={days} // [{ date: '2026-11-19', value: 14 }, …]
        now={today}
        label={(n) => (n === 1 ? 'update' : 'updates')}
        aria-label="Updates by day"
      />
    </Card>
  )
}`

const dotsCode = `import { Heatmap } from '@uisatin/pro/heatmap'
import { Card } from '@uisatin/ui/card'

export function WorkspaceActivity({ days, total }: { days: { date: string; value: number }[]; total: number }) {
  return (
    <Card title="Workspace activity">
      <p className="text-sm text-text-default">{total} updates in the last year</p>
      {/* Dots that grow with the day's step; hover or focus a day to magnify it. */}
      <Heatmap
        data={days}
        now={today}
        shape="dot"
        lens
        label={(n) => (n === 1 ? 'update' : 'updates')}
        aria-label="Updates by day"
      />
    </Card>
  )
}`

export const options: ShowcaseOption[] = [
  { id: 'default', label: 'Workspace activity', code },
  { id: 'dots', label: 'Dots with lens', code: dotsCode },
]

const TOTAL = DAYS.reduce((a, d) => a + d.value, 0)
const label = (n: number) => (n === 1 ? METRIC.one : METRIC.other)

function Preview({ dots }: { dots: boolean }) {
  return (
    <Card title="Workspace activity" className="w-full">
      <div className="flex min-w-0 flex-col gap-4">
        <p className="text-sm text-text-default">
          {count.format(TOTAL)} {METRIC.other} in the last year
        </p>
        <Heatmap data={DAYS} now={NOW} label={label} aria-label={`${METRIC.label} by day`} shape={dots ? 'dot' : 'square'} lens={dots} />
      </div>
    </Card>
  )
}

export default function HeatmapDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Heatmap" options={options} codeHtml={codeHtml} align="top" render={(id) => <Preview dots={id === 'dots'} />} />
}
