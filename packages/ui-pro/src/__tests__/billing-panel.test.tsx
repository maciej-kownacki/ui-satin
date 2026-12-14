import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import {
  BillingHistory,
  BillingPanel,
  PaymentMethods,
  cardExpiry,
  type BillingPanelProps,
  type Invoice,
  type PaymentMethod,
} from '../components/billing-panel'

const NOW = new Date(2026, 11, 13)

const METHODS: PaymentMethod[] = [
  { id: 'visa', brand: 'visa', last4: '4242', expMonth: 8, expYear: 2027, holder: 'Maya Chen' },
  { id: 'mc', brand: 'mastercard', last4: '5454', expMonth: 1, expYear: 2027 },
  { id: 'amex', brand: 'amex', last4: '0005', expMonth: 11, expYear: 2026 },
]

const INVOICES: Invoice[] = [
  { id: 'INV-2026-012', date: '2026-12-01', description: 'Team plan, December', amount: 240, currency: 'USD', status: 'open' },
  { id: 'INV-2026-011', date: '2026-11-01', description: 'Team plan, November', amount: 240, currency: 'USD', status: 'failed' },
  { id: 'INV-2026-010', date: '2026-10-01', description: 'Team plan, October', amount: 240, currency: 'USD', status: 'paid' },
  { id: 'INV-2026-009', date: '2026-09-15', description: 'Seat refund', amount: -48, currency: 'USD', status: 'refunded' },
]

/** A promise the test settles by hand. */
function deferred<T = void>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/** The panel with its cards and default kept in state, as an app keeps them. */
function Harness(props: Partial<BillingPanelProps>) {
  const [methods, setMethods] = React.useState(METHODS)
  const [defaultId, setDefaultId] = React.useState('visa')
  return (
    <BillingPanel
      now={NOW}
      methods={methods}
      defaultId={defaultId}
      onSetDefault={(id) => setDefaultId(id)}
      onRemove={(id) => setMethods((m) => m.filter((x) => x.id !== id))}
      onAdd={() => {}}
      invoices={INVOICES}
      onDownload={() => {}}
      {...props}
    />
  )
}

const cards = () => within(screen.getByRole('list', { name: 'Payment methods' })).getAllByRole('listitem')
const menu = (card: string) => screen.getByRole('button', { name: `Actions for ${card}` })
const status = () =>
  screen
    .getAllByRole('status')
    .map((s) => s.textContent)
    .join(' | ')

describe('cardExpiry', () => {
  it('is good through the last day of the month, expiring 60 days before, expired after', () => {
    const card = { expMonth: 1, expYear: 2027 }
    expect(cardExpiry(card, new Date(2026, 10, 1))).toBe('valid')
    expect(cardExpiry(card, new Date(2026, 11, 13))).toBe('expiring')
    expect(cardExpiry(card, new Date(2027, 0, 31, 23, 59))).toBe('expiring')
    expect(cardExpiry(card, new Date(2027, 1, 1))).toBe('expired')
    // December rolls into the next year.
    expect(cardExpiry({ expMonth: 12, expYear: 2026 }, new Date(2026, 11, 31))).toBe('expiring')
    expect(cardExpiry({ expMonth: 12, expYear: 2026 }, new Date(2027, 0, 1).getTime())).toBe('expired')
  })
})

