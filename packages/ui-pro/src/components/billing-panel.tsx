'use client'

import * as React from 'react'
import { Check, Clock, CreditCard, Download, MoreHoriz, Page, Plus, Undo, Xmark } from 'iconoir-react'
import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { Dialog } from '@uisatin/ui/dialog'
import { DropdownMenu, DropdownMenuItem } from '@uisatin/ui/dropdown'
import { EmptyState } from '@uisatin/ui/empty-state'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { Item, List } from '@uisatin/ui/list'
import { Link } from '@uisatin/ui/link'
import { dateTimeFormat, useRelativeClock } from '@uisatin/ui/relative-time'
import { Spinner } from '@uisatin/ui/spinner'
import { Table, type Column } from '@uisatin/ui/table'
import { Tooltip } from '@uisatin/ui/tooltip'

/**
 * Billing panel: where a finance or admin person keeps the company card current and fetches
 * invoices for accounting. Two parts, each usable alone, and `BillingPanel`, which stacks both
 * under a "Billing" heading.
 *
 * - `PaymentMethods`: the cards as a List in a card frame. Each row has one neutral card glyph
 *   (the brand's name in the text carries the brand; no logos), "Visa •••• 4242" ("Visa ending in
 *   4242" to a screen reader), "Expires 08/27" and the holder, and badges: Default, Expiring soon
 *   (within 60 days of the last day of its month), Expired (after it). A ⋯ menu sets the default
 *   or removes the card. The default card can't be removed while there are others (the item says
 *   why); a sole card can. Remove asks first in a destructive Dialog. "Add payment method" sits by
 *   the heading. Under 400px wide the badges go under the expiry and the button says "Add".
 * - `BillingHistory`: invoices, newest first as given, in a Table (Date, Description, Amount,
 *   then Retry payment on a failed one and a Download button). The status is an icon-only Badge
 *   just left of the amount (Paid a check, Open a clock, Failed an ×, Refunded an undo arrow),
 *   one width for all, so the badges line up and every amount ends on the same edge; it is
 *   focusable, says its word in a Tooltip, and reads before the amount ("Failed, $240.00").
 *   Under 576px wide it is a List, one row per invoice: date, then status and amount, the
 *   description under them, Retry payment under that, Download in a fixed column. Narrow, the
 *   secondary lines (expiry and holder, an invoice's description) wrap instead of cutting off.
 *   No invoices: an EmptyState.
 *
 * `onSetDefault`, `onRemove`, `onDownload` and `onRetry` may return promises: the row's control
 * spins and its menu stays shut until it settles; a rejection says so (under the row, or in the
 * open dialog, which stays open). Nothing moves before the app says so: the Default badge moves
 * when `defaultId` changes, a card leaves when `methods` loses it. Each part reads out what
 * happened from one polite status region; while the remove dialog is open (a modal hides the
 * page), from one inside it, and "removed" once it has gone. Toasts are the app's to show.
 *
 * Words come from SatinLabels; dates and amounts are written in its `dateLocale`. Other props,
 * `ref` included, go to the root `section`.
 */

