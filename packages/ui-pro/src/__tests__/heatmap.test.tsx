import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Heatmap, heatmapDate, heatmapLevel, type HeatmapDatum } from '../components/heatmap'

// Sunday 13 December 2026: the docs' and tests' "now".
const NOW = new Date(2026, 11, 13)

const data: HeatmapDatum[] = [
  { date: '2026-11-19', value: 14 },
  { date: '2026-12-13', value: 3 },
  { date: '2026-12-13', value: 1 },
  { date: new Date(2026, 11, 7), value: 20 },
  { date: '2026-12-01', value: 1 },
]

const cells = () => screen.getAllByRole('gridcell')
const cell = (name: string) => screen.getByRole('gridcell', { name })

describe('heatmapDate and heatmapLevel', () => {
  it('reads YYYY-MM-DD as a local date', () => {
    const d = heatmapDate('2026-03-29')
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 2, 29, 0])
  })

  it('splits the largest value in four, or follows thresholds', () => {
    expect([0, 1, 5, 6, 10, 15, 20].map((v) => heatmapLevel(v, 20))).toEqual([0, 1, 1, 2, 2, 3, 4])
    expect([0, 1, 4, 5, 19, 20, 99].map((v) => heatmapLevel(v, 99, [1, 5, 10, 20]))).toEqual([0, 1, 1, 2, 3, 4, 4])
    expect(heatmapLevel(-3, 10)).toBe(0)
  })
})