describe('PaymentMethods', () => {
  it('lists the cards with masked numbers, expiry and badges', () => {
    renderWithSatin(<Harness />)
    expect(screen.getByRole('heading', { level: 2, name: 'Billing' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: 'Payment methods' })).toBeTruthy()
    const rows = cards()
    expect(rows).toHaveLength(3)
    // Bullets are hidden; the reader hears "ending in".
    expect(within(rows[0]).getByText('Visa ending in 4242')).toBeTruthy()
    expect(within(rows[0]).getByText(/•••• 4242/).closest('[aria-hidden]')).toBeTruthy()
    expect(rows[0].textContent).toContain('Expires 08/27\u00a0· Maya Chen')
    expect(rows[0].textContent).toContain('Default')
    expect(rows[1].textContent).toContain('Expiring soon')
    expect(rows[2].textContent).toContain('Expired 11/26')
    expect(within(rows[2]).getByText('Expired')).toBeTruthy()
    expect(rows.map((r) => r.getAttribute('data-status'))).toEqual(['valid', 'expiring', 'expired'])
  })

  it('sets a card as default without moving the badge until defaultId changes', async () => {
    const work = deferred()
    const onSetDefault = vi.fn(() => work.promise)
    const { user } = renderWithSatin(<Harness onSetDefault={onSetDefault} />)
    await user.click(menu('Mastercard ending in 5454'))
    await user.click(screen.getByRole('menuitem', { name: 'Set as default' }))
    expect(onSetDefault).toHaveBeenCalledWith('mc')
    expect(menu('Mastercard ending in 5454').getAttribute('aria-busy')).toBe('true')
    expect(cards()[1].textContent).not.toContain('Default')
    // Busy: the menu stays shut.
    await user.click(menu('Mastercard ending in 5454'))
    expect(screen.queryByRole('menu')).toBeNull()
    await act(async () => work.resolve())
    expect(status()).toContain('Mastercard ending in 5454 is now the default')
    expect(menu('Mastercard ending in 5454').getAttribute('aria-busy')).toBeNull()
  })

  it('moves the badge once the app moves defaultId', async () => {
    const { user } = renderWithSatin(<Harness />)
    await user.click(menu('Mastercard ending in 5454'))
    await user.click(screen.getByRole('menuitem', { name: 'Set as default' }))
    expect(cards()[1].textContent).toContain('Default')
    expect(cards()[0].textContent).not.toContain('Default')
  })

  it('says so under the row when setting the default fails', async () => {
    const work = deferred()
    const { user } = renderWithSatin(<Harness onSetDefault={() => work.promise} />)
    await user.click(menu('Mastercard ending in 5454'))
    await user.click(screen.getByRole('menuitem', { name: 'Set as default' }))
    await act(async () => work.reject(new Error('declined')))
    expect(cards()[1].textContent).toContain('Couldn’t make Mastercard ending in 5454 the default. Try again.')
    expect(status()).toContain('Couldn’t make Mastercard ending in 5454 the default')
  })

  it('keeps each row’s own outcome when requests settle out of order', async () => {
    const methods: PaymentMethod[] = [...METHODS, { id: 'visa2', brand: 'visa', last4: '1881', expMonth: 3, expYear: 2029 }]
    const work: Record<string, ReturnType<typeof deferred<void>>> = { mc: deferred(), visa2: deferred() }
    const { user } = renderWithSatin(<PaymentMethods now={NOW} methods={methods} defaultId="visa" onSetDefault={(id) => work[id].promise} />)
    await user.click(menu('Mastercard ending in 5454'))
    await user.click(screen.getByRole('menuitem', { name: 'Set as default' }))
    await user.click(menu('Visa ending in 1881'))
    await user.click(screen.getByRole('menuitem', { name: 'Set as default' }))
    await act(async () => work.visa2.resolve())
    expect(menu('Visa ending in 1881').getAttribute('aria-busy')).toBeNull()
    expect(menu('Mastercard ending in 5454').getAttribute('aria-busy')).toBe('true')
    await act(async () => work.mc.reject(new Error('declined')))
    expect(menu('Mastercard ending in 5454').getAttribute('aria-busy')).toBeNull()
    expect(within(cards()[1]).getByText(/Couldn’t make Mastercard/)).toBeTruthy()
    expect(within(cards()[3]).queryByText(/Couldn’t make/)).toBeNull()
    expect(status()).toContain('Couldn’t make Mastercard ending in 5454 the default')
  })

  it('drops a settle that comes back after the component is gone', async () => {
    const work = deferred()
    const { user, unmount } = renderWithSatin(<Harness onSetDefault={() => work.promise} />)
    await user.click(menu('Mastercard ending in 5454'))
    await user.click(screen.getByRole('menuitem', { name: 'Set as default' }))
    unmount()
    await act(async () => work.reject(new Error('late')))
  })

  it('explains why the default card can’t be removed and an expired one can’t be default', async () => {
    const { user } = renderWithSatin(<Harness />)
    await user.click(menu('Visa ending in 4242'))
    const remove = screen.getByRole('menuitem', { name: /Remove/ })
    expect(remove.getAttribute('aria-disabled')).toBe('true')
    expect(remove.textContent).toContain('Make another card the default first')
    expect(screen.queryByRole('menuitem', { name: /Set as default/ })).toBeNull()
    await user.keyboard('{Escape}')
    await user.click(menu('Amex ending in 0005'))
    const setDefault = screen.getByRole('menuitem', { name: /Set as default/ })
    expect(setDefault.getAttribute('aria-disabled')).toBe('true')
    expect(setDefault.textContent).toContain('This card has expired')
  })

  it('removes a card after a destructive confirmation and focuses the next row', async () => {
    const { user } = renderWithSatin(<Harness />)
    await user.click(menu('Mastercard ending in 5454'))
    await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove Mastercard ending 5454?' })
    // A destructive confirmation: Cancel or Remove, no ×.
    expect(within(dialog).queryByRole('button', { name: 'Close' })).toBeNull()
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(cards()).toHaveLength(2)
    expect(status()).toContain('Mastercard ending in 5454 removed')
    await waitFor(() => expect(document.activeElement).toBe(menu('Amex ending in 0005')))
  })

  it('focuses the row before when the last row goes', async () => {
    const { user } = renderWithSatin(<Harness />)
    await user.click(menu('Amex ending in 0005'))
    await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(document.activeElement).toBe(menu('Mastercard ending in 5454')))
  })

  it('removes the sole card and focuses Add', async () => {
    function One() {
      const [methods, setMethods] = React.useState([METHODS[0]])
      return <PaymentMethods now={NOW} methods={methods} defaultId="visa" onRemove={(id) => setMethods((m) => m.filter((x) => x.id !== id))} onAdd={() => {}} />
    }
    const { user } = renderWithSatin(<One />)
    await user.click(menu('Visa ending in 4242'))
    const remove = screen.getByRole('menuitem', { name: 'Remove' })
    expect(remove.getAttribute('aria-disabled')).toBeNull()
    await user.click(remove)
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('This is your only payment method')
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add payment method' })))
    expect(screen.getByText('No payment methods yet.')).toBeTruthy()
  })

  it('keeps the dialog open, shut to Escape, while removing, and says so when it fails', async () => {
    const work = deferred()
    const { user } = renderWithSatin(<Harness onRemove={() => work.promise} />)
    await user.click(menu('Mastercard ending in 5454'))
    await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }))
    expect(within(dialog).getByRole('button', { name: 'Remove' }).getAttribute('aria-busy')).toBe('true')
    await user.keyboard('{Escape}')
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    // The page behind the modal dialog is hidden from the accessibility tree.
    expect(screen.getByRole('button', { name: 'Actions for Mastercard ending in 5454', hidden: true }).getAttribute('aria-busy')).toBe('true')
    await act(async () => work.reject(new Error('no')))
    expect(within(dialog).getByText('Couldn’t remove the card. Try again.', { selector: 'p' })).toBeTruthy()
    expect(document.querySelectorAll('[data-method-id]')).toHaveLength(3)
    // Cancel now closes it, and focus goes back to the card's menu.
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(menu('Mastercard ending in 5454')))
  })

  it('puts badges under the expiry and shortens Add when narrow', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
    renderWithSatin(<Harness />)
    expect(document.querySelector('[data-slot="payment-methods"]')?.getAttribute('data-layout')).toBe('narrow')
    const add = screen.getByRole('button', { name: 'Add payment method' })
    expect(add.textContent).toBe('Add')
    const rows = cards()
    // Name and number stay whole on the first line; badges are the third.
    expect(within(rows[0]).getByText(/•••• 4242/).textContent).toBe('Visa •••• 4242')
    expect(within(rows[1]).getByText('Expiring soon').closest('.mt-1')).toBeTruthy()
    // The expiry and holder wrap rather than cut off, the dot kept on the expiry's line.
    const expiry = within(rows[0]).getByText(/Expires 08\/27/)
    expect(expiry.textContent).toBe('Expires 08/27\u00a0· Maya Chen')
    expect(expiry.classList.contains('truncate')).toBe(false)
    vi.restoreAllMocks()
  })

  it('keeps every row on whole pixels: no empty gap under the text, the divider inside the row', () => {
    renderWithSatin(<Harness />)
    const rows = cards()
    // Wide, nothing under the expiry: Item's 6px gap over its children isn't drawn.
    for (const row of rows) expect(row.querySelector('.mt-1\\.5')).toBeNull()
    expect(rows[0].style.paddingTop).toBe('')
    expect(rows[1].style.paddingTop).toBe('calc(10px - var(--border-width-default))')
  })

  it('reads out a failed removal inside the dialog, and the removal once it has gone', async () => {
    const work = deferred()
    const { user } = renderWithSatin(<Harness onRemove={() => work.promise} />)
    await user.click(menu('Mastercard ending in 5454'))
    await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }))
    await act(async () => work.reject(new Error('no')))
    // The modal hides the page, so the dialog's own region speaks.
    expect(within(dialog).getByRole('status').textContent).toBe('Couldn’t remove the card. Try again.')
    const page = () => [...document.querySelectorAll('[data-slot="payment-methods"] > [role="status"]')].map((el) => el.textContent).join('')
    expect(page()).toBe('')
  })

  it('says "removed" from the page once the dialog has gone', async () => {
    const work = deferred()
    const { user } = renderWithSatin(<Harness onRemove={() => work.promise} />)
    await user.click(menu('Mastercard ending in 5454'))
    await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }))
    await act(async () => work.resolve())
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    const page = document.querySelector('[data-slot="payment-methods"] > [role="status"]')!
    await waitFor(() => expect(page.textContent).toBe('Mastercard ending in 5454 removed'))
  })

  it('shows one neutral card glyph and keeps the brand on the row', () => {
    renderWithSatin(<Harness />)
    const rows = cards()
    expect(rows.map((r) => r.getAttribute('data-brand'))).toEqual(['visa', 'mastercard', 'amex'])
    expect(rows.map((r) => r.querySelector('[data-slot="item-icon"] svg')?.outerHTML)).toEqual(Array(3).fill(rows[0].querySelector('[data-slot="item-icon"] svg')?.outerHTML))
  })

  it('takes its words from labels', async () => {
    const { user } = renderWithSatin(<Harness />, {
      labels: {
        billingPanelPaymentMethods: 'Metody płatności',
        billingPanelDefault: 'Domyślna',
        billingPanelCardActions: (card: string) => `Akcje: ${card}`,
        billingPanelEndingIn: (last4: string) => `z końcówką ${last4}`,
        billingPanelRemoveTitle: (brand: string, last4: string) => `Usunąć ${brand} ${last4}?`,
        remove: 'Usuń',
      },
    })
    expect(screen.getByRole('heading', { name: 'Metody płatności' })).toBeTruthy()
    expect(screen.getByText('Domyślna')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Akcje: Mastercard z końcówką 5454' }))
    await user.click(screen.getByRole('menuitem', { name: 'Usuń' }))
    expect(await screen.findByRole('alertdialog', { name: 'Usunąć Mastercard 5454?' })).toBeTruthy()
  })
})