/** The words the Billing panel says on its own. They join SatinLabels, so the app translates them there. */
export const billingPanelLabels = {
  /** BillingPanel's heading. */
  billingPanelTitle: 'Billing',
  billingPanelPaymentMethods: 'Payment methods',
  billingPanelHistory: 'Billing history',
  /** A card brand's name, as on the row. */
  billingPanelBrand: (brand: PaymentCardBrand): string =>
    brand === 'visa' ? 'Visa' : brand === 'mastercard' ? 'Mastercard' : brand === 'amex' ? 'Amex' : 'Card',
  /** Read in place of the bullets: "Visa ending in 4242". */
  billingPanelEndingIn: (last4: string): string => `ending in ${last4}`,
  /** Under the card's name. `date` is "08/27". */
  billingPanelExpires: (date: string): string => `Expires ${date}`,
  billingPanelExpiredOn: (date: string): string => `Expired ${date}`,
  billingPanelDefault: 'Default',
  billingPanelExpiringSoon: 'Expiring soon',
  billingPanelExpired: 'Expired',
  /** The ⋯ button of a card. `card` is "Visa ending in 4242". */
  billingPanelCardActions: (card: string): string => `Actions for ${card}`,
  billingPanelSetDefault: 'Set as default',
  /** Why Set as default is off on an expired card. */
  billingPanelSetDefaultExpired: 'This card has expired',
  /** Why Remove is off on the default card while there are others. */
  billingPanelRemoveDefaultReason: 'Make another card the default first',
  billingPanelAdd: 'Add payment method',
  /** The Add button's text when the panel is narrow; its name stays `billingPanelAdd`. */
  billingPanelAddShort: 'Add',
  billingPanelNoMethods: 'No payment methods yet.',
  billingPanelDefaultChanged: (card: string): string => `${card} is now the default`,
  billingPanelSetDefaultFailed: (card: string): string => `Couldn’t make ${card} the default. Try again.`,
  /** The confirmation's title: "Remove Visa ending 4242?". */
  billingPanelRemoveTitle: (brand: string, last4: string): string => `Remove ${brand} ending ${last4}?`,
  /** The confirmation's body; `last` when it is the only card. */
  billingPanelRemoveBody: (last: boolean): string =>
    last
      ? 'This is your only payment method. Until you add another, invoices can’t be paid.'
      : 'Future invoices go to your default card. You can add this card again at any time.',
  billingPanelRemoved: (card: string): string => `${card} removed`,
  billingPanelRemoveFailed: 'Couldn’t remove the card. Try again.',
  /** The history's column headers. The last one is read only. */
  billingPanelDate: 'Date',
  billingPanelDescription: 'Description',
  billingPanelAmount: 'Amount',
  /** No longer a header (the status sits by the amount); kept so translations that set it still type-check. */
  billingPanelStatus: 'Status',
  billingPanelActions: 'Actions',
  /** An invoice's status: the status badge's Tooltip and its name, read before the amount. */
  billingPanelPaid: 'Paid',
  billingPanelOpen: 'Open',
  billingPanelFailed: 'Failed',
  billingPanelRefunded: 'Refunded',
  /** The download button's Tooltip. */
  billingPanelDownloadPdf: 'Download PDF',
  /** The download button's name. `date` is the invoice's date, written out. */
  billingPanelDownloadInvoice: (date: string): string => `Download invoice ${date}`,
  billingPanelDownloaded: (date: string): string => `Invoice ${date} downloaded`,
  billingPanelDownloadFailed: (date: string): string => `Couldn’t download invoice ${date}. Try again.`,
  billingPanelRetry: 'Retry payment',
  billingPanelRetryInvoice: (date: string): string => `Retry payment for invoice ${date}`,
  billingPanelRetryFailed: (date: string): string => `Couldn’t retry the payment for invoice ${date}.`,
  /** The default empty state. */
  billingPanelEmptyTitle: 'No invoices yet',
  billingPanelEmptyDescription: 'Your first invoice appears after the first billing date.',
}

type BillingPanelLabels = typeof billingPanelLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends BillingPanelLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...billingPanelLabels, ...labels }), [labels])
}
type Labels = ReturnType<typeof useLabels>

export type PaymentCardBrand = 'visa' | 'mastercard' | 'amex' | 'other'

export interface PaymentMethod {
  id: string
  brand: PaymentCardBrand
  /** The last four digits. */
  last4: string
  /** 1–12. */
  expMonth: number
  /** Four digits: 2027. */
  expYear: number
  /** The name on the card, after the expiry. */
  holder?: string
}

export type InvoiceStatus = 'paid' | 'open' | 'failed' | 'refunded'

export interface Invoice {
  id: string
  /** A Date, or an ISO date ("2026-12-01", read as that day where the reader is). */
  date: Date | string
  description: string
  /** In the currency's units: 49.5 is $49.50. A refund may be negative. */
  amount: number
  /** ISO 4217: "USD". */
  currency: string
  status: InvoiceStatus
  /** The PDF. With it, Download is a link that downloads it; without, it calls `onDownload`. */
  href?: string
}

/** Where a card stands on `now`. */
export type CardExpiry = 'valid' | 'expiring' | 'expired'

const DAY = 86_400_000
/** "Expiring soon" from this many days before the card's last valid day. */
const EXPIRING_DAYS = 60
/**
 * The history's width under which it is a List. Its four columns need at least Date 104,
 * Description 184, Amount 120 (status badge, gap and number), Retry payment and Download 168
 * (cell padding included): 576, the switch. Wider, the description gets the rest.
 */
const NARROW_HISTORY = 576
/** The cards' width under which badges go under the expiry, so name and number never truncate. */
const NARROW_METHODS = 400

/**
 * A card is good through the last day of its expiry month: expired from the first of the next,
 * expiring soon from 60 days before that.
 */
export function cardExpiry(method: Pick<PaymentMethod, 'expMonth' | 'expYear'>, now: Date | number): CardExpiry {
  const t = typeof now === 'number' ? now : now.getTime()
  // Month index expMonth is the month after expMonth (1-based): its first day ends the card.
  const end = new Date(method.expYear, method.expMonth, 1).getTime()
  if (t >= end) return 'expired'
  return end - t <= EXPIRING_DAYS * DAY ? 'expiring' : 'valid'
}

