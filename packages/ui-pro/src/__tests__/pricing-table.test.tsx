import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { PricingTable, type PricingComparisonGroup, type PricingPlan, type PricingTableProps } from '../components/pricing-table'

const PLANS: PricingPlan[] = [
  { id: 'starter', name: 'Starter', description: 'For trying it out', price: { monthly: 0, annual: 0 }, features: ['3 projects'] },
  { id: 'pro', name: 'Pro', price: { monthly: 20, annual: 16 }, recommended: true, basePlan: 'starter', features: ['Unlimited projects'] },
  { id: 'team', name: 'Team', price: { monthly: 15, annual: 12 }, perSeat: true, minSeats: 3, maxSeats: 50, basePlan: 'pro' },
  { id: 'enterprise', name: 'Enterprise', price: null },
]

const COMPARISON: PricingComparisonGroup[] = [
  {
    label: 'Security',
    rows: [
      { label: 'Single sign-on', tooltip: 'Sign in with your company account', values: { starter: false, pro: false, team: true, enterprise: true } },
      { label: 'Audit log', values: { team: '90 days', enterprise: 'Unlimited' } },
    ],
  },
]

const card = (name: string) => screen.getByRole('group', { name: new RegExp(`^${name}`) })
const setup = (props: Partial<PricingTableProps> = {}) => renderWithSatin(<PricingTable plans={PLANS} {...props} />)

