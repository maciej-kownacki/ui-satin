import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Avatar } from '@uisatin/ui/avatar'
import { ChangeHistory, formatChangeTime, type ChangeHistoryEntry } from '../components/change-history'

/** Tara Mendes's candidate profile from the docs: her stage moved twice, her salary expectation once. */
const entries: ChangeHistoryEntry[] = [
  { id: 'stage-2', actor: { name: 'Arash Barbery' }, at: new Date(2026, 10, 30, 9, 24), label: 'Stage:', value: 'Offer', tone: 'green' },
  { id: 'salary', actor: { name: 'Rajesh Koothrappali', avatar: <Avatar initials="RK" tone="plum" size={16} /> }, at: new Date(2026, 10, 28, 16, 5), label: 'Salary:', value: '€8,000–10,000', tone: null },
  { id: 'stage-1', actor: { name: 'Hana Watanabe' }, at: new Date(2026, 10, 3, 8, 0), value: 'Interview' },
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

  it('strikes out the previous value before the new one, and reads it as from … to', () => {
    renderWithSatin(<ChangeHistory entries={[{ ...entries[0], previous: 'Interview' }, entries[1]]} />)
    const [first, second] = screen.getAllByRole('listitem')
    const old = first.querySelector('del')!
    expect(old.textContent).toBe('from Interview')
    expect(first.querySelector('[data-slot="change-history-change"]')!.textContent).toBe('Stage:from Interviewto Offer')
    expect(second.querySelector('del')).toBeNull()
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

  describe('the fold', () => {
    const seven: ChangeHistoryEntry[] = Array.from({ length: 7 }, (_, i) => ({
      id: `e${i}`,
      actor: { name: 'Arash Barbery' },
      at: new Date(2026, 10, 30 - i, 9, 0),
      label: 'Stage:',
      value: `Stage ${i}`,
    }))

    it('shows three entries and a button that opens all of them, then folds them back', async () => {
      const onExpandedChange = vi.fn()
      const { user } = renderWithSatin(<ChangeHistory entries={seven} onExpandedChange={onExpandedChange} />)
      expect(screen.getAllByRole('listitem')).toHaveLength(3)
      const button = screen.getByRole('button', { name: 'Show all 7 changes' })
      expect(button.getAttribute('aria-expanded')).toBe('false')
      expect(button.getAttribute('aria-controls')).toBe(screen.getByRole('list').id)
      await user.click(button)
      expect(screen.getAllByRole('listitem')).toHaveLength(7)
      expect(button.getAttribute('aria-expanded')).toBe('true')
      expect(button.textContent).toBe('Show less')
      expect(onExpandedChange).toHaveBeenLastCalledWith(true)
      await user.click(button)
      await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(3))
    })

    it('scrolls past five entries in a focusable window named by the title, and not before', async () => {
      const { container, rerender } = renderWithSatin(<ChangeHistory entries={seven} defaultExpanded />)
      const window = container.querySelector('[data-slot="change-history-scroll"]')!
      expect(window.hasAttribute('data-scrolls')).toBe(true)
      expect(window.getAttribute('tabindex')).toBe('0')
      expect(screen.getByRole('group', { name: 'Change history, 7 changes' })).toBe(window)
      rerender(<ChangeHistory entries={seven.slice(0, 5)} defaultExpanded />)
      expect(container.querySelector('[data-slot="change-history-scroll"]')!.hasAttribute('data-scrolls')).toBe(false)
    })

    it('is controlled with expanded, and turned off with collapsedCount or maxVisible false', async () => {
      const { container, rerender } = renderWithSatin(<ChangeHistory entries={seven} expanded collapsedCount={2} />)
      expect(screen.getAllByRole('listitem')).toHaveLength(7)
      rerender(<ChangeHistory entries={seven} expanded={false} collapsedCount={2} />)
      // The entries stay while the box eases up, and go when it lands.
      await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2))
      rerender(<ChangeHistory entries={seven} collapsedCount={false} maxVisible={false} />)
      expect(screen.getAllByRole('listitem')).toHaveLength(7)
      expect(screen.queryByRole('button')).toBeNull()
      expect(container.querySelector('[data-scrolls]')).toBeNull()
    })

    it('translates its words', () => {
      renderWithSatin(<ChangeHistory entries={seven} />, { labels: { showAllChanges: (n) => `Pokaż wszystkie (${n})` } })
      expect(screen.getByRole('button', { name: 'Pokaż wszystkie (7)' })).toBeTruthy()
    })

    it.each(['light', 'dark'] as const)('has no axe violations open and scrolling, in %s', async (theme) => {
      renderWithSatin(<ChangeHistory entries={seven} defaultExpanded />, { theme })
      await expectNoAxeViolations()
    })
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