const isPromise = (x: unknown): x is Promise<unknown> => typeof (x as Promise<unknown> | null)?.then === 'function'

/** Runs a callback that may return a promise: `done` after it, `failed` if it throws or rejects. */
function settle(run: () => void | Promise<void>, done: () => void, failed: () => void) {
  let result: void | Promise<void>
  try {
    result = run()
  } catch {
    return failed()
  }
  if (isPromise(result)) result.then(done, failed)
  else done()
}

/** The latest request per row: a settle from an older one, or after unmount, is dropped. */
function useRequests() {
  const latest = React.useRef(new Map<string, number>())
  const alive = React.useRef(true)
  React.useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  return React.useCallback((id: string, run: () => void | Promise<void>, done: () => void, failed: () => void) => {
    const mine = (latest.current.get(id) ?? 0) + 1
    latest.current.set(id, mine)
    const current = () => alive.current && latest.current.get(id) === mine
    settle(
      run,
      () => current() && done(),
      () => current() && failed(),
    )
  }, [])
}

type Surface = 'page' | 'dialog'

/**
 * Polite status regions, one speaking at a time: the page's, or the open dialog's (a modal dialog
 * hides the page from screen readers). The counter key reads the same words again.
 */
function useAnnouncer() {
  const [message, setMessage] = React.useState<{ text: string; n: number; at: Surface }>({ text: '', n: 0, at: 'page' })
  const announce = React.useCallback((text: string, at: Surface = 'page') => setMessage((m) => ({ text, n: m.n + 1, at })), [])
  const region = (here: Surface = 'page') => (
    <span role="status" className="sr-only">
      <span key={message.n}>{message.at === here ? message.text : ''}</span>
    </span>
  )
  return [announce, region] as const
}

/**
 * Item's top padding on a row under a divider, so divider and row add up to the row's whole
 * height (60, not 60.5). Inline, so it costs no CSS.
 */
const underDivider = (i: number, pad = 10): React.CSSProperties | undefined =>
  i > 0 ? { paddingTop: `calc(${pad}px - var(--border-width-default))` } : undefined

/** A record without `id`. */
const without = <T,>(record: Record<string, T>, id: string) => {
  const { [id]: _, ...rest } = record
  return rest
}

/**
 * Whether `ref`'s element is narrower than `width`, from a ResizeObserver: one DOM at a time,
 * switched by width. Unmeasured (0, as in tests) counts as wide.
 */
function useNarrow(ref: React.RefObject<HTMLElement | null>, width: number) {
  const [narrow, setNarrow] = React.useState(false)
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setNarrow(el.clientWidth > 0 && el.clientWidth < width)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref, width])
  return narrow
}

type HeadingLevel = 2 | 3 | 4

const headingClass = 'm-0 text-base leading-5 font-medium text-text-default'

/* ---------- Payment methods ---------- */

export interface PaymentMethodsOwnProps {
  methods: PaymentMethod[]
  /** The default card's `id`. */
  defaultId?: string
  /** Make a card the default. A promise spins its ⋯ button; the badge moves when `defaultId` does. */
  onSetDefault?: (id: string) => void | Promise<void>
  /** Remove a card, after the confirmation. Take it out of `methods` here. A rejection keeps the dialog open and says so. */
  onRemove?: (id: string) => void | Promise<void>
  /** Shows "Add payment method". Open your own form. */
  onAdd?: () => void
  /** The time expiry is counted from. Default: today, from the page's clock. */
  now?: Date | number
}

export interface PaymentMethodsProps extends PaymentMethodsOwnProps, Omit<React.ComponentProps<'section'>, 'title'> {
  /** Default "Payment methods". */
  title?: React.ReactNode
  /** The heading's level. Default 3. */
  headingLevel?: HeadingLevel
}

/** Today, from the page's clock, unless `now` is given. Never `Date.now()` during render. */
function useToday(now?: Date | number): number {
  const today = Number(useRelativeClock((t) => String(new Date(t).setHours(0, 0, 0, 0))))
  return now == null ? today : typeof now === 'number' ? now : now.getTime()
}

const twoDigits = (n: number) => String(n).padStart(2, '0')

