import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { SortableList, SortableListItem, type SortableListReorderDetails } from '../components/sortable-list'

type Stage = { id: string; label: string; count: number }

const STAGES: Stage[] = [
  { id: 'applied', label: 'Applied', count: 48 },
  { id: 'screening', label: 'Screening', count: 12 },
  { id: 'phone', label: 'Phone interview', count: 9 },
  { id: 'technical', label: 'Technical interview', count: 6 },
  { id: 'onsite', label: 'Onsite', count: 3 },
  { id: 'offer', label: 'Offer', count: 1 },
]

/** The app's side: it keeps the order and takes every reorder. */
function Pipeline({ onReorder, items: start = STAGES }: { onReorder?: (items: Stage[], details: SortableListReorderDetails) => void; items?: Stage[] }) {
  const [items, setItems] = React.useState(start)
  return (
    <SortableList
      aria-label="Hiring pipeline"
      items={items}
      onReorder={(next, details) => {
        setItems(next)
        onReorder?.(next, details)
      }}
      renderItem={(stage) => <SortableListItem title={stage.label} meta={`${stage.count} candidates`} />}
    />
  )
}

const order = () =>
  within(screen.getByRole('list', { name: 'Hiring pipeline' }))
    .getAllByRole('listitem')
    .map((li) => li.querySelector('[data-slot=sortable-list-item-content] .font-medium')?.textContent)
const status = () => screen.getByRole('status').textContent
const handleOf = (name: string) => screen.getByRole('button', { name: `Reorder ${name}` })