describe('BillingHistory', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows invoices in a table with dates, and the status as an icon badge before the amount', () => {
    renderWithSatin(<BillingHistory invoices={INVOICES} onDownload={() => {}} />)
    const table = screen.getByRole('table', { name: 'Billing history' })
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Date', 'Description', 'Amount', 'Actions'])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows[0].textContent).toContain('Dec 1, 2026')
    // The amount cell reads the status first: "Open, $240.00".
    const amountCell = (row: HTMLElement) => within(row).getAllByRole('cell')[2].textContent
    expect(amountCell(rows[0])).toBe('Open, $240.00')
    expect(amountCell(rows[1])).toBe('Failed, $240.00')
    expect(amountCell(rows[2])).toBe('Paid, $240.00')
    expect(amountCell(rows[3])).toBe('Refunded, -$48.00')
    for (const [i, inv] of INVOICES.entries()) {
      const trigger = rows[i].querySelector<HTMLElement>('[data-slot="invoice-status"]')!
      const badge = trigger.querySelector<HTMLElement>('[data-slot="badge"]')!
      // Focusable, an icon (hidden) and the word as sr-only text, one width for every status.
      expect(trigger.tabIndex).toBe(0)
      expect(badge.getAttribute('data-status')).toBe(inv.status)
      expect(badge.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
      expect(badge.querySelector('.sr-only')?.textContent).toBe(['Open', 'Failed', 'Paid', 'Refunded'][i])
      expect(badge.classList.contains('size-5')).toBe(true)
      // The badge comes right before the number in the same flex group.
      expect(trigger.parentElement?.lastElementChild?.textContent).toBe(i === 3 ? '-$48.00' : '$240.00')
    }
    expect(rows[0].querySelector('[data-tone]')?.getAttribute('data-tone')).toBe('amber')
    expect(rows[1].querySelector('[data-tone]')?.getAttribute('data-tone')).toBe('red')
    expect(rows[2].querySelector('[data-tone]')?.getAttribute('data-tone')).toBe('green')
    expect(rows[3].querySelector('[data-tone]')?.getAttribute('data-tone')).toBe('neutral')
  })

  it('says the status in a Tooltip on keyboard focus', async () => {
    const { user } = renderWithSatin(<BillingHistory invoices={INVOICES} />)
    await user.tab()
    const trigger = document.activeElement as HTMLElement
    expect(trigger.getAttribute('data-slot')).toBe('invoice-status')
    expect((await screen.findByRole('tooltip')).textContent).toBe('Open')
    await user.tab()
    await waitFor(() => expect(screen.getByRole('tooltip').textContent).toBe('Failed'))
  })

  it('downloads with a pending button, then a check and a status line', async () => {
    const work = deferred()
    const onDownload = vi.fn(() => work.promise)
    const { user } = renderWithSatin(<BillingHistory invoices={INVOICES} onDownload={onDownload} />)
    const button = screen.getByRole('button', { name: 'Download invoice Dec 1, 2026' })
    await user.click(button)
    expect(onDownload).toHaveBeenCalledWith(INVOICES[0])
    expect(button.getAttribute('aria-busy')).toBe('true')
    await user.click(button)
    expect(onDownload).toHaveBeenCalledTimes(1)
    await act(async () => work.resolve())
    expect(button.getAttribute('data-status')).toBe('done')
    expect(status()).toContain('Invoice Dec 1, 2026 downloaded')
  })

  it('says so when a download fails', async () => {
    const { user } = renderWithSatin(<BillingHistory invoices={INVOICES} onDownload={() => Promise.reject(new Error('no'))} />)
    await user.click(screen.getByRole('button', { name: 'Download invoice Nov 1, 2026' }))
    await waitFor(() => expect(status()).toContain('Couldn’t download invoice Nov 1, 2026'))
  })

  it('makes Download a link with href, a new tab for another origin', () => {
    renderWithSatin(
      <BillingHistory
        invoices={[
          { ...INVOICES[0], href: '/invoices/012.pdf' },
          { ...INVOICES[1], href: 'https://files.example.com/011.pdf' },
        ]}
      />,
    )
    const local = screen.getByRole('link', { name: 'Download invoice Dec 1, 2026' })
    expect(local.hasAttribute('download')).toBe(true)
    expect(local.getAttribute('target')).toBeNull()
    const remote = screen.getByRole('link', { name: 'Download invoice Nov 1, 2026' })
    expect(remote.getAttribute('target')).toBe('_blank')
    expect(remote.getAttribute('rel')).toContain('noopener')
  })

  it('offers Retry payment on a failed invoice only', async () => {
    const onRetry = vi.fn()
    const { user } = renderWithSatin(<BillingHistory invoices={INVOICES} onRetry={onRetry} />)
    expect(screen.getAllByRole('button', { name: /Retry payment/ })).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Retry payment for invoice Nov 1, 2026' }))
    expect(onRetry).toHaveBeenCalledWith(INVOICES[1])
  })

  it('shows the empty state without invoices', () => {
    renderWithSatin(<BillingHistory invoices={[]} />)
    expect(screen.getByText('No invoices yet')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('is a table from 576px wide', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(576)
    renderWithSatin(<BillingHistory invoices={INVOICES} onDownload={() => {}} />)
    expect(screen.getByRole('table', { name: 'Billing history' })).toBeTruthy()
  })

  it('is a list of invoices under 576px wide', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(575)
    const onRetry = vi.fn()
    const { user } = renderWithSatin(<BillingHistory invoices={INVOICES} onDownload={() => {}} onRetry={onRetry} />)
    expect(screen.queryByRole('table')).toBeNull()
    const items = within(screen.getByRole('list', { name: 'Billing history' })).getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(items[1].textContent).toContain('Nov 1, 2026')
    expect(items[1].textContent).toContain('Team plan, November')
    // Line 1: date, then status badge and amount on the right; line 2: the description.
    const [line1, line2] = items[1].firstElementChild!.children
    expect(line1.firstElementChild?.textContent).toBe('Nov 1, 2026')
    expect(line1.lastElementChild?.textContent).toBe('Failed, $240.00')
    expect(line1.querySelector('[data-slot="invoice-status"]')?.getAttribute('tabindex')).toBe('0')
    expect(line2.textContent).toBe('Team plan, November')
    // The description wraps rather than cuts off; the divider sits inside the row's 60px.
    expect(within(items[1]).getByText('Team plan, November').classList.contains('truncate')).toBe(false)
    expect(items[0].style.paddingTop).toBe('')
    expect(items[1].style.paddingTop).toBe('calc(10px - var(--border-width-default))')
    // Every row has its Download in the same fixed column, so the amounts end on one edge;
    // Retry payment is under the description, not beside the amount.
    for (const item of items) expect(item.lastElementChild?.querySelector('[data-slot="invoice-download"]')).toBeTruthy()
    const retry = within(items[1]).getByRole('button', { name: 'Retry payment for invoice Nov 1, 2026' })
    expect(items[1].lastElementChild?.contains(retry)).toBe(false)
    await user.click(retry)
    expect(onRetry).toHaveBeenCalledWith(INVOICES[1])
    await user.click(within(items[0]).getByRole('button', { name: 'Download invoice Dec 1, 2026' }))
    expect(status()).toContain('Invoice Dec 1, 2026 downloaded')
    await expectNoAxeViolations()
  })
})

describe('axe', () => {
  it.each(['light', 'dark'] as const)('has no violations in %s', async (theme) => {
    renderWithSatin(<Harness onRetry={() => {}} />, { theme })
    await expectNoAxeViolations()
  })

  it.each(['light', 'dark'] as const)('has no violations with the remove dialog open in %s', async (theme) => {
    const { user } = renderWithSatin(<Harness />, { theme })
    await user.click(menu('Mastercard ending in 5454'))
    await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
    await screen.findByRole('alertdialog')
    await expectNoAxeViolations()
  })
})