export function PaymentMethods({
  methods,
  defaultId,
  onSetDefault,
  onRemove,
  onAdd,
  now,
  title,
  headingLevel = 3,
  className,
  ...props
}: PaymentMethodsProps) {
  const labels = useLabels()
  const time = useToday(now)
  const headingId = React.useId()
  const Heading = `h${headingLevel}` as 'h3'
  const [announce, region] = useAnnouncer()
  const request = useRequests()

  const nameOf = (m: PaymentMethod) => `${labels.billingPanelBrand(m.brand)} ${labels.billingPanelEndingIn(m.last4)}`

  /* Set default: the row spins; nothing moves until defaultId does. */
  const [settingDefault, setSettingDefault] = React.useState<Record<string, true>>({})
  const [rowErrors, setRowErrors] = React.useState<Record<string, string>>({})
  const setDefault = (m: PaymentMethod) => {
    if (busy(m.id) || m.id === defaultId) return
    setRowErrors((e) => without(e, m.id))
    setSettingDefault((s) => ({ ...s, [m.id]: true }))
    request(
      m.id,
      () => onSetDefault?.(m.id),
      () => {
        setSettingDefault((s) => without(s, m.id))
        announce(labels.billingPanelDefaultChanged(nameOf(m)))
      },
      () => {
        setSettingDefault((s) => without(s, m.id))
        setRowErrors((e) => ({ ...e, [m.id]: labels.billingPanelSetDefaultFailed(nameOf(m)) }))
        announce(labels.billingPanelSetDefaultFailed(nameOf(m)))
      },
    )
  }

  /* Remove: confirm in a destructive dialog that stays open (and shut to Escape) while it runs. */
  const [confirm, setConfirm] = React.useState<PaymentMethod | null>(null)
  const [removing, setRemoving] = React.useState(false)
  const [removeError, setRemoveError] = React.useState(false)
  const busy = (id: string) => settingDefault[id] === true || (removing && confirm?.id === id)
  // What the dialog says, kept while it plays its exit: the card, and whether it was the only one.
  const [asked, setAsked] = React.useState<{ method: PaymentMethod; last: boolean } | null>(null)

  const listRef = React.useRef<HTMLUListElement>(null)
  const addRef = React.useRef<HTMLButtonElement>(null)
  const menuOf = (id?: string) =>
    id ? listRef.current?.querySelector<HTMLElement>(`[data-method-id="${CSS.escape(id)}"] [data-slot="payment-method-menu"]`) : null
  // Where focus goes once the dialog closes: back to the row's menu, or after a removal the
  // neighbouring row's, else Add.
  const focusAfter = React.useRef<{ ids: (string | undefined)[] } | null>(null)
  // "Removed" waits for the dialog to go: said from the page's region, which the dialog hid.
  const removedText = React.useRef<string | null>(null)
  const [focusTick, setFocusTick] = React.useState(0)
  React.useEffect(() => {
    const target = focusAfter.current
    if (!target) return
    focusAfter.current = null
    const el = target.ids.map((id) => menuOf(id)).find(Boolean) ?? addRef.current
    el?.focus({ preventScroll: true })
    // menuOf reads the DOM; the tick is what asks for the move.
  }, [focusTick])

  const closeConfirm = (ids: (string | undefined)[]) => {
    focusAfter.current = { ids }
    setConfirm(null)
    setRemoveError(false)
  }
  const remove = () => {
    const m = confirm
    if (!m || removing) return
    const at = methods.findIndex((x) => x.id === m.id)
    const neighbours = [methods[at + 1]?.id, methods[at - 1]?.id]
    setRemoving(true)
    setRemoveError(false)
    request(
      `remove:${m.id}`,
      () => onRemove?.(m.id),
      () => {
        setRemoving(false)
        removedText.current = labels.billingPanelRemoved(nameOf(m))
        closeConfirm(neighbours)
      },
      () => {
        setRemoving(false)
        setRemoveError(true)
        announce(labels.billingPanelRemoveFailed, 'dialog')
      },
    )
  }
  const errorId = React.useId()

  const expiry = (m: PaymentMethod) => `${twoDigits(m.expMonth)}/${twoDigits(m.expYear % 100)}`
  const others = methods.length > 1

  // The header spans the part's width whatever is under it, so it's what gets measured.
  const headerRef = React.useRef<HTMLDivElement>(null)
  const narrow = useNarrow(headerRef, NARROW_METHODS)

  return (
    <section
      data-slot="payment-methods"
      data-layout={narrow ? 'narrow' : 'wide'}
      aria-labelledby={headingId}
      className={cn('flex flex-col gap-3', className)}
      {...props}
    >
      <div ref={headerRef} className="flex min-h-8 items-center justify-between gap-3">
        <Heading id={headingId} className={headingClass}>
          {title ?? labels.billingPanelPaymentMethods}
        </Heading>
        {onAdd && (
          // Narrow, the text shortens to "Add"; the name stays whole and starts with what is seen.
          <Button ref={addRef} variant="secondary" onClick={onAdd} aria-label={narrow ? labels.billingPanelAdd : undefined} data-slot="payment-method-add">
            <Plus aria-hidden />
            {narrow ? labels.billingPanelAddShort : labels.billingPanelAdd}
          </Button>
        )}
      </div>
      {methods.length === 0 ? (
        <p className="m-0 text-sm text-text-muted">{labels.billingPanelNoMethods}</p>
      ) : (
        <List ref={listRef} variant="card" aria-labelledby={headingId}>
          {methods.map((m, i) => {
            const state = cardExpiry(m, time)
            const isDefault = m.id === defaultId
            const name = nameOf(m)
            const rowBusy = busy(m.id)
            const canSetDefault = onSetDefault && !isDefault
            const removeBlocked = isDefault && others
            const secondary = (
              <>
                {state === 'expired' ? labels.billingPanelExpiredOn(expiry(m)) : labels.billingPanelExpires(expiry(m))}
                {/* A no-break space keeps the dot on the expiry's line when the holder wraps. */}
                {m.holder && `\u00a0· ${m.holder}`}
              </>
            )
            const rowError = rowErrors[m.id] ? <p className="m-0 text-sm text-text-destructive">{rowErrors[m.id]}</p> : null
            const badges =
              isDefault || state !== 'valid' ? (
                <>
                  {isDefault && <Badge tone="brand" size={narrow ? 'sm' : 'lg'}>{labels.billingPanelDefault}</Badge>}
                  {state === 'expiring' && <Badge tone="amber" size={narrow ? 'sm' : 'lg'}>{labels.billingPanelExpiringSoon}</Badge>}
                  {state === 'expired' && <Badge tone="red" size={narrow ? 'sm' : 'lg'}>{labels.billingPanelExpired}</Badge>}
                </>
              ) : null
            return (
              <Item
                key={m.id}
                data-method-id={m.id}
                data-brand={m.brand}
                data-status={state}
                // One neutral glyph for every card; the brand's name in the title carries the brand.
                icon={<CreditCard />}
                title={
                  <>
                    <span aria-hidden>
                      {labels.billingPanelBrand(m.brand)} •••• {m.last4}
                    </span>
                    <span className="sr-only">{name}</span>
                  </>
                }
                // Wide, the expiry is Item's one-line description; narrow, it wraps (in the children).
                description={narrow ? undefined : secondary}
                style={underDivider(i)}
                // Wide, the badges sit on the right; narrow, on a line of their own under the expiry.
                meta={!narrow && badges ? <span className="flex items-center gap-1.5">{badges}</span> : undefined}
                actions={
                  canSetDefault || onRemove ? (
                    <DropdownMenu
                      align="end"
                      className="w-64"
                      // The dialog takes focus from here; the menu doesn't pull it back to ⋯.
                      onCloseAutoFocus={(e) => confirm && e.preventDefault()}
                      trigger={
                        <Button
                          variant="tertiary"
                          iconOnly
                          loading={rowBusy}
                          // Loading only stops a click; the menu opens on pointer down and keys.
                          // While a request runs the menu stays shut, so a second can't race it.
                          onPointerDown={rowBusy ? (e) => e.preventDefault() : undefined}
                          onKeyDown={rowBusy ? (e) => ['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key) && e.preventDefault() : undefined}
                          data-slot="payment-method-menu"
                          aria-label={labels.billingPanelCardActions(name)}
                        >
                          <MoreHoriz aria-hidden />
                        </Button>
                      }
                    >
                      {canSetDefault && (
                        <DropdownMenuItem
                          label={labels.billingPanelSetDefault}
                          disabled={state === 'expired'}
                          description={state === 'expired' ? labels.billingPanelSetDefaultExpired : undefined}
                          onSelect={() => setDefault(m)}
                        />
                      )}
                      {onRemove && (
                        <DropdownMenuItem
                          label={labels.remove}
                          disabled={removeBlocked}
                          description={removeBlocked ? labels.billingPanelRemoveDefaultReason : undefined}
                          onSelect={() => {
                            setRemoveError(false)
                            setConfirm(m)
                            setAsked({ method: m, last: methods.length <= 1 })
                          }}
                          renderLabel={(label) => <span className="text-text-destructive">{label}</span>}
                        />
                      )}
                    </DropdownMenu>
                  ) : undefined
                }
              >
                {/* Only when there is something: Item puts 6px over its children even when they render nothing. */}
                {narrow ? (
                  <>
                    {/* -6px takes back Item's gap over its children: the expiry sits right under the title. */}
                    <p className="m-0 text-sm leading-5 text-text-muted" style={{ marginTop: -6 }}>
                      {secondary}
                    </p>
                    {/* 4px over the badges: the row lands on 84 (more per wrapped line of 20). */}
                    {badges && <span className="mt-1 flex items-center gap-1.5">{badges}</span>}
                    {rowError}
                  </>
                ) : (
                  rowError ?? undefined
                )}
              </Item>
            )
          })}
        </List>
      )}
      <Dialog
        variant="destructive"
        // A destructive confirmation answers with Cancel or Remove only, no ×.
        closeButton={false}
        open={confirm != null}
        onOpenChange={(open) => {
          // Shut while the removal runs: its outcome belongs to this dialog.
          if (!open && !removing && confirm) closeConfirm([confirm.id])
        }}
        onEscapeKeyDown={(e) => removing && e.preventDefault()}
        onInteractOutside={(e) => removing && e.preventDefault()}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          setFocusTick((n) => n + 1)
          const removed = removedText.current
          removedText.current = null
          if (removed) announce(removed)
        }}
        title={asked ? labels.billingPanelRemoveTitle(labels.billingPanelBrand(asked.method.brand), asked.method.last4) : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => !removing && confirm && closeConfirm([confirm.id])} aria-disabled={removing || undefined}>
              {labels.cancel}
            </Button>
            <Button variant="destructive" loading={removing} onClick={remove} aria-describedby={removeError ? errorId : undefined}>
              {labels.remove}
            </Button>
          </>
        }
      >
        <p className="text-body text-text-default">{labels.billingPanelRemoveBody(asked?.last ?? false)}</p>
        {removeError && (
          <p id={errorId} className="m-0 text-sm text-text-destructive">
            {labels.billingPanelRemoveFailed}
          </p>
        )}
        {region('dialog')}
      </Dialog>
      {region('page')}
    </section>
  )
}