describe('Heatmap, calendar', () => {
  it('shows 52 weeks up to now in seven rows, Monday first', () => {
    renderWithSatin(<Heatmap data={data} now={NOW} label={(n) => (n === 1 ? 'update' : 'updates')} />)
    const grid = screen.getByRole('grid', { name: 'Activity by day' })
    expect(grid.querySelectorAll('[role="row"]')).toHaveLength(7)
    // 364 days back from Sunday Dec 13 2026 is Sunday Dec 14 2025: 365 days, 53 weeks.
    expect(cells()).toHaveLength(365)
    expect(grid.querySelectorAll('[role="row"]')[0].children).toHaveLength(53)
    expect(cell('14 updates on Thu, Nov 19')).toBeTruthy()
    // Values on the same day add up.
    expect(cell('4 updates on Sun, Dec 13')).toBeTruthy()
    expect(cell('1 update on Tue, Dec 1')).toBeTruthy()
    expect(cell('0 updates on Sun, Dec 14')).toBeTruthy()
  })

  it.each([
    ['2024-01-01', '2024-12-31', 366],
    ['2025-01-01', '2025-12-31', 365],
    // Across both daylight-saving switches and a month boundary on a week's edge.
    ['2025-12-14', '2026-12-13', 365],
  ])('draws every day from %s to %s as a cell, padding only before and after', (start, end, days) => {
    renderWithSatin(<Heatmap data={[]} start={start} end={end} />)
    const rows = [...screen.getByRole('grid').querySelectorAll('[role="row"]')]
    expect(rows).toHaveLength(7)
    const columns = rows[0].children.length
    // Every column has a slot in each of the seven rows.
    for (const row of rows) expect(row.children).toHaveLength(columns)
    // Column by column, top to bottom: padding, then one unbroken run of days, then padding.
    let slots = ''
    const names: string[] = []
    for (let c = 0; c < columns; c++)
      for (const row of rows) {
        const slot = row.children[c] as HTMLElement
        const day = slot.getAttribute('role') === 'gridcell'
        slots += day ? 'D' : '.'
        if (day) names.push(slot.getAttribute('aria-label') ?? '')
      }
    expect(slots).toMatch(/^\.*D+\.*$/)
    expect(names).toHaveLength(days)
    // And they are the days in order, none skipped or doubled.
    const format = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    const first = heatmapDate(start)
    const expected = Array.from({ length: days }, (_, i) => `0 events on ${format.format(new Date(first.getFullYear(), first.getMonth(), first.getDate() + i))}`)
    expect(names).toEqual(expected)
    // Empty days are still drawn: step 0 has a fill of its own.
    expect(cells()[0].getAttribute('style')).toContain('var(--bg-pressed)')
  })

  it('tints by level', () => {
    renderWithSatin(<Heatmap data={data} now={NOW} />)
    expect(cell('20 events on Mon, Dec 7').dataset.level).toBe('4')
    expect(cell('14 events on Thu, Nov 19').dataset.level).toBe('3')
    expect(cell('1 event on Tue, Dec 1').dataset.level).toBe('1')
    expect(cell('0 events on Tue, Dec 8').dataset.level).toBe('0')
    expect(cell('20 events on Mon, Dec 7').getAttribute('style')).toContain('var(--chart-1)')
  })

  it('takes start, end and weekStart', () => {
    renderWithSatin(<Heatmap data={data} start="2026-11-01" end="2026-11-30" weekStart={0} />)
    expect(cells()).toHaveLength(30)
    const rows = screen.getAllByRole('row')
    // Sunday first: Nov 1 2026 is a Sunday, so the first row's first cell is it.
    expect(rows[0].querySelector('[role="gridcell"]')?.getAttribute('aria-label')).toBe('0 events on Sun, Nov 1')
  })

  it('is one tab stop on the latest day, and arrows move by week and day', async () => {
    const { user } = renderWithSatin(
      <>
        <button>Before</button>
        <Heatmap data={data} now={NOW} />
      </>,
    )
    await user.tab()
    await user.tab()
    expect(document.activeElement).toBe(cell('4 events on Sun, Dec 13'))
    expect(cells().filter((c) => c.tabIndex === 0)).toHaveLength(1)
    // Shared tooltip with the same words.
    expect(screen.getByText('4 events on Sun, Dec 13', { selector: 'span' })).toBeTruthy()

    await user.keyboard('{ArrowLeft}')
    expect(document.activeElement).toBe(cell('0 events on Sun, Dec 6'))
    await user.keyboard('{ArrowUp}')
    expect(document.activeElement).toBe(cell('0 events on Sat, Dec 5'))
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(cell('0 events on Sat, Dec 12'))
    // The last column ends on Dec 13: no next week.
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(cell('0 events on Sat, Dec 12'))
    expect(cells().filter((c) => c.tabIndex === 0)).toEqual([cell('0 events on Sat, Dec 12')])
    expect(screen.getByText('0 events on Sat, Dec 12', { selector: 'span' })).toBeTruthy()

    await user.keyboard('{Home}')
    // Saturday's row starts on Dec 20 2025 (the 14th was a Sunday).
    expect(document.activeElement).toBe(cell('0 events on Sat, Dec 20'))
    await user.keyboard('{End}')
    expect(document.activeElement).toBe(cell('0 events on Sat, Dec 12'))
    await user.keyboard('{Control>}{Home}{/Control}')
    expect(document.activeElement).toBe(cell('0 events on Sun, Dec 14'))
    // The first column holds only Sunday: up and left stop at the padding.
    await user.keyboard('{ArrowUp}{ArrowLeft}')
    expect(document.activeElement).toBe(cell('0 events on Sun, Dec 14'))

    await user.keyboard('{Escape}')
    expect(screen.queryByText('0 events on Sun, Dec 14', { selector: 'span' })).toBeNull()

    // Tab leaves the grid and comes back to the same cell.
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Before' }))
    await user.tab()
    expect(document.activeElement).toBe(cell('0 events on Sun, Dec 14'))
  })

  it('moves the other way in right-to-left', async () => {
    const { user } = renderWithSatin(<Heatmap data={data} now={NOW} />, { dir: 'rtl' })
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(cell('0 events on Sun, Dec 6'))
  })

  it('keeps the cells when focus moves', async () => {
    const { user } = renderWithSatin(<Heatmap data={data} now={NOW} />)
    const before = cells()
    await user.tab()
    await user.keyboard('{ArrowLeft}{ArrowUp}{ArrowUp}')
    expect(cells()).toEqual(before)
  })

  it('gives the tooltip to the latest of hover and keyboard', async () => {
    const { user } = renderWithSatin(<Heatmap data={data} now={NOW} />)
    const tooltip = (name: string) => screen.queryByText(name, { selector: 'span' })
    await user.hover(cell('14 events on Thu, Nov 19'))
    expect(tooltip('14 events on Thu, Nov 19')).toBeTruthy()
    // A keyboard move after the hover takes the tooltip, though the pointer still rests on Nov 19.
    await user.tab()
    expect(tooltip('4 events on Sun, Dec 13')).toBeTruthy()
    expect(tooltip('14 events on Thu, Nov 19')).toBeNull()
    await user.keyboard('{ArrowLeft}')
    expect(tooltip('0 events on Sun, Dec 6')).toBeTruthy()
    // Hovering another cell takes it back.
    await user.hover(cell('20 events on Mon, Dec 7'))
    expect(tooltip('20 events on Mon, Dec 7')).toBeTruthy()
    expect(tooltip('0 events on Sun, Dec 6')).toBeNull()
    // Leaving clears it.
    await user.unhover(screen.getByRole('grid'))
    expect(tooltip('20 events on Mon, Dec 7')).toBeNull()
  })

  it('shows the tooltip on hover', async () => {
    const { user } = renderWithSatin(<Heatmap data={data} now={NOW} />)
    await user.hover(cell('14 events on Thu, Nov 19'))
    expect(screen.getByText('14 events on Thu, Nov 19', { selector: 'span' })).toBeTruthy()
    await user.unhover(screen.getByRole('grid'))
    expect(screen.queryByText('14 events on Thu, Nov 19', { selector: 'span' })).toBeNull()
  })

  it('keeps the tooltip open through re-renders with an inline label and thresholds', async () => {
    function Host() {
      const [, setTick] = React.useState(0)
      return (
        <>
          <button type="button" onClick={() => setTick((t) => t + 1)}>
            Again
          </button>
          <Heatmap data={data} now={NOW} label={(n) => (n === 1 ? 'update' : 'updates')} thresholds={[1, 5, 10, 20]} />
        </>
      )
    }
    const { user } = renderWithSatin(<Host />)
    const tooltip = () => screen.queryByText('14 updates on Thu, Nov 19', { selector: 'span' })
    await user.hover(cell('14 updates on Thu, Nov 19'))
    expect(tooltip()).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Again' }))
    expect(tooltip()).toBeTruthy()
  })

  it('formats values and labels months and weekdays', () => {
    const { container } = renderWithSatin(<Heatmap data={data} now={NOW} formatValue={(v) => `${v} min`} />)
    expect(cell('14 min on Thu, Nov 19')).toBeTruthy()
    expect(container.textContent).toContain('Mon')
    expect(container.textContent).toContain('Wed')
    expect(container.textContent).toContain('Fri')
    expect(container.textContent).toContain('Nov')
    expect(container.textContent).toContain('Less')
    expect(container.textContent).toContain('More')
  })

  it('reads the clock after mount without now', () => {
    renderWithSatin(<Heatmap data={[]} />)
    expect(cells().length).toBeGreaterThan(360)
  })

  it('translates its words', () => {
    renderWithSatin(<Heatmap data={data} now={NOW} legend />, {
      labels: {
        dateLocale: 'pl-PL',
        heatmapCalendarName: 'Aktywność',
        heatmapUnit: () => 'zmian',
        heatmapDay: (amount: string, date: string) => `${date}: ${amount}`,
        heatmapLess: 'Mniej',
      },
    })
    expect(screen.getByRole('grid', { name: 'Aktywność' })).toBeTruthy()
    expect(screen.getAllByRole('gridcell').some((c) => c.getAttribute('aria-label')?.endsWith(': 14 zmian'))).toBe(true)
    expect(document.body.textContent).toContain('Mniej')
  })
})

