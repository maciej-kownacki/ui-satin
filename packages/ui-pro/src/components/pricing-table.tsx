'use client'

import * as React from 'react'
import { Check, Minus, NavArrowDown } from 'iconoir-react'
import { Badge } from '@uisatin/ui/badge'
import { bannerMesh } from '@uisatin/ui/banner'
import { Button } from '@uisatin/ui/button'
import { Card } from '@uisatin/ui/card'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { NumberInput } from '@uisatin/ui/number-input'
import { SegmentedControl } from '@uisatin/ui/segmented-control'
import { Select } from '@uisatin/ui/select'
import { Tooltip } from '@uisatin/ui/tooltip'
import { RollingNumber } from './rolling-number'

/**
 * Pricing table: the plans on a billing or upgrade page, for someone choosing one. A Card per
 * plan (name, description, price, highlights, one button), a Monthly / Annual switch above them
 * and, with `comparison`, "Compare all features" under them.
 *
 * - Prices are per month: `price.annual` is the monthly price when billed yearly. Switching the
 *   billing rolls every price (RollingNumber) and the line under it says "Billed yearly, $192".
 *   The switch sits at the start of the row, and its Annual segment carries a "20% OFF" badge,
 *   worked out from the prices: "Up to 25% OFF" when the plans' discounts differ, nothing when
 *   there are none. `price: null` is a custom plan: "Custom" and
 *   "Contact sales".
 * - `perSeat` plans price each seat. Their card has a seats field (NumberInput, named "Seats", "seats"
 *   after it, its range read to screen readers only) held inside the
 *   plan's `minSeats` / `maxSeats`, and a total: "$60 a month for 5 seats" (one status region reads
 *   the edited card's new total). `seats` is one team size for every such plan; each card shows it
 *   clamped to its own limits.
 * - `currentPlan` gets a "Current plan" badge and a button that does nothing (`aria-disabled`, so
 *   it stays in the tab order and keeps its name). Viewed on the other billing
 *   than `currentBilling`, its button offers "Switch to annual" instead. The other plans say
 *   "Upgrade to Team" or "Downgrade to Starter" by their order in `plans` ("Choose Pro" with no
 *   current plan); `cta` replaces that word. `recommended` lays Banner's mesh glow over the card
 *   (the same border as the others) and adds a badge. Cards sit a step off the page: bg/muted in
 *   Light, bg/card (a step under bg/popover) in Dark.
 * - `onSelect(planId, { billing, seats })`; `seats` is there for `perSeat` plans only.
 * - The comparison is a plain `<table>`: a column header per plan that sticks to the top of the
 *   scrolling page while it passes (`stickyOffset` keeps it under a fixed app header), a
 *   header per group, a row header per feature (with `tooltip`, the term is a button with a
 *   Tooltip, which stays open while Tab scrolls the term into view), and checks or dashes read
 *   as "Included" / "Not included". It fades in when it opens; it isn't clipped by an expander,
 *   so the header can stick. Under 480px wide it shows one plan at a time: a Plan select above
 *   a two-column table (feature, that plan's value), with the same groups and tooltips.
 * - Cards sit four (or as many plans as there are) to a row from 880px wide, two from 480px, one
 *   below, by the table's own width (a container query).
 *
 * Every word is in SatinLabels; prices go through `formatPrice` (by default the `currency` in the
 * labels' `dateLocale`). Other props, `ref` included, go to the root `div`.
 */