/* ---------- Billing history ---------- */

export interface BillingHistoryOwnProps {
  /** Newest first; shown in the order given. */
  invoices: Invoice[]
  /** Download an invoice without `href`. A promise spins its button; done, it shows a check. */
  onDownload?: (invoice: Invoice) => void | Promise<void>
  /** Shows "Retry payment" on failed invoices. A promise spins it. */
  onRetry?: (invoice: Invoice) => void | Promise<void>
  /** Shown while there are no invoices. Default: an EmptyState, "No invoices yet". */
  emptyState?: React.ReactNode
}

export interface BillingHistoryProps extends BillingHistoryOwnProps, Omit<React.ComponentProps<'section'>, 'title'> {
  /** Default "Billing history". */
  title?: React.ReactNode
  /** The heading's level. Default 3. */
  headingLevel?: HeadingLevel
}

/** An ISO day ("2026-12-01") is that day where the reader is, not midnight in London. */
function toDate(value: Date | string): Date {
  if (value instanceof Date) return value
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(value)
}

/** A link to another origin can't download in place (the browser ignores `download`): a new tab. */
const isAbsolute = (href: string) => /^([a-z][a-z\d+.-]*:|\/\/)/i.test(href)

const statusTone: Record<InvoiceStatus, 'green' | 'amber' | 'red' | 'neutral'> = { paid: 'green', open: 'amber', failed: 'red', refunded: 'neutral' }
/** One glyph per status: pending is the clock Tool call uses for it, a refund the undo arrow. */
const statusIcon: Record<InvoiceStatus, typeof Check> = { paid: Check, open: Clock, failed: Xmark, refunded: Undo }

