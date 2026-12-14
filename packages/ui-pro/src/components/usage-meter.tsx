'use client'

import * as React from 'react'
import { Badge } from '@uisatin/ui/badge'
import { Card, type CardProps } from '@uisatin/ui/card'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { Progress } from '@uisatin/ui/progress'
import { Separator } from '@uisatin/ui/separator'
import { dateTimeFormat } from '@uisatin/ui/relative-time'
import { Tooltip } from '@uisatin/ui/tooltip'

/**
 * Usage meter: how much of a plan's limit a workspace has used, on a Plan & billing page or in a
 * sidebar footer, for an owner checking how close they are before a renewal.
 *
 * - `UsageMeter` is one metric: `label`, `used` and `limit` (`null` is unlimited). Its status
 *   comes from `used / limit`: healthy under 80%, nearing from 80% (an amber bar and a "Nearing
 *   limit" Badge), at the limit from 100% (a red, full bar and "Limit reached"), over it past
 *   100% (an "Over limit" Badge and "Over by 3 seats" under the bar). `thresholds` moves the two
 *   steps. Every state past healthy has its Badge, so the status reads in words as well as colour,
 *   and it is on the root as `data-status`. The percent never rounds up to the next status's step
 *   (99.6% reads "99% used", 79.6% "79%").
 * - `variant="row"` (the default): the label and the amount ("18 of 20 seats") on one line, so the
 *   label keeps its width; the bar (Free Progress, 4px); then the Badge with "90% used · Resets
 *   Jan 1" and, at the end, `action`. The action shows only from nearing on, so a healthy list
 *   stays quiet; it wraps under the line when the row is too narrow for both. `description` is a
 *   muted line under the label. A row isn't clickable itself (`onClick` is compact only); its
 *   link or button goes in `action`.
 * - `variant="compact"`: one line, "AI credits 8.4K / 10K", over a 4px bar, for a 240px sidebar
 *   footer. A Tooltip gives the full numbers, the status and the reset date. The meter is the
 *   Tooltip's trigger: a link with `href`, a button with `onClick`, otherwise a focusable group.
 * - Unlimited (`limit: null`) shows the amount used and "Unlimited", with no bar: never a fake 0%.
 * - Amounts are written in the labels' `dateLocale` with `unit` after the limit ("20 seats"), or
 *   all through `format` ("12.4 GB of 50 GB"). `resetsAt` reads "Resets Jan 1"; with `now` the
 *   year is added when the date is more than a year off or already past.
 * - The bar is a `progressbar` named by the label, its value in the metric's own units, and read as
 *   "90% of Seats used, 18 of 20 seats, Nearing limit, resets Jan 1".
 * - Motion: only Progress's own, the bar sliding and its colour fading over 300 ms when the value
 *   changes. Nothing plays on mount.
 *
 * `UsageMeterGroup` is a Card of rows: a title ("Usage this period"), the `period` under it
 * ("Nov 14 – Dec 13", each date written on its own so server and browser agree), the meters 16px apart with a hairline (Separator) between them, and an optional `footer`.
 *
 * Every word is in SatinLabels. Other props, `ref` included, go to the root `div` (the Card for
 * the group).
 */

/** The words Usage meter says on its own. They join SatinLabels, so the app translates them there. */
export const usageMeterLabels = {
  /** The Badge from the nearing threshold. */
  usageMeterNearing: 'Nearing limit',
  /** The Badge at exactly the limit. */
  usageMeterReached: 'Limit reached',
  /** The Badge past the limit. */
  usageMeterOverLimit: 'Over limit',
  /** An unlimited metric, where the limit would be. */
  usageMeterUnlimited: 'Unlimited',
  /** The amount in a row: "18 of 20 seats". Both sides are written already. */
  usageMeterAmount: (used: string, limit: string): string => `${used} of ${limit}`,
  /** The amount in a compact meter: "8.4K / 10K". */
  usageMeterCompactAmount: (used: string, limit: string): string => `${used} / ${limit}`,
  /** Under the bar: "82% used". */
  usageMeterPercentUsed: (percent: string): string => `${percent} used`,
  /** Under the bar past the limit: "Over by 3 seats". */
  usageMeterOver: (amount: string): string => `Over by ${amount}`,
  /** The reset date: "Resets Jan 1". */
  usageMeterResets: (date: string): string => `Resets ${date}`,
  /**
   * The bar as screen readers hear it: "82% of AI credits used, 8,420 of 10,000 credits, Nearing
   * limit, resets Jan 1". `status` is the Badge's or the over line's words, `resets` the date alone.
   */
  usageMeterValueText: (v: { percent: string; label: string; amount: string; status?: string; resets?: string }): string =>
    [`${v.percent} of ${v.label} used`, v.amount, v.status, v.resets && `resets ${v.resets}`].filter(Boolean).join(', '),
  /** The group's billing period: "Nov 14 – Dec 13". Both dates are written already. */
  usageMeterPeriod: (start: string, end: string): string => `${start} – ${end}`,
  /** The group's title when it has none of its own. */
  usageMeterGroupTitle: 'Usage this period',
}