/** The words Pricing table says on its own. They join SatinLabels, so the app translates them there. */
export const pricingTableLabels = {
  /** The billing switch's name. */
  pricingTableBilling: 'Billing period',
  pricingTableMonthly: 'Monthly',
  pricingTableAnnual: 'Annual',
  /** In the Annual segment when every plan saves the same on annual billing. */
  pricingTableSave: (percent: number): string => `${percent}% OFF`,
  /** In the Annual segment when the plans save different amounts. */
  pricingTableSaveUpTo: (percent: number): string => `Up to ${percent}% OFF`,
  /** After the price, shown: "/ month", "per seat / month". */
  pricingTableUnit: (perSeat: boolean): string => (perSeat ? 'per seat / month' : '/ month'),
  /** The price as screen readers hear it (the rolling digits are hidden): "$12 per seat per month". */
  pricingTablePrice: (price: string, perSeat: boolean): string => `${price} ${perSeat ? 'per seat ' : ''}per month`,
  /** Under a paid plan's price, billed monthly. */
  pricingTableBilledMonthly: 'Billed monthly',
  /** Under a paid plan's price, billed yearly: "Billed yearly, $192". */
  pricingTableBilledYearly: (total: string): string => `Billed yearly, ${total}`,
  /** Under a per-seat plan's price: "$60 a month for 5 seats", "Billed yearly, $576 for 5 seats". */
  pricingTableSeatsTotal: (total: string, seats: number, billing: PricingBilling): string =>
    `${billing === 'annual' ? `Billed yearly, ${total}` : `${total} a month`} for ${seats} ${seats === 1 ? 'seat' : 'seats'}`,
  /** Under a plan that costs nothing. */
  pricingTableFree: 'Free forever',
  /** A custom plan's price. */
  pricingTableCustom: 'Custom',
  /** Under a custom plan's price. */
  pricingTableCustomNote: 'Priced for your team',
  /** The seats field's name, read by screen readers. */
  pricingTableSeats: 'Seats',
  /** The word after the seats field. */
  pricingTableSeatsUnit: 'seats',
  /** The seats field's range, read by screen readers: "3–50 seats", "3+ seats". */
  pricingTableSeatRange: (min: number, max?: number): string => (max != null ? `${min}–${max} seats` : `${min}+ seats`),
  pricingTableRecommended: 'Recommended',
  /** The current plan's badge and its disabled button. */
  pricingTableCurrent: 'Current plan',
  pricingTableUpgrade: (plan: string): string => `Upgrade to ${plan}`,
  pricingTableDowngrade: (plan: string): string => `Downgrade to ${plan}`,
  /** A plan's button when there is no current plan. */
  pricingTableChoose: (plan: string): string => `Choose ${plan}`,
  /** The current plan's button on the other billing. */
  pricingTableSwitchTo: (billing: PricingBilling): string => (billing === 'annual' ? 'Switch to annual' : 'Switch to monthly'),
  pricingTableContactSales: 'Contact sales',
  /** Above the highlights of a plan with a `basePlan`. */
  pricingTableEverythingIn: (plan: string): string => `Everything in ${plan}, plus`,
  /** The comparison's button and its table's caption. */
  pricingTableCompare: 'Compare all features',
  /** The comparison's first column header. */
  pricingTableFeature: 'Feature',
  /** The narrow comparison's plan picker: one plan's column at a time. */
  pricingTablePlan: 'Plan',
  /** A check in the comparison, for screen readers. */
  pricingTableIncluded: 'Included',
  /** A dash in the comparison, for screen readers. */
  pricingTableNotIncluded: 'Not included',
}

type PricingTableLabels = typeof pricingTableLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends PricingTableLabels {}
}

export type PricingBilling = 'monthly' | 'annual'

export interface PricingPlan {
  id: string
  /** "Pro". */
  name: string
  /** A line under the name. */
  description?: string
  /** Per month (per seat with `perSeat`): `annual` is the monthly price when billed yearly. `null`: priced on request. */
  price: { monthly: number; annual: number } | null
  /** The price is per seat: the card gets a Seats field and a total. */
  perSeat?: boolean
  /** The fewest seats the plan sells (1 by default). */
  minSeats?: number
  /** The most seats the plan sells. */
  maxSeats?: number
  /** The highlights, each with a check. */
  features?: string[]
  /** The id of the plan this one builds on: its highlights start with "Everything in Pro, plus". */
  basePlan?: string
  /** Banner's mesh glow behind the card and a "Recommended" badge. */
  recommended?: boolean
  /** A badge of the plan's own, after its name ("New"). */
  badge?: string
  /** The button's word in place of Upgrade, Downgrade, Choose or Contact sales. */
  cta?: string
}

