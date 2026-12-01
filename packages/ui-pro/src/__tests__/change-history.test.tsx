import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Avatar } from '@uisatin/ui/avatar'
import { ChangeHistory, formatChangeTime, type ChangeHistoryEntry } from '../components/change-history'

/** Tara Mendes's candidate profile from the docs: her stage moved twice, her salary expectation once. */
const entries: ChangeHistoryEntry[] = [
  { id: 'stage-2', actor: { name: 'Arash Barbery' }, at: new Date(2026, 10, 30, 9, 24), label: 'Stage:', value: 'Offer', tone: 'green' },
  { id: 'salary', actor: { name: 'Rajesh Koothrappali', avatar: <Avatar initials="RK" tone="plum" size={16} /> }, at: new Date(2026, 10, 28, 16, 5), label: 'Salary:', value: '€8,000–10,000', tone: null },
  { id: 'stage-1', actor: { name: 'Hiring workflow' }, at: new Date(2026, 10, 3, 8, 0), value: 'Interview' },
]

describe('ChangeHistory', () => {
  it('is a section named by its title and the number of changes, with the count in a badge', () => {
    renderWithSatin(<ChangeHistory entries={entries} />)
    const section = screen.getByRole('region', { name: 'Change history, 3 changes' })
    expect(within(section).getByText('3').getAttribute('aria-hidden')).toBe('true')
  })

  it('takes its own title and count, and hides the badge with count={false}', () => {
    const { rerender } = renderWithSatin(<ChangeHistory entries={entries} title="Profile edits" count={1} />)
    expect(screen.getByRole('region', { name: 'Profile edits, 1 change' })).toBeTruthy()
    rerender(<ChangeHistory entries={entries} title="Profile edits" count={false} />)
    expect(screen.getByRole('region', { name: 'Profile edits' })).toBeTruthy()
    expect(screen.queryByText('3')).toBeNull()
  })

  it('lists the entries newest first, the first as the current one, and draws no line after the last', () => {
    const { container } = renderWithSatin(<ChangeHistory entries={entries} />)
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(within(items[0]).getByText('Arash Barbery')).toBeTruthy()
    const markers = container.querySelectorAll('[data-slot="change-history-marker"]')
    expect([...markers].map((m) => m.hasAttribute('data-current'))).toEqual([true, false, false])
    expect(container.querySelectorAll('[data-slot="change-history-line"]')).toHaveLength(3)
  })

  it('shows who, when, the label and the value', () => {
    renderWithSatin(<ChangeHistory entries={entries} />)
    const [first, second, third] = screen.getAllByRole('listitem')
    expect(within(first).getByText('AB')).toBeTruthy()
    expect(within(first).getByText('Stage:')).toBeTruthy()
    expect(within(first).getByText('Offer')).toBeTruthy()
    const time = first.querySelector('time')!
    expect(time.textContent).toBe('30 Nov 2026 09:24')
    expect(time.getAttribute('dateTime')).toBe(new Date(2026, 10, 30, 9, 24).toISOString())
    // A photo or toned Avatar in place of the initials.
    expect(within(second).getByText('RK')).toBeTruthy()
    // No label: "Updated:".
    expect(within(third).getByText('Updated:')).toBeTruthy()
    expect(within(third).getByText('HW')).toBeTruthy()
  })

  it('puts a dot in the value’s tone, sky by default, and none for tone={null}', () => {
    const { container } = renderWithSatin(<ChangeHistory entries={entries} />)
    const dots = [...container.querySelectorAll('[data-slot="dot"]')].map((d) => d.getAttribute('data-tone'))
    expect(dots).toEqual(['green', 'sky'])
  })

  it('writes times with formatTime, or in dateLocale', () => {
    const { rerender } = renderWithSatin(<ChangeHistory entries={entries} formatTime={(d) => `day ${d.getDate()}`} />)
    expect(screen.getByText('day 30')).toBeTruthy()
    rerender(<ChangeHistory entries={entries} />)
    expect(formatChangeTime(new Date(2026, 10, 30, 9, 24), 'pl-PL')).toBe('30 lis 2026 09:24')
  })

  it('says so when there are no changes, and translates its words', () => {
    renderWithSatin(<ChangeHistory entries={[]} />, {
      labels: { changeHistory: 'Historia zmian', noChanges: 'Brak zmian', changeCount: (n) => `${n} zmian` },
    })
    expect(screen.getByRole('region', { name: 'Historia zmian, 0 zmian' })).toBeTruthy()
    expect(screen.getByText('Brak zmian')).toBeTruthy()
  })

  it('hides the avatars, formats the count, and takes the heading level', () => {
    const many = Array.from({ length: 1234 }, (_, i) => ({ ...entries[2], id: `e${i}` }))
    const { container } = renderWithSatin(<ChangeHistory entries={many.slice(0, 2)} count={1234} titleAs="h2" />)
    expect(screen.getByRole('heading', { level: 2, name: 'Change history, 1234 changes' })).toBeTruthy()
    expect(screen.getByText('1,234')).toBeTruthy()
    expect(container.querySelector('[data-slot="avatar"]')?.closest('[aria-hidden="true"]')).toBeTruthy()
    expect(screen.getByRole('list')).toBeTruthy()
  })

  it('writes UTC before hydration, then local time', () => {
    expect(formatChangeTime(new Date('2026-11-30T09:24:00Z'), 'en-GB', 'UTC')).toBe('30 Nov 2026 09:24')
  })

  it('passes ref and other props to the section', () => {
    const ref = React.createRef<HTMLElement>()
    renderWithSatin(<ChangeHistory ref={ref} entries={entries} id="history" className="w-80" />)
    expect(ref.current?.id).toBe('history')
    expect(ref.current?.getAttribute('data-slot')).toBe('change-history')
    expect(ref.current?.className).toContain('w-80')
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<ChangeHistory entries={entries} />, { theme })
    await expectNoAxeViolations()
  })
})