type UsageMeterLabels = typeof usageMeterLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends UsageMeterLabels {}
}

export type UsageMeterStatus = 'healthy' | 'nearing' | 'reached' | 'over' | 'unlimited'

export interface UsageMeterThresholds {
  /** The share of the limit from which it is nearing (amber). 0.8 by default. */
  warn?: number
  /** The share from which it is at the limit (red, "Limit reached"). 1 by default. Past the limit itself it is over ("Over limit"). */
  over?: number
}

export interface UsageMeterProps extends Omit<React.ComponentProps<'div'>, 'children' | 'onClick'> {
  /** The metric's name: "Seats", "AI credits". Names the bar. */
  label: string
  used: number
  /** The plan's limit; `null` is unlimited (no bar). */
  limit: number | null
  /** The word after the limit and the over amount: "seats", or a function of the count ("seat" / "seats"). */
  unit?: string | ((count: number) => string)
  /** Writes an amount with its unit ("12.4 GB"), in place of the number and `unit`. */
  format?: (value: number) => string
  /** When the count starts over: "Resets Jan 1". */
  resetsAt?: Date
  /** Today, for the reset date's year. Pass it rather than reading the clock in render. */
  now?: Date
  /** A muted line under the label (row only). */
  description?: React.ReactNode
  /** A call to action ("Add seats", "Upgrade"), shown from nearing on (row only). */
  action?: React.ReactNode
  /** `row` for a billing page, `compact` for a sidebar footer. */
  variant?: 'row' | 'compact'
  thresholds?: UsageMeterThresholds
  /** Compact: the meter is a link to the billing page. */
  href?: string
  /** Compact: the meter is a button. A row takes no click of its own: put a link or a button in `action`. */
  onClick?: React.MouseEventHandler<HTMLElement>
}

/** `used / limit`, Infinity when there is usage on a zero limit. */
export function usageRatio(used: number, limit: number | null): number {
  if (limit == null) return 0
  return limit > 0 ? used / limit : used > 0 ? Infinity : 0
}

/** The meter's status from its ratio and thresholds. */
export function usageStatus(used: number, limit: number | null, thresholds: UsageMeterThresholds = {}): UsageMeterStatus {
  if (limit == null) return 'unlimited'
  const ratio = usageRatio(used, limit)
  if (used > limit) return 'over'
  if (ratio >= (thresholds.over ?? 1)) return 'reached'
  if (ratio >= (thresholds.warn ?? 0.8)) return 'nearing'
  return 'healthy'
}

const tones = { nearing: 'amber', reached: 'red', over: 'red' } as const