/** One row of the comparison: `values` by plan id, `true` a check, `false` (or nothing) a dash, a string as written. */
export interface PricingComparisonRow {
  /** "Single sign-on". */
  label: string
  /** Explains the term, in a Tooltip on it. Keep it to a short line. */
  tooltip?: string
  values: Record<string, boolean | string | null | undefined>
}

export interface PricingComparisonGroup {
  /** "Security". */
  label: string
  rows: PricingComparisonRow[]
}

export interface PricingSelectDetails {
  billing: PricingBilling
  /** The seats on the plan's card, for `perSeat` plans. */
  seats?: number
}

export interface PricingTableProps extends Omit<React.ComponentProps<'div'>, 'onSelect' | 'children'> {
  plans: PricingPlan[]
  /** The plan the customer is on. */
  currentPlan?: string
  /** How the current plan is billed. Viewed on the other billing, its button offers the switch. */
  currentBilling?: PricingBilling
  /** The billing shown, controlled. */
  billing?: PricingBilling
  /** The billing shown at first: `currentBilling`, or monthly. */
  defaultBilling?: PricingBilling
  onBillingChange?: (billing: PricingBilling) => void
  /** The team size for `perSeat` plans, controlled. */
  seats?: number
  /** The team size at first (1 by default). */
  defaultSeats?: number
  onSeatsChange?: (seats: number) => void
  /** ISO 4217 code for the default `formatPrice`. Defaults to USD. */
  currency?: string
  /** Writes an amount: "$1,152". By default `Intl.NumberFormat` in the labels' `dateLocale`, cents only when there are any. */
  formatPrice?: (amount: number, currency: string) => string
  /** Groups of features compared plan by plan, under "Compare all features". */
  comparison?: PricingComparisonGroup[]
  /** Opens the comparison at first. */
  defaultComparisonOpen?: boolean
  /** Pixels between the top of the scrolling page and the comparison's sticky header: the height of a fixed app header. */
  stickyOffset?: number
  /** A plan's button: the plan and what the customer picked. */
  onSelect?: (planId: string, details: PricingSelectDetails) => void
}

/** The percent saved on annual billing, per paid plan, rounded. */
function savingsOf(plans: PricingPlan[]) {
  return plans.flatMap((p) => (p.price && p.price.monthly > 0 ? [Math.round((1 - p.price.annual / p.price.monthly) * 100)] : [])).filter((n) => n > 0)
}

const cents = (n: number) => Math.round(n * 100) / 100

/** Below this width (px) the comparison shows one plan at a time. */
const NARROW = 480

/** A comparison term with a Tooltip. Tab scrolls a term into view; the Tooltip stays open while it has focus. */
function Term({ label, tooltip }: { label: string; tooltip: string }) {
  return (
    <Tooltip label={tooltip}>
      <button
        type="button"
        className="rounded-sm text-start underline decoration-text-muted decoration-dotted underline-offset-[3px] outline-none focus-visible:[box-shadow:0_0_0_2px_var(--action-focus-ring)]"
      >
        {label}
      </button>
    </Tooltip>
  )
}

