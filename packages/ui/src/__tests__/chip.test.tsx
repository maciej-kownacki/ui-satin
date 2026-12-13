import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Chip, ChipAvatar } from '../components/chip'

describe('Chip', () => {
  it('is a plain button with no state by default', async () => {
    const onClick = vi.fn()
    const { user } = renderWithSatin(<Chip onClick={onClick}>Design</Chip>)
    const chip = screen.getByRole('button', { name: 'Design' })
    expect(chip.hasAttribute('aria-pressed')).toBe(false)
    expect(chip.hasAttribute('data-selected')).toBe(false)
    await user.tab()
    expect(document.activeElement).toBe(chip)
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('says selected with aria-pressed and data-selected', () => {
    const { rerender } = renderWithSatin(<Chip selected={false}>Design</Chip>)
    const chip = screen.getByRole('button', { name: 'Design' })
    expect(chip.getAttribute('aria-pressed')).toBe('false')
    expect(chip.hasAttribute('data-selected')).toBe(false)
    rerender(<Chip selected>Design</Chip>)
    expect(chip.getAttribute('aria-pressed')).toBe('true')
    expect(chip.hasAttribute('data-selected')).toBe(true)
  })

  it('with role="radio" uses aria-checked, not aria-pressed', () => {
    renderWithSatin(
      <div role="radiogroup" aria-label="Categories">
        <Chip role="radio" selected>
          All
        </Chip>
        <Chip role="radio" selected={false}>
          Design
        </Chip>
      </div>,
    )
    const all = screen.getByRole('radio', { name: 'All' })
    expect(all.getAttribute('aria-checked')).toBe('true')
    expect(all.hasAttribute('aria-pressed')).toBe(false)
    expect(screen.getByRole('radio', { name: 'Design' }).getAttribute('aria-checked')).toBe('false')
  })

  it('with aria-haspopup sets neither aria-pressed nor aria-checked, only data-selected', () => {
    renderWithSatin(
      <Chip selected aria-haspopup="menu" aria-expanded={false}>
        More
      </Chip>,
    )
    const chip = screen.getByRole('button', { name: 'More' })
    expect(chip.hasAttribute('aria-pressed')).toBe(false)
    expect(chip.hasAttribute('aria-checked')).toBe(false)
    expect(chip.hasAttribute('data-selected')).toBe(true)
  })

  it('with onRemove marks the span data-selected only', () => {
    renderWithSatin(
      <Chip selected onRemove={() => {}}>
        Design
      </Chip>,
    )
    const remove = screen.getByRole('button', { name: 'Remove Design' })
    const chip = remove.closest('[data-slot="chip"]')!
    expect(chip.tagName).toBe('SPAN')
    expect(chip.hasAttribute('data-selected')).toBe(true)
    expect(chip.hasAttribute('aria-pressed')).toBe(false)
    expect(remove.hasAttribute('aria-pressed')).toBe(false)
  })

  it('takes the theme radius, not a pill: radius-lg at md, radius-md at sm, radius-xs inside', () => {
    renderWithSatin(
      <>
        <Chip>Design</Chip>
        <Chip size="sm" avatar={<ChipAvatar initials="AK" />} onRemove={() => {}}>
          Anna
        </Chip>
      </>,
    )
    const md = screen.getByRole('button', { name: 'Design' })
    expect(md.className).toContain('rounded-lg')
    expect(md.className).not.toContain('rounded-pill')
    const remove = screen.getByRole('button', { name: 'Remove Anna' })
    const sm = remove.closest('[data-slot="chip"]')!
    expect(sm.className).toContain('rounded-md')
    expect(remove.className).toContain('rounded-xs')
    expect(sm.querySelector('[data-slot="chip-avatar"] > span')!.className).toContain('rounded-xs')
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(
      <>
        <div role="radiogroup" aria-label="Categories">
          {['All', 'Design', 'Developer tools'].map((name, i) => (
            <Chip key={name} role="radio" selected={i === 0} tabIndex={i === 0 ? 0 : -1} variant={i === 2 ? 'outline' : 'subtle'}>
              {name}
            </Chip>
          ))}
        </div>
        <Chip selected>Pressed</Chip>
        <Chip selected tone="brand" variant="outline">
          Brand
        </Chip>
      </>,
      { theme },
    )
    await expectNoAxeViolations()
  })
})
