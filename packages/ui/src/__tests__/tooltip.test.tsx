import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { renderWithSatin } from 'satin-test'
import { KbdArrowRight } from '../components/kbd'
import { Tooltip, type TooltipProps } from '../components/tooltip'

const Tip = () => (
  <Tooltip label="Minimise">
    <button type="button">–</button>
  </Tooltip>
)

describe('Tooltip', () => {
  afterEach(() => vi.restoreAllMocks())

  it('opens on keyboard focus', async () => {
    const { user } = renderWithSatin(<Tip />)
    await user.tab()
    expect((await screen.findByRole('tooltip')).textContent).toBe('Minimise')
  })

  it('stays shut when focus comes from a click or a script, not the keyboard', async () => {
    // jsdom has no focus-visible heuristics: the browser's answer for a script's or a click's focus.
    const matches = Element.prototype.matches
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector === ':focus-visible' ? false : matches.call(this, selector)
    })
    renderWithSatin(<Tip />)
    act(() => screen.getByRole('button').focus())
    await act(async () => {
      await new Promise((r) => setTimeout(r, 400))
    })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('opens on keyboard focus of a control inside a wrapping trigger, which keeps its own state', async () => {
    const { user } = renderWithSatin(
      <Tooltip label="Locked">
        <span>
          <button type="button" data-state="checked">
            ✓
          </button>
        </span>
      </Tooltip>,
    )
    await user.tab()
    expect((await screen.findByRole('tooltip')).textContent).toBe('Locked')
    expect(screen.getByRole('button').getAttribute('data-state')).toBe('checked')
  })

  it('opens on hover after its delay', async () => {
    const { user } = renderWithSatin(<Tip />)
    await user.hover(screen.getByRole('button'))
    expect((await screen.findByRole('tooltip', {}, { timeout: 1000 })).textContent).toBe('Minimise')
  })

  it('stays open while a scroll brings its focused trigger into view, and closes on blur', async () => {
    const { user } = renderWithSatin(<Tip />)
    await user.tab()
    await screen.findByRole('tooltip')
    // Radix closes a tooltip when anything around its trigger scrolls; keyboard focus keeps this one.
    fireEvent.scroll(document)
    await act(async () => {})
    expect(screen.queryByRole('tooltip')).toBeTruthy()
    act(() => screen.getByRole('button').blur())
    await act(async () => {})
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('closes on a scroll when its trigger has no focus', async () => {
    const { user } = renderWithSatin(<Tip />)
    await user.hover(screen.getByRole('button'))
    await screen.findByRole('tooltip', {}, { timeout: 1000 })
    fireEvent.scroll(document)
    await act(async () => {})
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('wraps a long label within the room beside its trigger', async () => {
    const { user } = renderWithSatin(<Tip />)
    await user.tab()
    await screen.findByRole('tooltip')
    const bubble = document.querySelector<HTMLElement>('[data-slot="tooltip"]')!
    expect(bubble.style.whiteSpace).toBe('normal')
    expect(bubble.style.maxWidth).toBe('min(20rem, var(--radix-tooltip-content-available-width))')
  })

  /** Opens a tooltip with these keys from the keyboard; its bubble, as screen readers get it. */
  const openWith = async (shortcut: TooltipProps['shortcut']) => {
    const { user } = renderWithSatin(
      <Tooltip label="Next" shortcut={shortcut}>
        <button type="button">›</button>
      </Tooltip>,
    )
    await user.tab()
    return (await screen.findByRole('tooltip')).querySelector<HTMLElement>('[data-slot="tooltip"]')!
  }

  it('takes the keys as nodes, one Kbd each, for keys without a character', async () => {
    const bubble = await openWith([<KbdArrowRight key="r" />, 'N'])
    const keys = bubble.querySelectorAll('[data-slot="kbd-group"] [data-slot="kbd"]')
    expect(keys).toHaveLength(2)
    expect(keys[0].querySelector('svg')).toBeTruthy()
    expect(keys[1].textContent).toBe('N')
    expect(bubble.classList.contains('pe-1.5')).toBe(true)
  })

  it.each([
    ['an empty string', ''],
    ['an empty array', []],
  ])('shows no keys for %s and keeps its 10px end padding', async (_, shortcut) => {
    const bubble = await openWith(shortcut)
    expect(bubble.textContent).toBe('Next')
    expect(bubble.querySelector('[data-slot="kbd-group"]')).toBeNull()
    expect(bubble.classList.contains('pe-2.5')).toBe(true)
  })
})