describe('Heatmap, matrix', () => {
  const values = Array.from({ length: 7 }, (_, r) => Array.from({ length: 24 }, (_, h) => (r < 5 && h >= 9 && h < 18 ? 10 + h : 0)))

  it('has row and column headers and labels every third hour', () => {
    renderWithSatin(<Heatmap variant="matrix" values={values} label="runs" aria-label="Agent runs by hour" />)
    expect(screen.getByRole('grid', { name: 'Agent runs by hour' })).toBeTruthy()
    expect(screen.getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
    const heads = screen.getAllByRole('columnheader')
    expect(heads).toHaveLength(25)
    expect(heads[1].textContent).toBe('12 AM')
    expect(heads[10].textContent).toBe('9 AM')
    expect(heads[10].querySelector('.sr-only')).toBeNull()
    expect(heads[11].querySelector('.sr-only')).toBeTruthy()
    expect(cells()).toHaveLength(168)
    expect(cell('19 runs on Mon at 9 AM').dataset.level).not.toBe('0')
  })

  it('moves by hour and day', async () => {
    const { user } = renderWithSatin(<Heatmap variant="matrix" values={values} />)
    await user.tab()
    expect(document.activeElement).toBe(cell('0 events on Sun at 11 PM'))
    await user.keyboard('{Home}')
    expect(document.activeElement).toBe(cell('0 events on Sun at 12 AM'))
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(cell('0 events on Sun at 12 AM'))
    await user.keyboard('{ArrowUp}{ArrowRight}')
    expect(document.activeElement).toBe(cell('0 events on Sat at 1 AM'))
  })

  it('takes rows and columns', () => {
    renderWithSatin(<Heatmap variant="matrix" values={[[1, 2], [3]]} rows={['A', 'B']} columns={['x', 'y']} />)
    expect(cell('0 events on B at y')).toBeTruthy()
    expect(cell('3 events on B at x').dataset.level).toBe('4')
  })
})

describe('Heatmap, dots and lens', () => {
  const lensEl = () => document.querySelector<HTMLElement>('[data-slot="heatmap-lens"]')
  const tooltip = (name: string) => screen.queryByText(name, { selector: 'span' })

  it('draws dots that grow with the step, in full-size slots', () => {
    const { container } = renderWithSatin(<Heatmap data={data} now={NOW} shape="dot" />)
    expect(container.querySelector('[data-slot="heatmap"]')?.getAttribute('data-shape')).toBe('dot')
    const dot = (name: string) => cell(name).firstElementChild as HTMLElement
    // The slot keeps its size and carries no fill; the dot inside does.
    expect(cell('20 events on Mon, Dec 7').className).toContain('size-3')
    expect(cell('20 events on Mon, Dec 7').getAttribute('style')).toBeNull()
    expect([dot('0 events on Tue, Dec 8'), dot('1 event on Tue, Dec 1'), dot('14 events on Thu, Nov 19'), dot('20 events on Mon, Dec 7')].map((d) => d.style.width)).toEqual([
      '4px',
      '5.5px',
      '8.5px',
      '10px',
    ])
    expect(dot('20 events on Mon, Dec 7').style.height).toBe('10px')
    expect(dot('20 events on Mon, Dec 7').getAttribute('style')).toContain('var(--chart-1)')
    expect(dot('0 events on Tue, Dec 8').getAttribute('style')).toContain('var(--bg-pressed)')
    // The legend's marks are dots too.
    const legend = container.querySelector('[data-slot="heatmap-legend"]')!
    expect([...legend.querySelectorAll<HTMLElement>('span > span > span')].map((d) => d.style.width)).toEqual(['4px', '5.5px', '7px', '8.5px', '10px'])
  })

  it('sizes the matrix dots for its 20px slots', () => {
    renderWithSatin(<Heatmap variant="matrix" shape="dot" values={[[0, 1, 2, 3, 4]]} rows={['A']} columns={['a', 'b', 'c', 'd', 'e']} thresholds={[1, 2, 3, 4]} />)
    expect(cells().map((c) => (c.firstElementChild as HTMLElement).style.width)).toEqual(['6px', '8.5px', '11px', '13.5px', '16px'])
  })

  it('is square by default, with no lens', async () => {
    const { container, user } = renderWithSatin(<Heatmap data={data} now={NOW} />)
    expect(container.querySelector('[data-slot="heatmap"]')?.getAttribute('data-shape')).toBe('square')
    expect(cell('14 events on Thu, Nov 19').children).toHaveLength(0)
    await user.hover(cell('14 events on Thu, Nov 19'))
    expect(lensEl()).toBeNull()
  })

  it('glides the tooltip from cell to cell without the lens too', async () => {
    const { user } = renderWithSatin(<Heatmap data={data} now={NOW} />)
    await user.hover(cell('14 events on Thu, Nov 19'))
    const tip = document.querySelector<HTMLElement>('[data-slot="heatmap-tip"]')!
    expect(tip.style.transitionDuration).toBe('240ms')
    expect(tip.textContent).toContain('14 events on Thu, Nov 19')
    // A move within the grid (user-event's hover also leaves the grid on the way, a browser doesn't).
    fireEvent.pointerOver(cell('20 events on Mon, Dec 7'))
    // The same layer, moved, not a new one.
    expect(document.querySelector('[data-slot="heatmap-tip"]')).toBe(tip)
    expect(tip.textContent).toContain('20 events on Mon, Dec 7')
  })

  it('shows a lens on hover, hidden from screen readers, and the tooltip with it', async () => {
    const { user } = renderWithSatin(<Heatmap data={data} now={NOW} shape="dot" lens />)
    await user.hover(cell('14 events on Thu, Nov 19'))
    const lens = lensEl()!
    expect(lens).toBeTruthy()
    expect(lens.getAttribute('aria-hidden')).toBe('true')
    expect(lens.style.pointerEvents).toBe('none')
    // A copy of the marks only: nothing to focus, name or find by position.
    expect(lens.querySelectorAll('span').length).toBe(365)
    expect(lens.querySelectorAll('[role], [tabindex], [id], [data-pos], [aria-label]')).toHaveLength(0)
    // Magnified 2x.
    expect(lens.innerHTML).toContain('scale(2)')
    expect(tooltip('14 events on Thu, Nov 19')).toBeTruthy()
    // The tooltip follows the lens magnetically: its own layer, gliding on a longer ease than the lens.
    const tip = document.querySelector<HTMLElement>('[data-slot="heatmap-tip"]')!
    expect(tip.getAttribute('aria-hidden')).toBe('true')
    expect(tip.style.transitionProperty).toBe('transform')
    expect(tip.style.transitionDuration).toBe('240ms')
    expect(tip.textContent).toContain('14 events on Thu, Nov 19')
    // Still one gridcell per day, the copy is not in the grid.
    expect(cells()).toHaveLength(365)
    await user.unhover(screen.getByRole('grid'))
    expect(lensEl()).toBeNull()
    expect(tooltip('14 events on Thu, Nov 19')).toBeNull()
  })

  it('shows the lens on keyboard focus and hides it on blur and Escape', async () => {
    const { user } = renderWithSatin(
      <>
        <Heatmap data={data} now={NOW} lens />
        <button>After</button>
      </>,
    )
    await user.tab()
    expect(lensEl()).toBeTruthy()
    expect(tooltip('4 events on Sun, Dec 13')).toBeTruthy()
    await user.keyboard('{ArrowLeft}')
    expect(lensEl()).toBeTruthy()
    expect(tooltip('0 events on Sun, Dec 6')).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(lensEl()).toBeNull()
    await user.keyboard('{ArrowLeft}')
    expect(lensEl()).toBeTruthy()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'After' }))
    expect(lensEl()).toBeNull()
  })

  it('hides the lens when the grid scrolls', async () => {
    const { user } = renderWithSatin(<Heatmap data={data} now={NOW} lens />)
    await user.hover(cell('14 events on Thu, Nov 19'))
    expect(lensEl()).toBeTruthy()
    act(() => {
      screen.getByRole('grid').closest('[data-slot="heatmap-scroll"]')!.dispatchEvent(new Event('scroll'))
    })
    expect(lensEl()).toBeNull()
  })
})

describe('Heatmap, axe', () => {
  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(
      <>
        <Heatmap data={data} now={NOW} />
        <Heatmap variant="matrix" values={[[1, 2, 3]]} />
        <Heatmap data={data} now={NOW} shape="dot" lens />
      </>,
      { theme },
    )
    await act(async () => {})
    await expectNoAxeViolations()
  })
})