export function PricingTable({
  plans,
  currentPlan,
  currentBilling,
  billing: billingProp,
  defaultBilling,
  onBillingChange,
  seats: seatsProp,
  defaultSeats = 1,
  onSeatsChange,
  currency = 'USD',
  formatPrice,
  comparison,
  defaultComparisonOpen = false,
  stickyOffset,
  onSelect,
  className,
  style,
  ...props
}: PricingTableProps) {
  const labels = useSatinLabels()
  const l = React.useMemo(() => ({ ...pricingTableLabels, ...labels }), [labels])
  const [innerBilling, setInnerBilling] = React.useState<PricingBilling>(defaultBilling ?? currentBilling ?? 'monthly')
  const billing = billingProp ?? innerBilling
  const [innerSeats, setInnerSeats] = React.useState(defaultSeats)
  const seats = seatsProp ?? innerSeats
  const [open, setOpen] = React.useState(defaultComparisonOpen)
  const tableId = React.useId()
  // One polite region; the counter key makes the same words read out again.
  const [message, setMessage] = React.useState({ text: '', n: 0 })

  // The comparison's width: under NARROW it shows one plan, picked above the table.
  const panelRef = React.useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = React.useState(false)
  const [shownPlan, setShownPlan] = React.useState<string | undefined>()
  React.useLayoutEffect(() => {
    const el = panelRef.current
    if (!el) return
    const measure = () => setNarrow(el.clientWidth > 0 && el.clientWidth < NARROW)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [open])
  const shown = narrow
    ? [plans.find((p) => p.id === shownPlan) ?? plans.find((p) => p.recommended) ?? plans[0]].filter(Boolean)
    : plans

  const format = React.useMemo(() => {
    if (formatPrice) return (n: number) => formatPrice(n, currency)
    const whole = new Intl.NumberFormat(l.dateLocale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
    const exact = new Intl.NumberFormat(l.dateLocale, {
      style: 'currency',
      currency,
    })
    return (n: number) => (Number.isInteger(n) ? whole : exact).format(n)
  }, [formatPrice, currency, l.dateLocale])

  const savings = savingsOf(plans)
  const best = Math.max(0, ...savings)
  const saveText = !best ? null : savings.every((n) => n === best) ? l.pricingTableSave(best) : l.pricingTableSaveUpTo(best)
  const currentIndex = plans.findIndex((p) => p.id === currentPlan)

  const setBilling = (next: string) => {
    const value = next as PricingBilling
    if (billingProp == null) setInnerBilling(value)
    onBillingChange?.(value)
  }
  const setSeats = (next: number) => {
    if (seatsProp == null) setInnerSeats(next)
    onSeatsChange?.(next)
  }
  // The plan header sticks under the app's header while the table passes.
  const sticky = { top: stickyOffset ?? 0 }
  const head = 'sticky z-[1] border-b border-border-subtle bg-bg-popover px-3 py-3 text-sm font-medium'
  const seatsFor = (p: PricingPlan, n = seats) => Math.min(p.maxSeats ?? Infinity, Math.max(p.minSeats ?? 1, n))

  return (
    <div
      data-slot="pricing-table"
      className={cn('satin-pricing-table @container flex flex-col gap-6', className)}
      style={
        {
          '--satin-pricing-table-plans': plans.length,
          ...style,
        } as React.CSSProperties
      }
      {...props}
    >
      <SegmentedControl
        aria-label={l.pricingTableBilling}
        value={billing}
        onValueChange={setBilling}
        className="self-start"
        items={[
          { value: 'monthly', label: l.pricingTableMonthly },
          {
            value: 'annual',
            label: saveText ? (
              <span className="flex items-center gap-1.5">
                {l.pricingTableAnnual}{' '}
                <Badge tone="green" size="sm">
                  {saveText}
                </Badge>
              </span>
            ) : (
              l.pricingTableAnnual
            ),
          },
        ]}
      />

      <div className="satin-pricing-table-plans grid grid-cols-[minmax(0,1fr)] gap-3">
        {plans.map((p, index) => {
          const isCurrent = p.id === currentPlan
          const paid = !!p.price && (p.price.monthly > 0 || p.price.annual > 0)
          const amount = p.price ? cents(p.price[billing]) : 0
          const planSeats = p.perSeat && p.price ? seatsFor(p) : undefined
          const totalFor = (n = 1) => format(cents(amount * n * (billing === 'annual' ? 12 : 1)))
          // The current plan only offers a switch when its billing is what changes.
          const switches = isCurrent && paid && !!currentBilling && currentBilling !== billing
          const action = isCurrent
            ? switches
              ? l.pricingTableSwitchTo(billing)
              : l.pricingTableCurrent
            : (p.cta ??
              (!p.price
                ? l.pricingTableContactSales
                : currentIndex < 0
                  ? l.pricingTableChoose(p.name)
                  : index > currentIndex
                    ? l.pricingTableUpgrade(p.name)
                    : l.pricingTableDowngrade(p.name)))
          const base = p.basePlan ? plans.find((b) => b.id === p.basePlan) : undefined
          const seatsId = `${tableId}-seats-${index}`
          const minSeats = p.minSeats ?? 1
          return (
            <Card
              key={p.id}
              data-recommended={p.recommended || undefined}
              data-current={isCurrent || undefined}
              className="isolate w-auto bg-bg-muted dark:bg-bg-card"
              title={
                // The name on the left, ellipsed before the badges; the badges at the end of the row.
                <span className="flex items-center gap-2">
                  <span className="min-w-0 truncate leading-5">{p.name}</span>
                  <span className="ms-auto flex shrink-0 items-center gap-1">
                    {isCurrent && (
                      <Badge size="sm" variant="outline">
                        {l.pricingTableCurrent}
                      </Badge>
                    )}
                    {p.recommended && (
                      <Badge size="sm" tone="brand">
                        {l.pricingTableRecommended}
                      </Badge>
                    )}
                    {p.badge && <Badge size="sm">{p.badge}</Badge>}
                  </span>
                </span>
              }
              description={p.description}
              footer={
                <Button
                  className="w-full"
                  variant={p.recommended && !(isCurrent && !switches) ? 'primary' : 'secondary'}
                  aria-disabled={(isCurrent && !switches) || undefined}
                  onClick={() =>
                    onSelect?.(p.id, {
                      billing,
                      ...(planSeats != null && { seats: planSeats }),
                    })
                  }
                >
                  {action}
                </Button>
              }
            >
              {/* As in Banner: the light glow in Multiply shows on white and is gone on dark, the
                  dark one in Screen glows on dark and is gone on white. */}
              {p.recommended &&
                (['light', 'dark'] as const).map((theme) => (
                  <img
                    key={theme}
                    src={bannerMesh.sidebar.two[theme]}
                    alt=""
                    aria-hidden
                    className={cn(
                      'pointer-events-none absolute -inset-px -z-10 size-[calc(100%+2px)] max-w-none object-cover',
                      theme === 'light' ? 'mix-blend-multiply' : 'mix-blend-screen',
                    )}
                  />
                ))}
              <div className="flex flex-col gap-1">
                {p.price ? (
                  <>
                    <div aria-hidden className="flex items-baseline gap-1.5">
                      <RollingNumber text={format(amount)} value={amount} className="text-2xl font-semibold text-text-default" />
                      <span className="text-sm text-text-muted">{l.pricingTableUnit(!!p.perSeat)}</span>
                    </div>
                    <span className="sr-only">{l.pricingTablePrice(format(amount), !!p.perSeat)}</span>
                    <p className="text-sm text-text-muted">
                      {!paid
                        ? l.pricingTableFree
                        : planSeats != null
                          ? l.pricingTableSeatsTotal(totalFor(planSeats), planSeats, billing)
                          : billing === 'annual'
                            ? l.pricingTableBilledYearly(totalFor())
                            : l.pricingTableBilledMonthly}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-2xl font-semibold text-text-default">{l.pricingTableCustom}</p>
                    <p className="text-sm text-text-muted">{l.pricingTableCustomNote}</p>
                  </>
                )}
              </div>
              {planSeats != null && (
                <div className="flex items-center gap-2">
                  <NumberInput
                    id={seatsId}
                    aria-label={l.pricingTableSeats}
                    aria-describedby={minSeats > 1 || p.maxSeats != null ? `${seatsId}-range` : undefined}
                    size="sm"
                    wrapperClassName="w-28"
                    value={planSeats}
                    min={minSeats}
                    max={p.maxSeats}
                    onValueChange={(next) => {
                      setSeats(next)
                      const n = seatsFor(p, next)
                      setMessage((m) => ({
                        text: l.pricingTableSeatsTotal(totalFor(n), n, billing),
                        n: m.n + 1,
                      }))
                    }}
                  />
                  {/* The word is for the eye; the field is named "Seats" and described by its range. */}
                  <span aria-hidden className="text-sm text-text-muted">
                    {l.pricingTableSeatsUnit}
                  </span>
                  {(minSeats > 1 || p.maxSeats != null) && (
                    <span id={`${seatsId}-range`} className="sr-only">
                      {l.pricingTableSeatRange(minSeats, p.maxSeats)}
                    </span>
                  )}
                </div>
              )}
              {(base || !!p.features?.length) && (
                <div className="flex flex-col gap-2 pt-2">
                  {base && <p className="text-sm font-medium text-text-default">{l.pricingTableEverythingIn(base.name)}</p>}
                  {!!p.features?.length && (
                    <ul className="flex flex-col gap-2">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-start gap-2 text-body text-text-default">
                          <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-status-brand-fg" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </Card>
          )
        })}
      </div>

      {!!comparison?.length && (
        <>
          <Button
            variant="tertiary"
            className="self-center"
            aria-expanded={open}
            aria-controls={open ? tableId : undefined}
            onClick={() => setOpen((o) => !o)}
          >
            {l.pricingTableCompare}
            <NavArrowDown aria-hidden className={cn('transition-transform duration-(--duration-base) ease-(--ease-out)', open && 'rotate-180')} />
          </Button>
          {open && (
            <div
              ref={panelRef}
              data-state="open"
              className="rounded-2xl border border-border-default bg-bg-popover p-2 data-[state=open]:animate-[satin-enter_var(--duration-base)_var(--ease-out)]"
            >
              {narrow && (
                <Select
                  size="sm"
                  label={l.pricingTablePlan}
                  wrapperClassName="p-1 pb-2"
                  options={plans.map((p) => ({ value: p.id, label: p.name }))}
                  value={shown[0]?.id}
                  onValueChange={setShownPlan}
                />
              )}
              <table id={tableId} className="w-full table-fixed border-separate border-spacing-0 text-body text-text-default">
                <caption className="sr-only">{l.pricingTableCompare}</caption>
                <thead>
                  <tr>
                    <th scope="col" style={sticky} className={cn(head, !narrow && 'w-1/3', 'text-start text-text-muted')}>
                      {l.pricingTableFeature}
                    </th>
                    {shown.map((p) => (
                      <th key={p.id} scope="col" style={sticky} className={cn(head, narrow ? 'text-end' : 'text-center')}>
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                {comparison.map((group) => (
                  <tbody key={group.label}>
                    <tr>
                      <th scope="rowgroup" colSpan={shown.length + 1} className="px-3 pt-6 pb-2 text-start text-base font-medium">
                        {group.label}
                      </th>
                    </tr>
                    {group.rows.map((row) => (
                      <tr key={row.label}>
                        <th scope="row" className="border-t border-border-subtle px-3 py-2.5 text-start font-normal">
                          {row.tooltip ? <Term label={row.label} tooltip={row.tooltip} /> : row.label}
                        </th>
                        {shown.map((p) => {
                          const v = row.values[p.id]
                          return (
                            <td key={p.id} className={cn('border-t border-border-subtle px-3 py-2.5', narrow ? 'text-end' : 'text-center')}>
                              {typeof v === 'string' ? (
                                v
                              ) : (
                                <>
                                  {v ? (
                                    <Check aria-hidden className={cn('size-4 text-status-brand-fg', narrow ? 'ms-auto' : 'mx-auto')} />
                                  ) : (
                                    <Minus aria-hidden className={cn('size-4 text-text-muted', narrow ? 'ms-auto' : 'mx-auto')} />
                                  )}
                                  <span className="sr-only">{v ? l.pricingTableIncluded : l.pricingTableNotIncluded}</span>
                                </>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          )}
        </>
      )}
      <span role="status" className="sr-only">
        <span key={message.n}>{message.text}</span>
      </span>
    </div>
  )
}
