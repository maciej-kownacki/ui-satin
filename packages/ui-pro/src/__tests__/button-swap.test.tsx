import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { ButtonGroup } from '@uisatin/ui/button-group'
import { ButtonSwap } from '../components/button-swap'

describe('ButtonSwap', () => {
  it('is a button named by its stable aria-label, with both labels hidden from screen readers', () => {
    const { container } = renderWithSatin(<ButtonSwap label="Upgrade" swapLabel="$12 a month" aria-label="Upgrade for $12 a month" />)
    const button = screen.getByRole('button', { name: 'Upgrade for $12 a month' })
    expect(button.getAttribute('data-slot')).toBe('button-swap')
    const labels = container.querySelectorAll('[data-slot="button-swap-label"]')
    expect([...labels].map((l) => [l.getAttribute('data-label'), l.textContent, l.getAttribute('aria-hidden')])).toEqual([
      ['current', 'Upgrade', 'true'],
      ['next', '$12 a month', 'true'],
    ])
  })

  it('takes its name from a string label when no aria-label is given', () => {
    renderWithSatin(<ButtonSwap label="Follow" swapLabel="It’s free" />)
    expect(screen.getByRole('button', { name: 'Follow' })).toBeTruthy()
  })

  it('stacks both labels in one grid cell, so nothing measures them', () => {
    const { container } = renderWithSatin(<ButtonSwap label="Follow" swapLabel="It’s free" />)
    const cell = container.querySelector('[data-slot="button-swap-labels"]')!
    expect(cell.children).toHaveLength(2)
    expect(container.querySelector('[style]')).toBeNull()
  })

  it('is built on Button: its variant, size and shape, and a ButtonGroup’s defaults', () => {
    const { rerender } = renderWithSatin(<ButtonSwap label="Follow" swapLabel="It’s free" variant="secondary" size="xs" shape="rounded" />)
    const button = screen.getByRole('button', { name: 'Follow' })
    expect(button.getAttribute('data-variant')).toBe('secondary')
    expect(button.getAttribute('data-size')).toBe('xs')
    expect(button.className).toContain('rounded-pill')
    rerender(
      <ButtonGroup size="lg" variant="tertiary">
        <ButtonSwap label="Follow" swapLabel="It’s free" />
      </ButtonGroup>,
    )
    const grouped = screen.getByRole('button', { name: 'Follow' })
    expect(grouped.getAttribute('data-size')).toBe('lg')
    expect(grouped.getAttribute('data-variant')).toBe('tertiary')
  })

  it('runs onClick from a click, Enter and Space', async () => {
    const onClick = vi.fn()
    const { user } = renderWithSatin(<ButtonSwap label="Follow" swapLabel="It’s free" onClick={onClick} />)
    await user.click(screen.getByRole('button', { name: 'Follow' }))
    await user.tab()
    await user.tab({ shift: true })
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onClick).toHaveBeenCalledTimes(3)
  })

  it('looks pressed while Space is held, and lets go on keyup or blur', () => {
    const onKeyDown = vi.fn()
    renderWithSatin(<ButtonSwap label="Follow" swapLabel="It’s free" onKeyDown={onKeyDown} />)
    const button = screen.getByRole('button', { name: 'Follow' })
    button.focus()
    fireEvent.keyDown(button, { key: ' ' })
    expect(button.hasAttribute('data-pressed')).toBe(true)
    expect(onKeyDown).toHaveBeenCalled()
    fireEvent.keyUp(button, { key: ' ' })
    expect(button.hasAttribute('data-pressed')).toBe(false)
    fireEvent.keyDown(button, { key: ' ' })
    fireEvent.blur(button)
    expect(button.hasAttribute('data-pressed')).toBe(false)
    fireEvent.keyDown(button, { key: 'Enter' })
    expect(button.hasAttribute('data-pressed')).toBe(false)
  })

  it('keeps Button’s disabled and busy states', async () => {
    const onClick = vi.fn()
    const { rerender, user } = renderWithSatin(<ButtonSwap label="Follow" swapLabel="It’s free" aria-disabled onClick={onClick} />)
    const button = screen.getByRole('button', { name: 'Follow' })
    expect(button.hasAttribute('data-disabled')).toBe(true)
    await user.click(button)
    expect(onClick).not.toHaveBeenCalled()
    rerender(<ButtonSwap label="Follow" swapLabel="It’s free" loading />)
    expect(screen.getByRole('button', { name: 'Follow' }).getAttribute('aria-busy')).toBe('true')
  })

  it('passes ref and other props to the button', () => {
    const ref = React.createRef<HTMLButtonElement>()
    renderWithSatin(<ButtonSwap ref={ref} label="Follow" swapLabel="It’s free" type="submit" data-testid="swap" />)
    expect(ref.current?.tagName).toBe('BUTTON')
    expect(ref.current?.getAttribute('type')).toBe('submit')
    expect(screen.getByTestId('swap')).toBe(ref.current)
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<ButtonSwap label="Upgrade" swapLabel="$12 a month" aria-label="Upgrade for $12 a month" />, { theme })
    await expectNoAxeViolations()
  })
})