describe('PricingTable', () => {
  it('switches billing: prices, their spoken text and the billed line follow', async () => {
    const onBillingChange = vi.fn()
    const { user } = setup({ onBillingChange })
    const pro = card('Pro')
    expect(within(pro).getByText('$20 per month')).toBeTruthy()
    expect(within(pro).getByText('Billed monthly')).toBeTruthy()
    await user.click(screen.getByRole('radio', { name: 'Annual 20% OFF' }))
    expect(onBillingChange).toHaveBeenCalledWith('annual')
    expect(within(pro).getByText('$16 per month')).toBeTruthy()
    expect(within(pro).getByText('Billed yearly, $192')).toBeTruthy()
    expect(within(card('Starter')).getByText('Free forever')).toBeTruthy()
    // The rolling digits are hidden; the spoken price is the sr-only text.
    expect(pro.querySelector('[data-slot="rolling-number"]')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('works out the savings badge: one percent, "up to", or none', () => {
    const { unmount } = setup()
    expect(screen.getByText('20% OFF')).toBeTruthy()
    unmount()
    const mixed = renderWithSatin(<PricingTable plans={[...PLANS, { id: 'max', name: 'Max', price: { monthly: 40, annual: 30 } }]} />)
    expect(screen.getByText('Up to 25% OFF')).toBeTruthy()
    mixed.unmount()
    renderWithSatin(<PricingTable plans={[{ id: 'a', name: 'A', price: { monthly: 10, annual: 10 } }]} />)
    expect(screen.queryByText(/OFF$/)).toBeNull()
  })

  it('labels the buttons by the current plan and its billing', async () => {
    const onSelect = vi.fn()
    const { user } = setup({ currentPlan: 'pro', currentBilling: 'monthly', onSelect })
    // aria-disabled, not disabled: it stays in the tab order and does nothing.
    const current = within(card('Pro')).getByRole('button', { name: 'Current plan' }) as HTMLButtonElement
    expect(current.disabled).toBe(false)
    expect(current.getAttribute('aria-disabled')).toBe('true')
    await user.click(current)
    expect(onSelect).not.toHaveBeenCalled()
    expect(within(card('Pro')).getByText('Current plan', { selector: '[data-slot="badge"]' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Downgrade to Starter' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Upgrade to Team' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Contact sales' })).toBeTruthy()
    // A monthly customer looking at annual prices is offered the switch.
    await user.click(screen.getByRole('radio', { name: 'Annual 20% OFF' }))
    await user.click(within(card('Pro')).getByRole('button', { name: 'Switch to annual' }))
    expect(onSelect).toHaveBeenCalledWith('pro', { billing: 'annual' })
  })

  it('says Choose with no current plan, and takes a plan\'s own cta', () => {
    setup({ plans: [PLANS[0], { ...PLANS[1], cta: 'Start a trial' }] })
    expect(screen.getByRole('button', { name: 'Choose Starter' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Start a trial' })).toBeTruthy()
  })

  it('holds seats inside the plan limits and totals them', async () => {
    const onSeatsChange = vi.fn()
    const onSelect = vi.fn()
    const { user } = setup({ defaultSeats: 1, onSeatsChange, onSelect })
    const team = card('Team')
    const field = within(team).getByRole('spinbutton', { name: 'Seats' })
    // 1 seat is below Team's 3.
    expect(field.getAttribute('aria-valuenow')).toBe('3')
    expect(field.getAttribute('aria-valuemin')).toBe('3')
    expect(field.getAttribute('aria-valuemax')).toBe('50')
    // No visible label or range: "seats" after the field, the range in its description.
    expect(within(team).queryByText('Seats')).toBeNull()
    expect(within(team).getByText('seats').getAttribute('aria-hidden')).toBe('true')
    expect(document.getElementById(field.getAttribute('aria-describedby')!.split(' ')[0])!.textContent).toBe('3–50 seats')
    expect(within(team).getByText('$45 a month for 3 seats')).toBeTruthy()
    expect(within(team).getByText('$15 per seat per month')).toBeTruthy()
    field.focus()
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(onSeatsChange).toHaveBeenLastCalledWith(5)
    expect(within(team).getByText('$75 a month for 5 seats')).toBeTruthy()
    await user.keyboard('{End}')
    expect(field.getAttribute('aria-valuenow')).toBe('50')
    await user.click(screen.getByRole('radio', { name: 'Annual 20% OFF' }))
    expect(within(team).getByText('Billed yearly, $7,200 for 50 seats')).toBeTruthy()
    await user.click(within(team).getByRole('button', { name: 'Choose Team' }))
    expect(onSelect).toHaveBeenCalledWith('team', { billing: 'annual', seats: 50 })
  })

  it('reads the edited card\'s new total from one status region, again for the same words', async () => {
    const { user } = setup({
      plans: [...PLANS, { id: 'max', name: 'Max', price: { monthly: 30, annual: 24 }, perSeat: true }],
      defaultSeats: 5,
    })
    // The totals are plain text; one region speaks for every per-seat card.
    expect(document.querySelectorAll('[aria-live]:not([role=status])').length).toBe(0)
    const status = screen.getByRole('status')
    const field = within(card('Team')).getByRole('spinbutton', { name: 'Seats' })
    field.focus()
    await user.keyboard('{ArrowUp}')
    expect(status.textContent).toBe('$90 a month for 6 seats')
    const first = status.firstElementChild
    await user.keyboard('{ArrowDown}{ArrowUp}')
    expect(status.textContent).toBe('$90 a month for 6 seats')
    // A new node each time, so a screen reader reads the same words again.
    expect(status.firstElementChild).not.toBe(first)
  })

  it('shows the highlights, with "Everything in …, plus"', () => {
    setup()
    expect(within(card('Team')).getByText('Everything in Pro, plus')).toBeTruthy()
    expect(within(card('Pro')).getByRole('listitem').textContent).toBe('Unlimited projects')
  })

  it('formats prices in the currency given, or with formatPrice', () => {
    const { unmount } = setup({ currency: 'EUR' })
    expect(within(card('Pro')).getByText('€20 per month')).toBeTruthy()
    unmount()
    setup({ formatPrice: (n, c) => `${n} ${c}`, currency: 'PLN' })
    expect(within(card('Pro')).getByText('20 PLN per month')).toBeTruthy()
  })

  it('opens the comparison as a table with headers and text for checks and dashes', async () => {
    const { user } = setup({ comparison: COMPARISON, stickyOffset: 56 })
    const toggle = screen.getByRole('button', { name: 'Compare all features' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('table')).toBeNull()
    await user.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    const table = screen.getByRole('table', { name: 'Compare all features' })
    expect(toggle.getAttribute('aria-controls')).toBe(table.id)
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Feature', 'Starter', 'Pro', 'Team', 'Enterprise'])
    expect(within(table).getByRole('rowheader', { name: 'Security' }).getAttribute('scope')).toBe('rowgroup')
    const sso = within(table).getByRole('row', { name: /Single sign-on/ })
    expect(within(sso).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Not included', 'Not included', 'Included', 'Included'])
    const audit = within(table).getByRole('row', { name: /Audit log/ })
    expect(within(audit).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Not included', 'Not included', '90 days', 'Unlimited'])
    // The term with a tooltip is a button that shows it on focus.
    const term = within(table).getByRole('button', { name: 'Single sign-on' })
    term.focus()
    expect((await screen.findAllByText('Sign in with your company account')).length).toBeGreaterThan(0)
    // The plan header sticks under the app's header.
    expect(within(table).getAllByRole('columnheader').every((h) => h.style.top === '56px')).toBe(true)
    await user.click(toggle)
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('keeps a term\'s tooltip open while focus scrolls it into view, and closes it on blur', async () => {
    const { user } = setup({ comparison: COMPARISON, defaultComparisonOpen: true })
    await user.tab()
    const term = screen.getByRole('button', { name: 'Single sign-on' })
    act(() => term.focus())
    expect((await screen.findAllByText('Sign in with your company account')).length).toBeGreaterThan(0)
    // Radix closes a tooltip when anything around its trigger scrolls; focus keeps this one.
    fireEvent.scroll(document)
    await act(async () => {})
    expect(screen.queryAllByText('Sign in with your company account').length).toBeGreaterThan(0)
    act(() => term.blur())
    await act(async () => {})
    expect(screen.queryAllByText('Sign in with your company account').length).toBe(0)
  })

  describe('narrow', () => {
    afterEach(() => vi.restoreAllMocks())

    it('shows one plan at a time under 480px, picked above the table', async () => {
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(360)
      const { user } = setup({ comparison: COMPARISON, stickyOffset: 48 })
      await user.click(screen.getByRole('button', { name: 'Compare all features' }))
      const table = screen.getByRole('table', { name: 'Compare all features' })
      // The recommended plan first, as a two-column table: feature, value.
      expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Feature', 'Pro'])
      expect(within(table).getAllByRole('columnheader').every((h) => h.style.top === '48px')).toBe(true)
      expect(within(within(table).getByRole('row', { name: /Single sign-on/ })).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Not included'])
      expect(within(table).getByRole('button', { name: 'Single sign-on' })).toBeTruthy()
      await user.click(screen.getByRole('combobox', { name: 'Plan' }))
      await user.click(await screen.findByRole('option', { name: 'Team' }))
      expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Feature', 'Team'])
      expect(within(within(table).getByRole('row', { name: /Audit log/ })).getAllByRole('cell').map((c) => c.textContent)).toEqual(['90 days'])
      await expectNoAxeViolations()
    })

    it('keeps every plan side by side from 480px', async () => {
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
      const { user } = setup({ comparison: COMPARISON })
      await user.click(screen.getByRole('button', { name: 'Compare all features' }))
      expect(screen.queryByRole('combobox', { name: 'Plan' })).toBeNull()
      expect(screen.getAllByRole('columnheader')).toHaveLength(5)
    })
  })

  it('takes its words from labels', () => {
    renderWithSatin(<PricingTable plans={PLANS} currentPlan="starter" />, {
      labels: { pricingTableAnnual: 'Rocznie', pricingTableUpgrade: (plan: string) => `Przejdź na ${plan}`, pricingTableCurrent: 'Twój plan' },
    })
    expect(screen.getByRole('radio', { name: 'Rocznie 20% OFF' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Przejdź na Pro' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Twój plan' })).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<PricingTable plans={PLANS} currentPlan="starter" currentBilling="monthly" comparison={COMPARISON} defaultComparisonOpen />, { theme })
    await expectNoAxeViolations()
  })
})
