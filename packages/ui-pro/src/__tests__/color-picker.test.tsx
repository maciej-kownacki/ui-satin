import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { ColorPicker, ColorPickerPanel, formatHex, hsvToRgb, parseColor, rgbToHsv } from '../components/color-picker'

const area = () => screen.getByRole('slider', { name: 'Saturation and brightness' })
const hue = () => screen.getByRole('slider', { name: 'Hue' })
const hexField = () => screen.getByRole('textbox', { name: 'Hex colour' })

describe('colour maths', () => {
  it('reads pasted hex and rgb()', () => {
    expect(formatHex(parseColor('#abc')!)).toBe('#AABBCC')
    expect(formatHex(parseColor('abc')!)).toBe('#AABBCC')
    expect(formatHex(parseColor('  #1f6feb ')!)).toBe('#1F6FEB')
    expect(formatHex(parseColor('1F6FEB80')!, true)).toBe('#1F6FEB80')
    expect(formatHex(parseColor('rgb(31, 111, 235)')!)).toBe('#1F6FEB')
    expect(formatHex(parseColor('rgba(31,111,235,0.5)')!, true)).toBe('#1F6FEB80')
    expect(formatHex(parseColor('rgb(100% 0% 0% / 50%)')!, true)).toBe('#FF000080')
    for (const bad of ['', '#ab', 'abcde', '#ggg', 'rgb(1,2)', 'rgb(300,0,0)', 'blue']) expect(parseColor(bad)).toBeNull()
  })

  it('round-trips rgb through hsv', () => {
    for (const hex of ['#1F6FEB', '#EF4444', '#000000', '#FFFFFF', '#64748B', '#0EA5E9']) {
      expect(formatHex(hsvToRgb(rgbToHsv(parseColor(hex)!)))).toBe(hex)
    }
  })
})