export function BillingHistory({ invoices, onDownload, onRetry, emptyState, title, headingLevel = 3, className, ...props }: BillingHistoryProps) {
  const labels = useLabels()
  const locale = labels.dateLocale
  const headingId = React.useId()
  const Heading = `h${headingLevel}` as 'h3'
  const [announce, region] = useAnnouncer()
  const request = useRequests()

  const dateOf = (inv: Invoice) => dateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' }).format(toDate(inv.date))
  const money = React.useMemo(() => {
    const formats = new Map<string, Intl.NumberFormat>()
    return (amount: number, currency: string) => {
      let f = formats.get(currency)
      if (!f) formats.set(currency, (f = new Intl.NumberFormat(locale, { style: 'currency', currency })))
      return f.format(amount)
    }
  }, [locale])
  const statusLabel = (s: InvoiceStatus) =>
    s === 'paid' ? labels.billingPanelPaid : s === 'open' ? labels.billingPanelOpen : s === 'failed' ? labels.billingPanelFailed : labels.billingPanelRefunded

  /* Downloads and retries: per row, the latest request only. Done shows a check for 2s. */
  const [downloading, setDownloading] = React.useState<Record<string, true>>({})
  const [downloaded, setDownloaded] = React.useState<Record<string, true>>({})
  const [retrying, setRetrying] = React.useState<Record<string, true>>({})
  const timers = React.useRef(new Map<string, ReturnType<typeof setTimeout>>())
  React.useEffect(() => {
    const all = timers.current
    return () => all.forEach(clearTimeout)
  }, [])
  const download = (inv: Invoice) => {
    if (downloading[inv.id]) return
    clearTimeout(timers.current.get(inv.id))
    setDownloaded((d) => without(d, inv.id))
    setDownloading((d) => ({ ...d, [inv.id]: true }))
    request(
      `download:${inv.id}`,
      () => onDownload?.(inv),
      () => {
        setDownloading((d) => without(d, inv.id))
        setDownloaded((d) => ({ ...d, [inv.id]: true }))
        timers.current.set(
          inv.id,
          setTimeout(() => setDownloaded((d) => without(d, inv.id)), 2000),
        )
        announce(labels.billingPanelDownloaded(dateOf(inv)))
      },
      () => {
        setDownloading((d) => without(d, inv.id))
        announce(labels.billingPanelDownloadFailed(dateOf(inv)))
      },
    )
  }
  const retry = (inv: Invoice) => {
    if (retrying[inv.id]) return
    setRetrying((r) => ({ ...r, [inv.id]: true }))
    request(
      `retry:${inv.id}`,
      () => onRetry?.(inv),
      () => setRetrying((r) => without(r, inv.id)),
      () => {
        setRetrying((r) => without(r, inv.id))
        announce(labels.billingPanelRetryFailed(dateOf(inv)))
      },
    )
  }

  // One DOM at a time: the Table, or under NARROW_HISTORY a List (Free's Table has no stacked
  // mode). The header spans the part's width whatever is under it, so it's what gets measured.
  const headerRef = React.useRef<HTMLDivElement>(null)
  const narrow = useNarrow(headerRef, NARROW_HISTORY)

  const retryButton = (inv: Invoice) => {
    if (!onRetry || inv.status !== 'failed') return null
    const pending = retrying[inv.id] === true
    const name = labels.billingPanelRetryInvoice(dateOf(inv))
    if (!narrow)
      return (
        <Button variant="tertiary" loading={pending} onClick={() => retry(inv)} aria-label={name} data-slot="invoice-retry">
          {labels.billingPanelRetry}
        </Button>
      )
    // Narrow, a text link on its own line under the description, on its left edge: nothing
    // beside the amount changes width.
    return (
      <div className="mt-1 flex items-center gap-1.5">
        <Link asChild>
          <button
            type="button"
            onClick={() => !pending && retry(inv)}
            aria-label={name}
            aria-busy={pending || undefined}
            aria-disabled={pending || undefined}
            data-slot="invoice-retry"
          >
            {labels.billingPanelRetry}
          </button>
        </Link>
        {pending && <Spinner size="xs" label={null} />}
      </div>
    )
  }

  const downloadButton = (inv: Invoice) => {
    if (!inv.href && !onDownload) return null
    const done = downloaded[inv.id] === true
    const name = labels.billingPanelDownloadInvoice(dateOf(inv))
    return (
      <Tooltip label={labels.billingPanelDownloadPdf}>
        {inv.href ? (
          <Button asChild variant="tertiary" iconOnly>
            <a
              href={inv.href}
              download
              target={isAbsolute(inv.href) ? '_blank' : undefined}
              rel={isAbsolute(inv.href) ? 'noopener noreferrer' : undefined}
              aria-label={name}
              data-slot="invoice-download"
            >
              <Download aria-hidden />
            </a>
          </Button>
        ) : (
          <Button
            variant="tertiary"
            iconOnly
            loading={downloading[inv.id] === true}
            onClick={() => download(inv)}
            aria-label={name}
            data-slot="invoice-download"
            data-status={done ? 'done' : undefined}
          >
            {done ? <Check aria-hidden className="text-status-green-fg" /> : <Download aria-hidden />}
          </Button>
        )}
      </Tooltip>
    )
  }
  const actions = (inv: Invoice) => (
    <span className="flex items-center gap-1">
      {retryButton(inv)}
      {downloadButton(inv)}
    </span>
  )
  // Narrow rows keep a Download column on every row when any row has one, so amounts line up.
  const downloadColumn = onDownload != null || invoices.some((inv) => inv.href)
  // An icon-only Badge, a 20px square for every status, so the badges line up and the amounts
  // end on one edge. The word is its sr-only text and its Tooltip; the span around it is the
  // focusable trigger (Tooltip writes data-state there, not on the Badge). The sr-only comma
  // after it makes the cell read "Failed, $240.00".
  const statusBadge = (inv: Invoice) => {
    const Icon = statusIcon[inv.status]
    const word = statusLabel(inv.status)
    return (
      <>
        <Tooltip label={word}>
          <span
            tabIndex={0}
            data-slot="invoice-status"
            className="inline-flex shrink-0 rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-focus-ring"
          >
            <Badge tone={statusTone[inv.status]} size="sm" data-status={inv.status} className="size-5 justify-center p-0">
              <Icon aria-hidden />
              <span className="sr-only">{word}</span>
            </Badge>
          </span>
        </Tooltip>
        <span className="sr-only">, </span>
      </>
    )
  }
  const amount = (inv: Invoice, className: string) => (
    <span className="flex min-w-0 items-center gap-2">
      {statusBadge(inv)}
      <span className={className}>{money(inv.amount, inv.currency)}</span>
    </span>
  )

  // Weights are the pixel widths at NARROW_HISTORY; wider, every column grows in proportion.
  const columns: Column<Invoice>[] = [
    { key: 'date', header: labels.billingPanelDate, width: 104, cell: dateOf },
    { key: 'description', header: labels.billingPanelDescription, width: 184 },
    {
      key: 'amount',
      header: labels.billingPanelAmount,
      width: 120,
      align: 'right',
      cell: (inv) => amount(inv, 'truncate tabular-nums'),
    },
    {
      key: 'actions',
      header: <span className="sr-only">{labels.billingPanelActions}</span>,
      width: 168,
      align: 'right',
      cell: actions,
    },
  ]

  return (
    <section
      data-slot="billing-history"
      data-layout={narrow ? 'list' : 'table'}
      aria-labelledby={headingId}
      className={cn('flex flex-col gap-3', className)}
      {...props}
    >
      <div ref={headerRef} className="flex min-h-8 items-center">
        <Heading id={headingId} className={headingClass}>
          {title ?? labels.billingPanelHistory}
        </Heading>
      </div>
      {invoices.length === 0 ? (
        (emptyState ?? (
          <EmptyState
            border="dashed"
            icon={<Page />}
            title={labels.billingPanelEmptyTitle}
            description={labels.billingPanelEmptyDescription}
            className="w-full max-w-full"
          />
        ))
      ) : narrow ? (
        <List variant="card" aria-labelledby={headingId}>
          {invoices.map((inv, i) => (
            // Date, then status and amount (the 20px badge fits the 20px line), then the
            // description: 60px with the divider, as a two-line Item. Retry payment adds a line
            // (84), a wrapped description 20 a line. Download sits in a fixed column, so every
            // amount ends on the same edge.
            <li
              key={inv.id}
              data-invoice-id={inv.id}
              data-status={inv.status}
              className="flex min-w-0 items-center gap-3 px-4 py-2.5"
              style={underDivider(i)}
            >
              <div className="min-w-0 flex-1 text-sm leading-5">
                <div className="flex items-center justify-between gap-3 font-medium text-text-default">
                  <span className="whitespace-nowrap">{dateOf(inv)}</span>
                  {amount(inv, 'whitespace-nowrap tabular-nums')}
                </div>
                {/* The description has the whole width and wraps. */}
                <div className="text-text-muted">{inv.description}</div>
                {retryButton(inv)}
              </div>
              {downloadColumn && <div className="flex w-control-height shrink-0">{downloadButton(inv)}</div>}
            </li>
          ))}
        </List>
      ) : (
        <Table columns={columns} rows={invoices} tableProps={{ 'aria-labelledby': headingId }} />
      )}
      {region()}
    </section>
  )
}

