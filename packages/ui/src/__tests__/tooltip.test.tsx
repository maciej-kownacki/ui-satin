import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import { renderWithSatin } from 'satin-test'
import { Tooltip } from '../components/tooltip'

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

  it('opens on hover after its delay', async () => {
    const { user } = renderWithSatin(<Tip />)
    await user.hover(screen.getByRole('button'))
    expect((await screen.findByRole('tooltip', {}, { timeout: 1000 })).textContent).toBe('Minimise')
  })
})
