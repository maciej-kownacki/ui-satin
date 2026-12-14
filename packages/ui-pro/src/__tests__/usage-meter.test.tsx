import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { UsageMeter, UsageMeterGroup, usageRatio, usageStatus } from '../components/usage-meter'

const NOW = new Date(2026, 11, 13)
const RESETS = new Date(2027, 0, 1)

const meter = (name: string) => screen.getByRole('group', { name })
const status = (name: string) => meter(name).getAttribute('data-status')

describe('usageStatus', () => {
  it('steps from healthy to nearing, reached and over', () => {
    expect(usageStatus(12, 50)).toBe('healthy')
    expect(usageStatus(8, 10)).toBe('nearing')
    expect(usageStatus(20, 20)).toBe('reached')
    expect(usageStatus(23, 20)).toBe('over')
    expect(usageStatus(5, null)).toBe('unlimited')
    expect(usageStatus(0, 0)).toBe('healthy')
    expect(usageStatus(1, 0)).toBe('over')
    expect(usageStatus(7, 10, { warn: 0.5, over: 0.9 })).toBe('nearing')
    expect(usageStatus(9, 10, { warn: 0.5, over: 0.9 })).toBe('reached')
    expect(usageRatio(1, 0)).toBe(Infinity)
  })
})

describe('UsageMeter', () => {
  it('reads a healthy row: amount, percent, reset date, a named bar and no action', () => {
    renderWithSatin(
      <UsageMeter label="Storage" used={12.4} limit={50} format={(n) => `${n} GB`} resetsAt={RESETS} now={NOW} action={<button>Upgrade</button>} />,
    )
    expect(status('Storage')).toBe('healthy')
    expect(screen.getByText('12.4 GB of 50 GB')).toBeTruthy()
    expect(screen.getByText('25% used · Resets Jan 1')).toBeTruthy()
    const bar = screen.getByRole('progressbar', { name: 'Storage' })
    expect(bar.getAttribute('aria-valuenow')).toBe('12.4')
    expect(bar.getAttribute('aria-valuemax')).toBe('50')
    expect(bar.getAttribute('aria-valuetext')).toBe('25% of Storage used, 12.4 GB of 50 GB, resets Jan 1')
    // Healthy rows stay quiet: the action waits for nearing.
    expect(screen.queryByRole('button', { name: 'Upgrade' })).toBeNull()
  })

  it('marks nearing in words and amber, and shows the action', () => {
    renderWithSatin(<UsageMeter label="Seats" used={18} limit={20} unit="seats" action={<button>Add seats</button>} />)
    expect(status('Seats')).toBe('nearing')
    expect(within(meter('Seats')).getByText('Nearing limit', { selector: '[data-slot="badge"]' }).getAttribute('data-tone')).toBe('amber')
    expect(screen.getByText('18 of 20 seats')).toBeTruthy()
    expect(screen.getByText('90% used')).toBeTruthy()
    expect(screen.getByRole('progressbar').closest('[data-slot="progress"]')?.getAttribute('data-tone')).toBe('amber')
    expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toBe('90% of Seats used, 18 of 20 seats, Nearing limit')
    expect(screen.getByRole('button', { name: 'Add seats' })).toBeTruthy()
  })

  it('reads the limit reached, and over it from the real amount, not the clamped one', () => {
    const { rerender } = renderWithSatin(<UsageMeter label="Monthly runs" used={1000} limit={1000} unit="runs" />)
    expect(status('Monthly runs')).toBe('reached')
    expect(screen.getByText('Limit reached', { selector: '[data-slot="badge"]' }).getAttribute('data-tone')).toBe('red')
    expect(screen.getByText('100% used')).toBeTruthy()
    rerender(<UsageMeter label="Seats" used={23} limit={20} unit={(n) => (n === 1 ? 'seat' : 'seats')} />)
    expect(status('Seats')).toBe('over')
    // Past the limit the Badge says so; "Limit reached" is only for exactly 100%.
    expect(screen.getByText('Over limit', { selector: '[data-slot="badge"]' }).getAttribute('data-tone')).toBe('red')
    expect(screen.queryByText('Limit reached')).toBeNull()
    expect(screen.getByText('Over by 3 seats')).toBeTruthy()
    const bar = screen.getByRole('progressbar')
    // Progress clamps the bar to the limit; the words still carry the real amount.
    expect(bar.getAttribute('aria-valuenow')).toBe('20')
    expect(bar.getAttribute('aria-valuetext')).toBe('115% of Seats used, 23 of 20 seats, Over by 3 seats')
    rerender(<UsageMeter label="Seats" used={21} limit={20} unit={(n) => (n === 1 ? 'seat' : 'seats')} />)
    expect(screen.getByText('Over by 1 seat')).toBeTruthy()
  })

  it('shows Unlimited with no bar', () => {
    renderWithSatin(<UsageMeter label="API requests" used={1284312} limit={null} unit="requests" />)
    expect(status('API requests')).toBe('unlimited')
    expect(screen.getByText('1,284,312 requests')).toBeTruthy()
    expect(screen.getByText('Unlimited')).toBeTruthy()
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('adds the year to a reset date more than a year off', () => {
    renderWithSatin(<UsageMeter label="Seats" used={1} limit={20} resetsAt={new Date(2028, 0, 1)} now={NOW} />)
    expect(screen.getByText('5% used · Resets Jan 1, 2028')).toBeTruthy()
  })

  it('compact: a focusable group whose Tooltip has the full numbers', async () => {
    const { user } = renderWithSatin(
      <UsageMeter variant="compact" label="AI credits" used={8420} limit={10000} unit="credits" resetsAt={RESETS} now={NOW} />,
    )
    expect(screen.getByText('8.4K / 10K')).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'AI credits' }).getAttribute('aria-valuetext')).toBe(
      '84% of AI credits used, 8,420 of 10,000 credits, Nearing limit, resets Jan 1',
    )
    await user.tab()
    expect(document.activeElement).toBe(meter('AI credits'))
    expect((await screen.findByRole('tooltip')).textContent).toContain('8,420 of 10,000 credits · 84% used · Resets Jan 1')
  })

  it('compact: a link or a button, described by the full reading', async () => {
    const onClick = vi.fn()
    const { user, rerender } = renderWithSatin(<UsageMeter variant="compact" label="AI credits" used={8420} limit={10000} onClick={onClick} />)
    const button = screen.getByRole('button', { name: 'AI credits' })
    expect(button.getAttribute('aria-describedby')).toBeTruthy()
    expect(document.getElementById(button.getAttribute('aria-describedby')!)?.textContent).toBe('84% of AI credits used, 8,420 of 10,000, Nearing limit')
    expect(screen.getByText('8.4K / 10K')).toBeTruthy()
    await user.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(<UsageMeter variant="compact" label="AI credits" used={8420} limit={10000} href="/billing" />)
    expect(screen.getByRole('link', { name: 'AI credits' }).getAttribute('href')).toBe('/billing')
  })

  it('never rounds the percent up to the next status', () => {
    const { rerender } = renderWithSatin(<UsageMeter label="Runs" used={996} limit={1000} />)
    expect(status('Runs')).toBe('nearing')
    expect(screen.getByText('99% used')).toBeTruthy()
    rerender(<UsageMeter label="Runs" used={796} limit={1000} />)
    expect(status('Runs')).toBe('healthy')
    expect(screen.getByText('79% used')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toBe('79% of Runs used, 796 of 1,000')
    // Elsewhere it rounds as usual; a floored share isn't pushed under by floating point.
    rerender(<UsageMeter label="Runs" used={248} limit={1000} />)
    expect(screen.getByText('25% used')).toBeTruthy()
    rerender(<UsageMeter label="Runs" used={29} limit={100} thresholds={{ warn: 0.29 }} />)
    expect(screen.getByText('29% used')).toBeTruthy()
    rerender(<UsageMeter label="Runs" used={795} limit={1000} thresholds={{ warn: 0.8 }} />)
    expect(screen.getByText('79% used')).toBeTruthy()
    rerender(<UsageMeter label="Runs" used={1000} limit={1000} />)
    expect(screen.getByText('100% used')).toBeTruthy()
  })

  it('a row takes no click of its own: onClick is the compact meter\'s', async () => {
    const onClick = vi.fn()
    const { user } = renderWithSatin(<UsageMeter label="Seats" used={18} limit={20} onClick={onClick} />)
    await user.click(meter('Seats'))
    expect(onClick).not.toHaveBeenCalled()
  })

  it('takes its words from the labels', () => {
    renderWithSatin(<UsageMeter label="Miejsca" used={23} limit={20} />, {
      labels: {
        usageMeterOverLimit: 'Ponad limit',
        usageMeterAmount: (used: string, limit: string) => `${used} z ${limit}`,
        usageMeterOver: (amount: string) => `Ponad limit o ${amount}`,
      },
    })
    expect(screen.getByText('Ponad limit')).toBeTruthy()
    expect(screen.getByText('23 z 20')).toBeTruthy()
    expect(screen.getByText('Ponad limit o 3')).toBeTruthy()
  })

  it('passes ref and other props to the root', () => {
    const ref = React.createRef<HTMLDivElement>()
    renderWithSatin(<UsageMeter ref={ref} id="seats" label="Seats" used={1} limit={2} />)
    expect(ref.current?.id).toBe('seats')
    expect(ref.current?.getAttribute('data-slot')).toBe('usage-meter')
  })
})