describe('ColorPickerPanel', () => {
  it('picks swatches with the arrow keys, one tab stop, the checked one carrying it', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#EF4444" onChange={onChange} />)
    const group = screen.getByRole('radiogroup', { name: 'Popular' })
    const red = within(group).getByRole('radio', { name: 'Red' })
    expect(red.getAttribute('aria-checked')).toBe('true')
    // Under the hex field: from the field, Tab lands on the checked swatch.
    await user.click(screen.getByRole('textbox'))
    await user.tab()
    expect(document.activeElement).toBe(red)
    await user.keyboard('{ArrowRight}')
    const orange = within(group).getByRole('radio', { name: 'Orange' })
    expect(document.activeElement).toBe(orange)
    expect(orange.getAttribute('aria-checked')).toBe('true')
    expect(onChange).toHaveBeenLastCalledWith('#F97316')
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(within(group).getByRole('radio', { name: 'Blue' }))
    expect(onChange).toHaveBeenLastCalledWith('#3B82F6')
    await user.keyboard('{End}')
    expect(onChange).toHaveBeenLastCalledWith('#64748B')
    // One tab stop: Shift+Tab leaves the group for the hex field above it.
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(screen.getByRole('textbox'))
  })

  it('checks no swatch for a custom colour', () => {
    renderWithSatin(<ColorPickerPanel defaultValue="#123456" />)
    expect(screen.queryAllByRole('radio').filter((r) => r.getAttribute('aria-checked') === 'true')).toHaveLength(0)
    expect(screen.getAllByRole('radio').filter((r) => r.tabIndex === 0)).toHaveLength(1)
  })

  it('moves the area with the arrow keys, ten at a time with Shift', async () => {
    const onChange = vi.fn()
    const onCommit = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#FF0000" onChange={onChange} onCommit={onCommit} />)
    expect(area().getAttribute('aria-valuetext')).toBe('Saturation 100%, brightness 100%')
    area().focus()
    await user.keyboard('{ArrowLeft}')
    expect(area().getAttribute('aria-valuetext')).toBe('Saturation 99%, brightness 100%')
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
    expect(area().getAttribute('aria-valuetext')).toBe('Saturation 99%, brightness 90%')
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onCommit).toHaveBeenCalledTimes(2)
    expect(hexField()).toHaveProperty('value', onChange.mock.lastCall![0])
  })

  it('keeps the hue through grey', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#1F6FEB" onChange={onChange} />)
    const before = hue().getAttribute('aria-valuenow')
    area().focus()
    for (let i = 0; i < 10; i++) await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    expect(area().getAttribute('aria-valuetext')).toMatch(/^Saturation 0%/)
    expect(hue().getAttribute('aria-valuenow')).toBe(before)
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    const back = rgbToHsv(parseColor(onChange.mock.lastCall![0])!)
    expect(Math.abs(back.h - Number(before))).toBeLessThan(3)
  })

  it('keeps the hue when a controlled value goes grey and comes back', () => {
    function Controlled() {
      const [value, setValue] = React.useState('#1F6FEB')
      return (
        <>
          <button type="button" onClick={() => setValue('#808080')}>Grey</button>
          <ColorPickerPanel value={value} onChange={setValue} />
        </>
      )
    }
    renderWithSatin(<Controlled />)
    const before = hue().getAttribute('aria-valuenow')
    fireEvent.click(screen.getByRole('button', { name: 'Grey' }))
    expect(hexField()).toHaveProperty('value', '#808080')
    expect(hue().getAttribute('aria-valuenow')).toBe(before)
  })

  it('applies six digits as typed, short hex and rgb() on Enter', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#000000" onChange={onChange} />)
    await user.clear(hexField())
    await user.type(hexField(), '#22c55e')
    expect(onChange).toHaveBeenLastCalledWith('#22C55E')
    expect(screen.getByRole('radio', { name: 'Green' }).getAttribute('aria-checked')).toBe('true')

    await user.clear(hexField())
    await user.type(hexField(), 'abc')
    expect(onChange).toHaveBeenLastCalledWith('#22C55E')
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenLastCalledWith('#AABBCC')
    expect(hexField()).toHaveProperty('value', '#AABBCC')

    await user.clear(hexField())
    await user.type(hexField(), 'rgb(31, 111, 235)')
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenLastCalledWith('#1F6FEB')
  })

  it('marks an unreadable hex invalid, keeps the colour, and Escape puts it back', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#1F6FEB" onChange={onChange} />)
    await user.clear(hexField())
    await user.type(hexField(), 'zzz{Enter}')
    expect(hexField().getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Enter a hex like #1F6FEB or rgb(31, 111, 235)')).toBeTruthy()
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(hexField()).toHaveProperty('value', '#1F6FEB')
    expect(hexField().getAttribute('aria-invalid')).toBeNull()
  })

  it('adds two digits for opacity below 100%', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel alpha defaultValue="#1F6FEB" onChange={onChange} />)
    const opacity = screen.getByRole('slider', { name: 'Opacity' })
    expect(opacity.getAttribute('aria-valuetext')).toBe('100%')
    opacity.focus()
    await user.keyboard('{ArrowLeft}')
    expect(onChange).toHaveBeenLastCalledWith('#1F6FEBFC')
    expect(opacity.getAttribute('aria-valuetext')).toBe('99%')
  })

  it('says its words through the labels', () => {
    renderWithSatin(<ColorPickerPanel defaultValue="#EF4444" />, {
      labels: {
        colorPickerSwatches: 'Próbki',
        colorPickerSwatchName: (id) => (id === 'red' ? 'Czerwony' : id),
        colorPickerArea: 'Nasycenie i jasność',
        colorPickerHue: 'Odcień',
      },
    })
    expect(screen.getByRole('radiogroup', { name: 'Próbki' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Czerwony' })).toBeTruthy()
    expect(screen.getByRole('slider', { name: 'Nasycenie i jasność' })).toBeTruthy()
    expect(screen.getByRole('slider', { name: 'Odcień' })).toBeTruthy()
  })
})

describe('ColorPicker', () => {
  it('names the trigger by the label and the swatch, and opens a popover titled by the label', async () => {
    const { user } = renderWithSatin(<ColorPicker label="Tag colour" defaultValue="#3B82F6" />)
    const trigger = screen.getByRole('button', { name: 'Tag colour: Blue' })
    await user.click(trigger)
    expect(screen.getByRole('dialog', { name: 'Tag colour' })).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Blue' }))
  })

  it('opens on the area when no swatch matches the colour', async () => {
    const { user } = renderWithSatin(<ColorPicker label="Accent" defaultValue="#123456" />)
    await user.click(screen.getByRole('button', { name: 'Accent: #123456' }))
    expect(screen.getByRole('radiogroup', { name: 'Popular' }).querySelector('[aria-checked="true"]')).toBeNull()
    expect(document.activeElement).toBe(area())
  })

  it('keeps an edge on a white swatch and on the area thumb', () => {
    renderWithSatin(<ColorPickerPanel defaultValue="#FFFFFF" swatches={[{ value: '#FFFFFF', name: 'White' }]} />)
    expect(screen.getByRole('radio', { name: 'White' }).style.boxShadow).toContain('var(--border-strong)')
    expect(area().className).toContain('border-border-strong')
  })

  it('records a recent colour once, when the popover closes on a new one', async () => {
    const onRecentChange = vi.fn()
    const onCommit = vi.fn()
    const { user } = renderWithSatin(<ColorPicker label="Tag colour" defaultValue="#3B82F6" onRecentChange={onRecentChange} onCommit={onCommit} />)
    await user.click(screen.getByRole('button', { name: 'Tag colour: Blue' }))
    expect(screen.queryByRole('group', { name: 'Recent' })).toBeNull()
    await user.click(screen.getByRole('radio', { name: 'Red' }))
    await user.click(screen.getByRole('radio', { name: 'Teal' }))
    expect(onRecentChange).not.toHaveBeenCalled()
    expect(onCommit).toHaveBeenLastCalledWith('#14B8A6')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onRecentChange).toHaveBeenCalledTimes(1)
    expect(onRecentChange).toHaveBeenLastCalledWith(['#14B8A6'])
    const trigger = screen.getByRole('button', { name: 'Tag colour: Teal' })
    expect(document.activeElement).toBe(trigger)

    // Opening and closing without a change records nothing.
    await user.click(trigger)
    const recent = screen.getByRole('group', { name: 'Recent' })
    expect(within(recent).getByRole('button', { name: 'Teal, #14B8A6' })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(onRecentChange).toHaveBeenCalledTimes(1)
  })

  it('keeps the popover open on Escape while the hex field is mid-edit', async () => {
    const { user } = renderWithSatin(<ColorPicker label="Accent" defaultValue="#3B82F6" />)
    await user.click(screen.getByRole('button', { name: 'Accent: Blue' }))
    await user.clear(hexField())
    await user.type(hexField(), '12')
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Accent' })).toBeTruthy()
    expect(hexField()).toHaveProperty('value', '#3B82F6')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows the hex for a custom colour', () => {
    renderWithSatin(<ColorPicker label="Accent" value="#123456" alpha />)
    expect(screen.getByRole('button', { name: 'Accent: #123456' })).toBeTruthy()
  })

  it('records recents and commits on close when the app controls open', async () => {
    const onRecentChange = vi.fn()
    const onCommit = vi.fn()
    function Controlled() {
      const [open, setOpen] = React.useState(false)
      return (
        <>
          <button type="button" onClick={() => setOpen((o) => !o)}>
            Toggle
          </button>
          <ColorPicker label="Tag colour" defaultValue="#3B82F6" open={open} onRecentChange={onRecentChange} onCommit={onCommit} />
        </>
      )
    }
    const { user } = renderWithSatin(<Controlled />)
    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    expect(screen.getByRole('dialog', { name: 'Tag colour' })).toBeTruthy()
    // Six digits apply as typed without settling: the close commits them.
    await user.clear(hexField())
    await user.type(hexField(), '#22C55E')
    expect(onCommit).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit).toHaveBeenLastCalledWith('#22C55E')
    expect(onRecentChange).toHaveBeenCalledTimes(1)
    expect(onRecentChange).toHaveBeenLastCalledWith(['#22C55E'])

    // Reopened and closed by the app without a change: nothing more.
    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onRecentChange).toHaveBeenCalledTimes(1)
  })

  it('applies a pasted short hex once when a press outside closes the popover', async () => {
    const onRecentChange = vi.fn()
    const onCommit = vi.fn()
    const { user } = renderWithSatin(<ColorPicker label="Tag colour" defaultValue="#3B82F6" onRecentChange={onRecentChange} onCommit={onCommit} />)
    await user.click(screen.getByRole('button', { name: 'Tag colour: Blue' }))
    await user.click(hexField())
    await user.clear(hexField())
    await user.paste('#f00')
    expect(onCommit).not.toHaveBeenCalled()
    // The press outside closes the popover before the field's blur arrives (as on touch).
    const field = hexField()
    fireEvent.pointerDown(document.body)
    fireEvent.click(document.body)
    fireEvent.blur(field)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit).toHaveBeenLastCalledWith('#FF0000')
    expect(onRecentChange).toHaveBeenCalledTimes(1)
    expect(onRecentChange).toHaveBeenLastCalledWith(['#FF0000'])
    expect(screen.getByRole('button', { name: 'Tag colour: #FF0000' })).toBeTruthy()
  })

  it('lays the swatches out eight to a row', () => {
    renderWithSatin(<ColorPickerPanel defaultValue="#3B82F6" />)
    expect(screen.getByRole('radiogroup', { name: 'Popular' }).style.gridTemplateColumns).toMatch(/^repeat\(8, minmax\(0(px)?, 1fr\)\)$/)
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<ColorPicker label="Tag colour" defaultValue="#3B82F6" alpha defaultOpen defaultRecentColors={['#EF4444', '#123456']} />, { theme })
    await expectNoAxeViolations()
  })
})