/* ---------- Billing panel ---------- */

export interface BillingPanelProps
  extends PaymentMethodsOwnProps,
    BillingHistoryOwnProps,
    Omit<React.ComponentProps<'section'>, 'title'> {
  /** Default "Billing". */
  title?: React.ReactNode
  /** The heading's level; the parts' headings are one below. Default 2. */
  headingLevel?: 2 | 3
}

/** Payment methods over billing history, under one heading. */
export function BillingPanel({
  methods,
  defaultId,
  onSetDefault,
  onRemove,
  onAdd,
  now,
  invoices,
  onDownload,
  onRetry,
  emptyState,
  title,
  headingLevel = 2,
  className,
  ...props
}: BillingPanelProps) {
  const labels = useLabels()
  const headingId = React.useId()
  const Heading = `h${headingLevel}` as 'h2'
  const partLevel = (headingLevel + 1) as HeadingLevel
  return (
    <section data-slot="billing-panel" aria-labelledby={headingId} className={cn('flex flex-col gap-6', className)} {...props}>
      <Heading id={headingId} className="m-0 text-lg font-medium text-text-default">
        {title ?? labels.billingPanelTitle}
      </Heading>
      <PaymentMethods
        methods={methods}
        defaultId={defaultId}
        onSetDefault={onSetDefault}
        onRemove={onRemove}
        onAdd={onAdd}
        now={now}
        headingLevel={partLevel}
      />
      <BillingHistory invoices={invoices} onDownload={onDownload} onRetry={onRetry} emptyState={emptyState} headingLevel={partLevel} />
    </section>
  )
}