describe('UsageMeterGroup', () => {
  it('is a Card named by its title, with the period and a hairline between meters', () => {
    renderWithSatin(
      <UsageMeterGroup period={{ start: new Date(2026, 10, 14), end: NOW }} footer={<button>Compare plans</button>}>
        <UsageMeter label="Seats" used={18} limit={20} />
        <UsageMeter label="Storage" used={12} limit={50} />
      </UsageMeterGroup>,
    )
    const group = screen.getByRole('group', { name: 'Usage this period' })
    // Plain spaces around the dash, as the browser writes them: formatRange's thin spaces on the
    // server broke hydration.
    expect(within(group).getByText(/^Nov 14/).textContent).toBe('Nov 14 – Dec 13')
    expect(group.querySelectorAll('[data-slot="separator"]').length).toBe(1)
    expect(within(group).getByRole('button', { name: 'Compare plans' })).toBeTruthy()
  })
})

describe('badges', () => {
  it('every state past healthy has its Badge, so it reads without colour', () => {
    renderWithSatin(
      <div>
        <UsageMeter label="Storage" used={12} limit={50} />
        <UsageMeter label="Seats" used={18} limit={20} />
        <UsageMeter label="Runs" used={1000} limit={1000} />
        <UsageMeter label="Credits" used={10420} limit={10000} />
      </div>,
    )
    const badge = (name: string) => meter(name).querySelector('[data-slot="badge"]')?.textContent
    expect(badge('Storage')).toBeUndefined()
    expect(badge('Seats')).toBe('Nearing limit')
    expect(badge('Runs')).toBe('Limit reached')
    expect(badge('Credits')).toBe('Over limit')
  })
})