export function UsageMeter({
  label,
  used,
  limit,
  unit,
  format,
  resetsAt,
  now,
  description,
  action,
  variant = 'row',
  thresholds,
  href,
  onClick,
  className,
  ...props
}: UsageMeterProps) {
  const l = { ...usageMeterLabels, ...useSatinLabels() }
  const locale = l.dateLocale
  const labelId = React.useId()
  const status = usageStatus(used, limit, thresholds)
  const ratio = usageRatio(used, limit)
  const tone = status === 'healthy' || status === 'unlimited' ? undefined : tones[status]

  const number = (n: number) => new Intl.NumberFormat(locale).format(n)
  const unitOf = (n: number) => (typeof unit === 'function' ? unit(n) : unit)
  const withUnit = (n: number) => (format ? format(n) : unitOf(n) ? `${number(n)} ${unitOf(n)}` : number(n))
  const bare = (n: number) => (format ? format(n) : number(n))
  const compactNumber = (n: number) => (format ? format(n) : new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n))

  // The percent rounds, but never up to the next status's step: 99.6% is "99% used" (not "100%"
  // beside "Nearing limit"), 79.6% on a healthy bar is "79%", not "80%". 24.8% is still "25%".
  const next = status === 'healthy' ? (thresholds?.warn ?? 0.8) : status === 'nearing' ? (thresholds?.over ?? 1) : Infinity
  const rounded = Math.round(ratio * 100) / 100
  const shown = !Number.isFinite(ratio) ? 1 : rounded >= next ? Math.floor(ratio * 100 + 1e-9) / 100 : rounded
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(shown)
  const amount = limit == null ? withUnit(used) : l.usageMeterAmount(bare(used), withUnit(limit))
  const over = limit != null && used > limit ? l.usageMeterOver(withUnit(used - limit)) : undefined
  const badge = status === 'nearing' ? l.usageMeterNearing : status === 'reached' ? l.usageMeterReached : status === 'over' ? l.usageMeterOverLimit : undefined

  let resetDate: string | undefined
  if (resetsAt) {
    const far = now != null && (resetsAt.getTime() < now.getTime() || resetsAt.getTime() - now.getTime() > 365 * 86_400_000)
    resetDate = dateTimeFormat(locale, far ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' }).format(resetsAt)
  }
  const resets = resetDate ? l.usageMeterResets(resetDate) : undefined
  const valueText = l.usageMeterValueText({ percent, label, amount, status: over ?? badge, resets: resetDate })

  // The bar in the metric's own units; a zero limit with usage on it is a full bar.
  const bar =
    limit == null ? null : (
      <Progress
        aria-label={label}
        value={limit > 0 ? used : used > 0 ? 1 : 0}
        max={limit > 0 ? limit : 1}
        showValue={false}
        tone={tone}
        formatValue={() => valueText}
      />
    )

  if (variant === 'compact') {
    const tip = [amount, over ?? (limit == null ? l.usageMeterUnlimited : l.usageMeterPercentUsed(percent)), resets].filter(Boolean).join(' · ')
    const content = (
      <>
        <span className="flex items-center justify-between gap-3 text-sm leading-5">
          <span id={labelId} className="min-w-0 truncate font-medium text-text-default">
            {label}
          </span>{' '}
          <span className="shrink-0 text-text-muted tabular-nums">
            {limit == null ? l.usageMeterUnlimited : l.usageMeterCompactAmount(compactNumber(used), compactNumber(limit))}
          </span>
        </span>
        {bar}
      </>
    )
    const trigger = 'flex w-full flex-col gap-2 rounded-md text-start outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-focus-ring'
    // A link or a button is named by the label alone (its content would read the bar's value in
    // the name), and the full reading is its description.
    const descId = `${labelId}-d`
    return (
      <div data-slot="usage-meter" data-variant="compact" data-status={status} className={cn('w-full', className)} {...props}>
        <Tooltip label={tip}>
          {href ? (
            <a href={href} onClick={onClick} aria-labelledby={labelId} aria-describedby={descId} className={trigger}>
              {content}
            </a>
          ) : onClick ? (
            <button type="button" onClick={onClick} aria-labelledby={labelId} aria-describedby={descId} className={trigger}>
              {content}
            </button>
          ) : (
            <div role="group" tabIndex={0} aria-labelledby={labelId} className={trigger}>
              {content}
            </div>
          )}
        </Tooltip>
        {(href || onClick) && (
          <span id={descId} className="sr-only">
            {limit == null ? `${amount}, ${l.usageMeterUnlimited}` : valueText}
          </span>
        )}
      </div>
    )
  }

  const meta = [over ?? (limit == null ? l.usageMeterUnlimited : l.usageMeterPercentUsed(percent)), resets].filter(Boolean).join(' · ')
  const showAction = action != null && status !== 'healthy' && status !== 'unlimited'

  return (
    <div
      data-slot="usage-meter"
      data-variant="row"
      data-status={status}
      role="group"
      aria-labelledby={labelId}
      className={cn('flex w-full flex-col gap-2', className)}
      {...props}
    >
      <div className="flex items-center justify-between gap-3 text-sm leading-5">
        <span id={labelId} className="min-w-0 truncate font-medium text-text-default">
          {label}
        </span>
        <span className="shrink-0 text-text-muted tabular-nums">{amount}</span>
      </div>
      {description != null && <p className="text-sm text-text-muted">{description}</p>}
      {bar}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          {badge && (
            <Badge size="sm" tone={tones[status as keyof typeof tones]}>
              {badge}
            </Badge>
          )}
          <p className="text-sm leading-5 text-text-muted tabular-nums">{meta}</p>
        </span>
        {showAction && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </div>
    </div>
  )
}

export interface UsageMeterGroupProps extends Omit<CardProps, 'title' | 'description' | 'onClose' | 'closeLabel'> {
  /** "Usage this period" by default. */
  title?: React.ReactNode
  /** The billing period, under the title: "Nov 14 – Dec 13". */
  period?: { start: Date; end: Date }
  /** Under the meters: a link to the plans, "Upgrade". */
  footer?: React.ReactNode
  /** `UsageMeter`s, row variant. */
  children: React.ReactNode
}

export function UsageMeterGroup({ title, period, footer, children, className, ...props }: UsageMeterGroupProps) {
  const l = { ...usageMeterLabels, ...useSatinLabels() }
  // Each date on its own: formatRange's spaces differ between ICU builds (thin on the server,
  // plain in the browser), which broke hydration.
  const date = dateTimeFormat(l.dateLocale, { month: 'short', day: 'numeric' })
  const range = period ? l.usageMeterPeriod(date.format(period.start), date.format(period.end)) : undefined
  return (
    <Card
      data-slot="usage-meter-group"
      title={title ?? l.usageMeterGroupTitle}
      description={range}
      footer={footer}
      className={cn('w-full', className)}
      {...props}
    >
      <div className="flex flex-col gap-4">
        {React.Children.toArray(children)
          .filter(Boolean)
          .flatMap((child, i) => (i ? [<Separator key={`s${i}`} />, child] : [child]))}
      </div>
    </Card>
  )
}