describe('SortableList', () => {
  it('renders the rows in order, each with a described handle', () => {
    renderWithSatin(<Pipeline />)
    expect(order()).toEqual(['Applied', 'Screening', 'Phone interview', 'Technical interview', 'Onsite', 'Offer'])
    const handle = handleOf('Screening')
    expect(handle.getAttribute('aria-haspopup')).toBe('menu')
    expect(handle.getAttribute('aria-describedby')).toBeTruthy()
    expect(document.getElementById(handle.getAttribute('aria-describedby')!)?.textContent).toMatch(/Space or Enter to pick up/)
    // Once: it wraps under the title where the row is narrow, rather than a second copy.
    expect(screen.getAllByText('12 candidates')).toHaveLength(1)
  })

  it('shows getItemLabel, or the label by default, without renderItem', () => {
    renderWithSatin(<SortableList aria-label="Sidebar" items={[{ id: 'home', label: 'Home' }, { id: 'inbox' }]} />)
    expect(screen.getByText('Home')).toBeTruthy()
    expect(handleOf('inbox')).toBeTruthy()
  })

  it('picks up, moves and drops from the keyboard, with one onReorder and focus kept', async () => {
    const onReorder = vi.fn()
    const { user } = renderWithSatin(<Pipeline onReorder={onReorder} />)
    const handle = handleOf('Screening')
    act(() => handle.focus())
    await user.keyboard(' ')
    expect(status()).toBe('Picked up Screening, position 2 of 6')
    expect(handle.closest('li')?.hasAttribute('data-dragging')).toBe(true)
    await user.keyboard('{ArrowDown}')
    expect(status()).toBe('Moved to position 3 of 6')
    await user.keyboard('{ArrowDown}')
    expect(status()).toBe('Moved to position 4 of 6')
    // The preview moves; nothing is committed yet.
    expect(order()).toEqual(['Applied', 'Phone interview', 'Technical interview', 'Screening', 'Onsite', 'Offer'])
    expect(onReorder).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(handleOf('Screening'))
    await user.keyboard('{Enter}')
    expect(status()).toBe('Dropped Screening at position 4')
    expect(onReorder).toHaveBeenCalledTimes(1)
    expect(onReorder.mock.calls[0][1]).toEqual({
      id: 'screening',
      from: 1,
      to: 3,
    })
    expect(onReorder.mock.calls[0][0].map((s: Stage) => s.id)).toEqual(['applied', 'phone', 'technical', 'screening', 'onsite', 'offer'])
    expect(order()).toEqual(['Applied', 'Phone interview', 'Technical interview', 'Screening', 'Onsite', 'Offer'])
    expect(document.activeElement).toBe(handleOf('Screening'))
  })

  it('goes to the first and last place with Home and End', async () => {
    const onReorder = vi.fn()
    const { user } = renderWithSatin(<Pipeline onReorder={onReorder} />)
    act(() => handleOf('Onsite').focus())
    await user.keyboard('{Enter}{Home}')
    expect(status()).toBe('Moved to position 1 of 6')
    await user.keyboard('{End}')
    expect(status()).toBe('Moved to position 6 of 6')
    await user.keyboard(' ')
    expect(onReorder).toHaveBeenCalledTimes(1)
    expect(onReorder.mock.calls[0][1]).toEqual({
      id: 'onsite',
      from: 4,
      to: 5,
    })
  })

  it('cancels with Escape: the order comes back, nothing is committed, focus stays', async () => {
    const onReorder = vi.fn()
    const onKeyDown = vi.fn()
    const { user } = renderWithSatin(
      <div onKeyDown={onKeyDown}>
        <Pipeline onReorder={onReorder} />
      </div>,
    )
    act(() => handleOf('Screening').focus())
    await user.keyboard(' {ArrowDown}{ArrowDown}')
    await user.keyboard('{Escape}')
    expect(status()).toBe('Cancelled; Screening back at position 2')
    expect(order()).toEqual(['Applied', 'Screening', 'Phone interview', 'Technical interview', 'Onsite', 'Offer'])
    expect(onReorder).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(handleOf('Screening'))
    // Escape stays inside: a dialog around the list doesn't close.
    expect(onKeyDown.mock.calls.some(([e]) => e.key === 'Escape')).toBe(false)
  })

  it('drops nothing when dropped where it was', async () => {
    const onReorder = vi.fn()
    const { user } = renderWithSatin(<Pipeline onReorder={onReorder} />)
    act(() => handleOf('Applied').focus())
    await user.keyboard(' {ArrowUp} ')
    expect(status()).toBe('Dropped Applied at position 1')
    expect(onReorder).not.toHaveBeenCalled()
  })

  it('cancels when focus leaves a lifted row', async () => {
    const onReorder = vi.fn()
    const { user } = renderWithSatin(<Pipeline onReorder={onReorder} />)
    act(() => handleOf('Screening').focus())
    await user.keyboard(' {ArrowDown}')
    await user.tab()
    await waitFor(() => expect(status()).toBe('Cancelled; Screening back at position 2'))
    expect(order()[1]).toBe('Screening')
    expect(onReorder).not.toHaveBeenCalled()
  })

  it('cancels when the ids change under a lifted row', async () => {
    const onReorder = vi.fn()
    function Changing() {
      const [items, setItems] = React.useState(STAGES)
      return (
        <>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setItems((s) => s.slice(1))}>
            Remove first
          </button>
          <SortableList aria-label="Hiring pipeline" items={items} onReorder={onReorder} />
        </>
      )
    }
    const { user } = renderWithSatin(<Changing />)
    act(() => handleOf('Screening').focus())
    await user.keyboard(' {ArrowDown}')
    act(() => screen.getByRole('button', { name: 'Remove first' }).click())
    expect(status()).toBe('Cancelled; Screening back at position 1')
    await user.keyboard(' ')
    // Space picks it up again rather than dropping a stale move.
    expect(status()).toBe('Picked up Screening, position 1 of 5')
    expect(onReorder).not.toHaveBeenCalled()
  })

  it('puts focus on the dropped row\'s handle after a pointer drag, without scrolling', () => {
    const onReorder = vi.fn()
    renderWithSatin(<Pipeline onReorder={onReorder} />)
    // jsdom lays nothing out: rows 40px high, 42px apart.
    within(screen.getByRole('list', { name: 'Hiring pipeline' }))
      .getAllByRole('listitem')
      .forEach((row, i) => {
        row.getBoundingClientRect = () => ({ top: i * 42, bottom: i * 42 + 40, height: 40, left: 0, right: 300, width: 300, x: 0, y: i * 42, toJSON: () => ({}) }) as DOMRect
      })
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    const pointer = { button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse', clientX: 10 }
    fireEvent.pointerDown(handleOf('Screening'), { ...pointer, clientY: 62 })
    fireEvent.pointerMove(window, { ...pointer, clientY: 70 })
    // Past the middle of the next row: it would land third.
    fireEvent.pointerMove(window, { ...pointer, clientY: 110 })
    expect(handleOf('Screening').closest('li')?.hasAttribute('data-dragging')).toBe(true)
    fireEvent.pointerUp(window, { ...pointer, clientY: 110 })
    expect(onReorder).toHaveBeenCalledTimes(1)
    expect(onReorder.mock.calls[0][1]).toEqual({ id: 'screening', from: 1, to: 2 })
    expect(document.activeElement).toBe(handleOf('Screening'))
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })
    focus.mockRestore()
  })

  it('leaves focus where it was when a pointer drop happens with focus outside the list', () => {
    renderWithSatin(
      <>
        <input aria-label="Search" />
        <Pipeline />
      </>,
    )
    const search = screen.getByRole('textbox', { name: 'Search' })
    act(() => search.focus())
    const pointer = { button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse', clientX: 10 }
    fireEvent.pointerDown(handleOf('Screening'), { ...pointer, clientY: 62 })
    fireEvent.pointerMove(window, { ...pointer, clientY: 80 })
    fireEvent.pointerUp(window, { ...pointer, clientY: 80 })
    expect(document.activeElement).toBe(search)
  })

  it('opens Move up, Move down and Move to bottom on a tap of the handle, and moves once', async () => {
    const onReorder = vi.fn()
    const { user } = renderWithSatin(<Pipeline onReorder={onReorder} />)
    await user.click(handleOf('Screening'))
    const menu = await screen.findByRole('menu')
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((i) => i.textContent),
    ).toEqual(['Move up', 'Move down', 'Move to bottom'])
    await user.click(within(menu).getByRole('menuitem', { name: 'Move to bottom' }))
    expect(onReorder).toHaveBeenCalledTimes(1)
    expect(onReorder.mock.calls[0][1]).toEqual({
      id: 'screening',
      from: 1,
      to: 5,
    })
    expect(status()).toBe('Moved to position 6 of 6')
    expect(order().at(-1)).toBe('Screening')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  })

  it('offers only the moves that go somewhere', async () => {
    const { user } = renderWithSatin(<Pipeline />)
    await user.click(handleOf('Applied'))
    const menu = await screen.findByRole('menu')
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((i) => i.textContent),
    ).toEqual(['Move down', 'Move to bottom'])
  })

  it('moves nothing when disabled', async () => {
    const onReorder = vi.fn()
    const { user } = renderWithSatin(<SortableList aria-label="Hiring pipeline" items={STAGES} onReorder={onReorder} disabled />)
    const handle = handleOf('Screening')
    expect((handle as HTMLButtonElement).disabled).toBe(true)
    await user.click(handle)
    expect(screen.queryByRole('menu')).toBeNull()
    expect(onReorder).not.toHaveBeenCalled()
  })

  it('reads its words from SatinLabels', async () => {
    const { user } = renderWithSatin(<Pipeline />, {
      labels: {
        sortableListReorder: (item: string) => `Przesuń ${item}`,
        sortableListPickedUp: (item: string, position: number, count: number) => `Podniesiono ${item}, pozycja ${position} z ${count}`,
        sortableListMoveDown: 'Niżej',
      },
    })
    const handle = screen.getByRole('button', { name: 'Przesuń Screening' })
    act(() => handle.focus())
    await user.keyboard(' ')
    expect(status()).toBe('Podniesiono Screening, pozycja 2 z 6')
    await user.keyboard('{Escape}')
    await user.click(handle)
    expect(await screen.findByRole('menuitem', { name: 'Niżej' })).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<Pipeline />, { theme })
    await expectNoAxeViolations()
  })
})