describe('UsageMeterGroup period', () => {
  it('joins the two dates through the labels', () => {
    renderWithSatin(
      <UsageMeterGroup title="Usage" period={{ start: new Date(2026, 10, 14), end: NOW }}>
        <UsageMeter label="Seats" used={1} limit={20} />
      </UsageMeterGroup>,
      { labels: { usageMeterPeriod: (start: string, end: string) => `${start} to ${end}` } },
    )
    expect(screen.getByText('Nov 14 to Dec 13')).toBeTruthy()
  })
})

describe.each(['light', 'dark'] as const)('axe in %s', (theme) => {
  it('has no violations', async () => {
    renderWithSatin(
      <div>
        <UsageMeterGroup title="Acme Inc · Pro plan" period={{ start: new Date(2026, 10, 14), end: NOW }}>
          <UsageMeter label="Seats" used={18} limit={20} unit="seats" action={<button>Add seats</button>} />
          <UsageMeter label="Monthly runs" used={1000} limit={1000} unit="runs" />
          <UsageMeter label="API requests" used={1200} limit={null} />
        </UsageMeterGroup>
        <UsageMeter variant="compact" label="AI credits" used={8420} limit={10000} resetsAt={RESETS} now={NOW} />
        <UsageMeter variant="compact" label="Storage" used={12} limit={50} href="/billing" />
      </div>,
      { theme },
    )
    await expectNoAxeViolations()
  })
})
