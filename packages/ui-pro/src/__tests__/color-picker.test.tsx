import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin, setReducedMotion } from 'satin-test'
import { ColorPicker, ColorPickerPanel, formatHex, hslToRgb, hsvToRgb, parseColor, rgbToHsl, rgbToHsv } from '../components/color-picker'

const area = () => screen.getByRole('slider', { name: 'Saturation and brightness' })
const hue = () => screen.getByRole('slider', { name: 'Hue' })
const hexField = () => screen.getByRole('textbox', { name: 'Hex colour' })
const field = (name: string) => screen.getByRole('textbox', { name }) as HTMLInputElement
const formatSelect = () => screen.getByRole('combobox', { name: 'Colour format' })
/** Picks a format in the Select with the keyboard, as its own tests do. */
async function chooseFormat(user: ReturnType<typeof renderWithSatin>['user'], name: string) {
  formatSelect().focus()
  await user.keyboard('{Enter}')
  await user.click(screen.getByRole('option', { name }))
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
}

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

  it('round-trips rgb through hsv and hsl', () => {
    for (const hex of ['#1F6FEB', '#EF4444', '#000000', '#FFFFFF', '#64748B', '#0EA5E9']) {
      expect(formatHex(hsvToRgb(rgbToHsv(parseColor(hex)!)))).toBe(hex)
      expect(formatHex(hslToRgb(rgbToHsl(parseColor(hex)!)))).toBe(hex)
    }
    const hsl = rgbToHsl(parseColor('#1F6FEB')!)
    expect([Math.round(hsl.h), Math.round(hsl.s), Math.round(hsl.l)]).toEqual([216, 84, 52])
    expect(formatHex(hslToRgb({ h: 0, s: 100, l: 50, a: 1 }))).toBe('#FF0000')
    expect(rgbToHsl(parseColor('#808080')!).s).toBe(0)
  })
})

describe('ColorPickerPanel', () => {
  it('picks swatches with the arrow keys, one tab stop, the checked one carrying it', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#EF4444" onChange={onChange} />)
    const group = screen.getByRole('radiogroup', { name: 'Recent' })
    const red = within(group).getByRole('radio', { name: 'Red' })
    expect(red.getAttribute('aria-checked')).toBe('true')
    // Under the value row: from the hex field, Tab goes to Copy, then the checked swatch.
    await user.click(screen.getByRole('textbox'))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Copy color' }))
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
    // One tab stop: Shift+Tab leaves the group for Copy, at the end of the hex field above it.
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Copy color' }))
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
    expect(hexField()).toHaveProperty('value', onChange.mock.lastCall![0].slice(1))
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
    expect(hexField()).toHaveProperty('value', '808080')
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
    expect(hexField()).toHaveProperty('value', 'AABBCC')

    await user.clear(hexField())
    await user.type(hexField(), 'rgb(31, 111, 235)')
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenLastCalledWith('#1F6FEB')
  })

  it('shows the hex without #, and keeps the opacity when six digits are typed', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel alpha defaultValue="#1F6FEB80" onChange={onChange} />)
    expect(hexField()).toHaveProperty('value', '1F6FEB')
    expect(field('Opacity percent').value).toBe('50')
    await user.clear(hexField())
    await user.type(hexField(), '22C55E')
    expect(onChange).toHaveBeenLastCalledWith('#22C55E80')
    await user.clear(hexField())
    await user.type(hexField(), '#22C55E40')
    expect(onChange).toHaveBeenLastCalledWith('#22C55E40')
    expect(field('Opacity percent').value).toBe('25')
  })

  it('marks an unreadable hex invalid, keeps the colour, and Escape puts it back', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#1F6FEB" onChange={onChange} />)
    await user.clear(hexField())
    await user.type(hexField(), 'zzz{Enter}')
    expect(hexField().getAttribute('aria-invalid')).toBe('true')
    const message = screen.getByText('Enter a hex like #1F6FEB or rgb(31, 111, 235)')
    expect(hexField().getAttribute('aria-describedby')).toContain(message.id)
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(hexField()).toHaveProperty('value', '1F6FEB')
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

  it('switches the fields with the format, Hex by default', async () => {
    const onFormatChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#1F6FEB" onFormatChange={onFormatChange} />)
    expect(formatSelect().textContent).toContain('Hex')
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(screen.getByRole('group').querySelectorAll('input')).toHaveLength(1)

    await chooseFormat(user, 'RGB')
    expect(onFormatChange).toHaveBeenLastCalledWith('rgb')
    expect([field('Red'), field('Green'), field('Blue')].map((f) => f.value)).toEqual(['31', '111', '235'])
    expect(field('Red').inputMode).toBe('numeric')
    expect(screen.queryByRole('textbox', { name: 'Hex colour' })).toBeNull()

    await chooseFormat(user, 'HSL')
    expect([field('Hue degrees'), field('Saturation'), field('Lightness')].map((f) => f.value)).toEqual(['216', '84', '52'])

    await chooseFormat(user, 'HSB')
    expect([field('Hue degrees'), field('Saturation'), field('Brightness')].map((f) => f.value)).toEqual(['216', '87', '92'])

    await chooseFormat(user, 'CSS')
    expect(field('CSS colour').value).toBe('rgb(31, 111, 235)')
    expect(onFormatChange.mock.calls.map(([f]) => f)).toEqual(['rgb', 'hsl', 'hsb', 'css'])
  })

  it('applies RGB channels as typed, takes digits only, clamps on Enter and commits once', async () => {
    const onChange = vi.fn()
    const onCommit = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#000000" defaultFormat="rgb" onChange={onChange} onCommit={onCommit} />)
    await user.clear(field('Red'))
    await user.type(field('Red'), '2x5')
    expect(field('Red').value).toBe('25')
    expect(onChange).toHaveBeenLastCalledWith('#190000')
    expect(onCommit).not.toHaveBeenCalled()
    await user.type(field('Red'), '5{Enter}')
    expect(onChange).toHaveBeenLastCalledWith('#FF0000')
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit).toHaveBeenLastCalledWith('#FF0000')

    // Past 255: "30" applied as typed, "300" not, then clamped on Enter.
    await user.clear(field('Green'))
    await user.type(field('Green'), '300')
    expect(onChange).toHaveBeenLastCalledWith('#FF1E00')
    await user.keyboard('{Enter}')
    expect(field('Green').value).toBe('255')
    expect(onChange).toHaveBeenLastCalledWith('#FFFF00')
    expect(onCommit).toHaveBeenCalledTimes(2)

    // Empty goes back on blur, nothing applied.
    await user.clear(field('Blue'))
    await user.tab()
    expect(field('Blue').value).toBe('0')
    expect(onCommit).toHaveBeenCalledTimes(2)
  })

  it('steps a number with the arrows, ten with Shift, clamped, and commits', async () => {
    const onCommit = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#FA0000" defaultFormat="rgb" onCommit={onCommit} />)
    field('Red').focus()
    await user.keyboard('{ArrowUp}')
    expect(field('Red').value).toBe('251')
    expect(onCommit).toHaveBeenLastCalledWith('#FB0000')
    await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
    expect(field('Red').value).toBe('255')
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
    expect(field('Red').value).toBe('245')
    expect(onCommit).toHaveBeenLastCalledWith('#F50000')
    expect(onCommit).toHaveBeenCalledTimes(3)
    // At the end: no change, no commit.
    field('Green').focus()
    await user.keyboard('{ArrowDown}')
    expect(field('Green').value).toBe('0')
    expect(onCommit).toHaveBeenCalledTimes(3)
  })

  it('sets HSL and keeps the hue through grey', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#1F6FEB" defaultFormat="hsl" onChange={onChange} />)
    await user.clear(field('Lightness'))
    await user.type(field('Lightness'), '50{Enter}')
    expect(Math.round(rgbToHsl(parseColor(onChange.mock.lastCall![0])!).l)).toBe(50)
    await user.clear(field('Saturation'))
    await user.type(field('Saturation'), '0{Enter}')
    expect(field('Hue degrees').value).toBe('216')
    expect(hue().getAttribute('aria-valuenow')).toBe('216')
    await user.clear(field('Saturation'))
    await user.type(field('Saturation'), '100{Enter}')
    expect(Math.round(rgbToHsv(parseColor(onChange.mock.lastCall![0])!).h)).toBe(216)
  })

  it('keeps the HSL saturation through lightness 100 and back', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#1F6FEB" defaultFormat="hsl" onChange={onChange} />)
    field('Lightness').focus()
    for (let i = 0; i < 5; i++) await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
    expect(field('Lightness').value).toBe('100')
    expect(onChange).toHaveBeenLastCalledWith('#FFFFFF')
    expect(field('Saturation').value).toBe('84')
    await user.clear(field('Lightness'))
    await user.type(field('Lightness'), '50{Enter}')
    const back = rgbToHsl(parseColor(onChange.mock.lastCall![0])!)
    expect(Math.round(back.s)).toBe(84)
    expect(Math.round(back.h)).toBe(216)
  })

  it('sets HSB as the panel\'s own hue, saturation and brightness', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#FF0000" defaultFormat="hsb" onChange={onChange} />)
    await user.clear(field('Hue degrees'))
    await user.type(field('Hue degrees'), '120')
    expect(onChange).toHaveBeenLastCalledWith('#00FF00')
    expect(hue().getAttribute('aria-valuenow')).toBe('120')
    await user.clear(field('Brightness'))
    await user.type(field('Brightness'), '0{Enter}')
    expect(onChange).toHaveBeenLastCalledWith('#000000')
    // Black keeps the hue and the saturation.
    expect(field('Hue degrees').value).toBe('120')
    expect(field('Saturation').value).toBe('100')
    await user.clear(field('Brightness'))
    await user.type(field('Brightness'), '100{Enter}')
    expect(onChange).toHaveBeenLastCalledWith('#00FF00')
  })

  it('reads a CSS colour, its alpha too, and marks one it can\'t read', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel alpha defaultValue="#1F6FEB" defaultFormat="css" onChange={onChange} />)
    expect(field('CSS colour').value).toBe('rgb(31, 111, 235)')
    await user.clear(field('CSS colour'))
    await user.type(field('CSS colour'), '#f00{Enter}')
    expect(onChange).toHaveBeenLastCalledWith('#FF0000')
    expect(field('CSS colour').value).toBe('rgb(255, 0, 0)')
    await user.clear(field('CSS colour'))
    await user.type(field('CSS colour'), 'rgba(0, 0, 255, 0.5){Enter}')
    expect(onChange).toHaveBeenLastCalledWith('#0000FF80')
    expect(field('Opacity percent').value).toBe('50')
    await user.clear(field('CSS colour'))
    await user.type(field('CSS colour'), 'blue{Enter}')
    expect(field('CSS colour').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Enter a colour like rgb(31, 111, 235) or #1F6FEB')).toBeTruthy()
    expect(onChange).toHaveBeenLastCalledWith('#0000FF80')
  })

  it('keeps the % field and the opacity slider in step', async () => {
    const onChange = vi.fn()
    const { user } = renderWithSatin(<ColorPickerPanel alpha defaultValue="#1F6FEB" onChange={onChange} />)
    const opacity = screen.getByRole('slider', { name: 'Opacity' })
    const percent = field('Opacity percent')
    expect(percent.value).toBe('100')
    expect(percent.closest('[data-slot="input-field"]')!.textContent).toContain('%')
    await user.clear(percent)
    await user.type(percent, '50')
    expect(onChange).toHaveBeenLastCalledWith('#1F6FEB80')
    expect(opacity.getAttribute('aria-valuenow')).toBe('50')
    opacity.focus()
    await user.keyboard('{ArrowLeft}')
    expect(field('Opacity percent').value).toBe('49')
  })

  it('has no % field without alpha', () => {
    renderWithSatin(<ColorPickerPanel defaultValue="#1F6FEB" defaultFormat="rgb" />)
    expect(screen.queryByRole('textbox', { name: 'Opacity percent' })).toBeNull()
    expect(screen.getAllByRole('textbox')).toHaveLength(3)
  })

  describe('Copy', () => {
    // After render: user-event puts its own clipboard on navigator when it is set up.
    const mockClipboard = (writeText: (text: string) => Promise<void>) => {
      const spy = vi.fn(writeText)
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: spy }, configurable: true })
      return spy
    }
    const copyButton = () => screen.getByRole('button', { name: 'Copy color' })
    const live = () => copyButton().parentElement!.querySelector('[aria-live="polite"]')!

    it.each([
      ['hex', '#1F6FEB', '#1F6FEB80'],
      ['rgb', 'rgb(31, 111, 235)', 'rgba(31, 111, 235, 0.5)'],
      ['css', 'rgb(31, 111, 235)', 'rgba(31, 111, 235, 0.5)'],
      ['hsl', 'hsl(216, 84%, 52%)', 'hsla(216, 84%, 52%, 0.5)'],
      ['hsb', 'hsb(216, 87%, 92%)', 'hsba(216, 87%, 92%, 0.5)'],
    ] as const)('copies %s as it shows it, the opacity only below 100%%', async (format, opaque, seeThrough) => {
      const { user, unmount } = renderWithSatin(<ColorPickerPanel defaultValue="#1F6FEB" defaultFormat={format} />)
      let writeText = mockClipboard(async () => {})
      await user.click(copyButton())
      expect(writeText).toHaveBeenLastCalledWith(opaque)
      unmount()
      const second = renderWithSatin(<ColorPickerPanel alpha defaultValue="#1F6FEB80" defaultFormat={format} />)
      writeText = mockClipboard(async () => {})
      await second.user.click(copyButton())
      expect(writeText).toHaveBeenLastCalledWith(seeThrough)
    })

    it('puts Copy inside the hex field, and in its own segment before the % for channels', () => {
      const { unmount } = renderWithSatin(<ColorPickerPanel alpha defaultValue="#1F6FEB" />)
      expect(copyButton().closest('[data-slot="input-field"]')!.contains(hexField())).toBe(true)
      unmount()
      renderWithSatin(<ColorPickerPanel alpha defaultValue="#1F6FEB" defaultFormat="rgb" />)
      const segment = copyButton().closest('[data-slot="color-picker-copy-segment"]')!
      expect(segment).toBeTruthy()
      expect(segment.previousElementSibling!.contains(field('Blue'))).toBe(true)
      expect(segment.nextElementSibling!.contains(field('Opacity percent'))).toBe(true)
    })

    it('shows a check and says Copied for 1.5s, the timer starting over on another copy', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      try {
        const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#1F6FEB" />)
        const writeText = mockClipboard(async () => {})
        expect(copyButton().getAttribute('data-state')).toBe('idle')
        expect(live().textContent).toBe('')
        await user.click(copyButton())
        expect(copyButton().getAttribute('data-state')).toBe('copied')
        expect(live().textContent).toBe('Copied')
        expect(writeText).toHaveBeenCalledWith('#1F6FEB')
        await React.act(async () => vi.advanceTimersByTime(1000))
        await user.click(copyButton())
        await React.act(async () => vi.advanceTimersByTime(1000))
        // 2s after the first copy, 1s after the second: still copied.
        expect(copyButton().getAttribute('data-state')).toBe('copied')
        await React.act(async () => vi.advanceTimersByTime(600))
        expect(copyButton().getAttribute('data-state')).toBe('idle')
        expect(live().textContent).toBe('')
      } finally {
        vi.useRealTimers()
      }
    })

    it('says Copied again on a second copy within 1.5s', async () => {
      const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#1F6FEB" />)
      mockClipboard(async () => {})
      await user.click(copyButton())
      expect(live().textContent).toBe('Copied')
      const said: string[] = []
      const observer = new MutationObserver(() => said.push(live().textContent ?? ''))
      observer.observe(live(), { childList: true, characterData: true, subtree: true })
      await user.click(copyButton())
      await waitFor(() => expect(live().textContent).toBe('Copied'))
      observer.disconnect()
      // Cleared, then said again: a change a screen reader announces.
      expect(said).toEqual(['', 'Copied'])
    })

    it('sets nothing once unmounted before the clipboard answers', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      const timeout = vi.spyOn(globalThis, 'setTimeout')
      try {
        const { user, unmount } = renderWithSatin(<ColorPickerPanel defaultValue="#1F6FEB" />)
        let answer!: () => void
        mockClipboard(() => new Promise<void>((resolve) => (answer = resolve)))
        await user.click(copyButton())
        const before = timeout.mock.calls.length
        unmount()
        await act(async () => answer())
        expect(timeout.mock.calls.length).toBe(before)
        expect(error).not.toHaveBeenCalled()
      } finally {
        error.mockRestore()
        timeout.mockRestore()
      }
    })

    it('leaves out an opacity that rounds to 100%', async () => {
      const { user } = renderWithSatin(<ColorPickerPanel alpha defaultValue="#1F6FEBFE" defaultFormat="rgb" />)
      const writeText = mockClipboard(async () => {})
      await user.click(copyButton())
      expect(writeText).toHaveBeenLastCalledWith('rgb(31, 111, 235)')
    })

    it('says so when the clipboard refuses', async () => {
      const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#1F6FEB" />)
      mockClipboard(async () => {
        throw new Error('denied')
      })
      await user.click(copyButton())
      expect(copyButton().getAttribute('data-state')).toBe('failed')
      expect(live().textContent).toBe('Couldn’t copy the colour')
    })
  })

  it('says its words through the labels', () => {
    renderWithSatin(<ColorPickerPanel defaultValue="#EF4444" />, {
      labels: {
        colorPickerSwatches: 'Próbki',
        colorPickerSwatchName: (id) => (id === 'red' ? 'Czerwony' : id),
        colorPickerArea: 'Nasycenie i jasność',
        colorPickerHue: 'Odcień',
        colorPickerFormat: 'Format koloru',
        colorPickerRed: 'Czerwień',
      },
    })
    expect(screen.getByRole('combobox', { name: 'Format koloru' })).toBeTruthy()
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
    expect(screen.getByRole('radiogroup', { name: 'Recent' }).querySelector('[aria-checked="true"]')).toBeNull()
    expect(document.activeElement).toBe(area())
  })

  it('keeps an edge on a white swatch and on the area thumb', () => {
    renderWithSatin(<ColorPickerPanel defaultValue="#FFFFFF" swatches={[{ value: '#FFFFFF', name: 'White' }]} />)
    expect(screen.getByRole('radio', { name: 'White' }).style.boxShadow).toContain('var(--border-strong)')
    expect(area().className).toContain('border-border-strong')
    expect(area().closest('[data-slot="color-picker-area"]')!.className).toContain('rounded-xl')
  })

  it('shows one row of swatches, headed Recent, under the value row', async () => {
    const onCommit = vi.fn()
    const { user } = renderWithSatin(<ColorPicker label="Tag colour" defaultValue="#3B82F6" onCommit={onCommit} />)
    await user.click(screen.getByRole('button', { name: 'Tag colour: Blue' }))
    expect(screen.getAllByRole('radiogroup')).toHaveLength(1)
    expect(screen.getByRole('radio', { name: 'Teal' }).className).toContain('rounded-lg')
    expect(screen.getByRole('dialog', { name: 'Tag colour' }).className).toContain('rounded-2xl')
    expect(screen.getByRole('dialog', { name: 'Tag colour' }).className).not.toContain('rounded-xl')
    expect(screen.queryByRole('group', { name: 'Recent' })).toBeNull()
    expect(screen.getByText('Recent', { selector: 'span' }).getAttribute('aria-hidden')).toBe('true')
    await user.click(screen.getByRole('radio', { name: 'Teal' }))
    expect(onCommit).toHaveBeenLastCalledWith('#14B8A6')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tag colour: Teal' }))
  })

  it('keeps the popover open on Escape while the hex field is mid-edit', async () => {
    const { user } = renderWithSatin(<ColorPicker label="Accent" defaultValue="#3B82F6" />)
    await user.click(screen.getByRole('button', { name: 'Accent: Blue' }))
    await user.clear(hexField())
    await user.type(hexField(), '12')
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Accent' })).toBeTruthy()
    expect(hexField()).toHaveProperty('value', '3B82F6')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows the hex for a custom colour', () => {
    renderWithSatin(<ColorPicker label="Accent" value="#123456" alpha />)
    expect(screen.getByRole('button', { name: 'Accent: #123456' })).toBeTruthy()
  })

  it('commits on close when the app controls open', async () => {
    const onCommit = vi.fn()
    function Controlled() {
      const [open, setOpen] = React.useState(false)
      return (
        <>
          <button type="button" onClick={() => setOpen((o) => !o)}>
            Toggle
          </button>
          <ColorPicker label="Tag colour" defaultValue="#3B82F6" open={open} onCommit={onCommit} />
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

    // Reopened and closed by the app without a change: nothing more.
    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    expect(onCommit).toHaveBeenCalledTimes(1)
  })

  it('keeps the format across closing and opening', async () => {
    const { user } = renderWithSatin(<ColorPicker label="Accent" defaultValue="#3B82F6" />)
    await user.click(screen.getByRole('button', { name: 'Accent: Blue' }))
    await chooseFormat(user, 'RGB')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Accent: Blue' }))
    expect(field('Red').value).toBe('59')
  })

  it('keeps the popover open on Escape while a number field is mid-edit', async () => {
    const { user } = renderWithSatin(<ColorPicker label="Accent" defaultValue="#3B82F6" defaultFormat="rgb" />)
    await user.click(screen.getByRole('button', { name: 'Accent: Blue' }))
    await user.clear(field('Red'))
    await user.type(field('Red'), '300')
    // "30" applied as typed; Escape puts back the colour the edit began from.
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Accent' })).toBeTruthy()
    expect(field('Red').value).toBe('59')
    expect(field('Red').hasAttribute('data-dirty')).toBe(false)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it.each([
    ['rgb', 'Red', '12'],
    ['hex', 'Hex colour', '1F6FEB'],
  ] as const)('puts the colour back on Escape mid-edit in %s, with no commit, then closes on a second', async (format, name, typed) => {
    const onChange = vi.fn()
    const onCommit = vi.fn()
    const { user } = renderWithSatin(
      <ColorPicker label="Accent" defaultValue="#3B82F6" defaultFormat={format} onChange={onChange} onCommit={onCommit} />,
    )
    await user.click(screen.getByRole('button', { name: 'Accent: Blue' }))
    await user.clear(field(name))
    await user.type(field(name), typed)
    // In range, so it applied as typed, and the field still holds the edit.
    expect(onChange).toHaveBeenLastCalledWith(format === 'rgb' ? '#0C82F6' : '#1F6FEB')
    expect(field(name).hasAttribute('data-dirty')).toBe(true)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Accent' })).toBeTruthy()
    expect(onChange).toHaveBeenLastCalledWith('#3B82F6')
    expect(field(name).value).toBe(format === 'rgb' ? '59' : '3B82F6')
    expect(field(name).hasAttribute('data-dirty')).toBe(false)
    expect(onCommit).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('applies a number draft once when a press outside closes the popover', async () => {
    const onCommit = vi.fn()
    const { user } = renderWithSatin(<ColorPicker label="Tag colour" defaultValue="#3B82F6" defaultFormat="rgb" onCommit={onCommit} />)
    await user.click(screen.getByRole('button', { name: 'Tag colour: Blue' }))
    await user.clear(field('Red'))
    await user.type(field('Red'), '999')
    expect(onCommit).not.toHaveBeenCalled()
    const red = field('Red')
    fireEvent.pointerDown(document.body)
    fireEvent.click(document.body)
    fireEvent.blur(red)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit).toHaveBeenLastCalledWith('#FF82F6')
  })

  it('applies a pasted short hex once when a press outside closes the popover', async () => {
    const onCommit = vi.fn()
    const { user } = renderWithSatin(<ColorPicker label="Tag colour" defaultValue="#3B82F6" onCommit={onCommit} />)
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
    expect(screen.getByRole('button', { name: 'Tag colour: #FF0000' })).toBeTruthy()
  })

  it('lays the swatches out eight to a row', () => {
    renderWithSatin(<ColorPickerPanel defaultValue="#3B82F6" />)
    expect(screen.getByRole('radiogroup', { name: 'Recent' }).style.gridTemplateColumns).toMatch(/^repeat\(8, minmax\(0(px)?, 1fr\)\)$/)
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<ColorPicker label="Tag colour" defaultValue="#3B82F6" alpha defaultOpen />, { theme })
    await expectNoAxeViolations()
  })
})

describe('ColorPickerPanel, lens', () => {
  const lensEl = () => document.querySelector<HTMLElement>('[data-slot="color-picker-lens"]')
  const areaBox = () => area().closest<HTMLElement>('[data-slot="color-picker-area"]')!
  /** jsdom lays nothing out: a 200×160 area at (100, 50). */
  const place = () => {
    areaBox().getBoundingClientRect = () => new DOMRect(100, 50, 200, 160)
  }
  const lensAt = () => lensEl()!.style.transform

  it('shows over the area on hover, follows the pointer, and goes on leave', () => {
    renderWithSatin(<ColorPickerPanel defaultValue="#FF0000" />)
    place()
    expect(lensEl()).toBeNull()
    fireEvent.pointerOver(areaBox(), { clientX: 150, clientY: 90 })
    const lens = lensEl()!
    expect(lens).toBeTruthy()
    expect(lens.getAttribute('aria-hidden')).toBe('true')
    expect(lens.style.pointerEvents).toBe('none')
    expect(lens.parentElement).toBe(document.body)
    // Centred on the point: 72px, so 36px up and left of it.
    expect(lensAt()).toBe('translate(114px, 54px)')
    // The area's gradient at its size, magnified 2x so the point sits at the centre.
    expect(lens.innerHTML).toContain('scale(2)')
    expect(lens.innerHTML).toContain('translate(-64px, -44px)')
    const copy = lens.querySelector<HTMLElement>('.rounded-xl')!
    expect(copy.style.backgroundImage).toBe(areaBox().style.backgroundImage)
    expect([copy.style.width, copy.style.height]).toEqual(['200px', '160px'])
    expect(lens.querySelectorAll('[role], [tabindex], [aria-label]')).toHaveLength(0)
    // Glides: the magnet's 120ms on transform.
    expect(lens.style.transitionProperty).toBe('transform')
    expect(lens.style.transitionDuration).toBe('120ms')
    fireEvent.pointerMove(areaBox(), { clientX: 250, clientY: 150 })
    expect(lensEl()).toBe(lens)
    expect(lensAt()).toBe('translate(214px, 114px)')
    fireEvent.pointerLeave(areaBox())
    expect(lensEl()).toBeNull()
  })

  it('follows the thumb through a drag, and stays when the drag leaves the area', () => {
    renderWithSatin(<ColorPickerPanel defaultValue="#FF0000" />)
    place()
    fireEvent.pointerDown(areaBox(), { button: 0, clientX: 200, clientY: 130 })
    // Saturation 50%, brightness 50%: the thumb at (200, 130).
    expect(area().getAttribute('aria-valuetext')).toBe('Saturation 50%, brightness 50%')
    expect(lensAt()).toBe('translate(164px, 94px)')
    fireEvent.pointerLeave(areaBox())
    expect(lensEl()).toBeTruthy()
    // Past the edge, the thumb (and the lens) stops at it.
    fireEvent.pointerMove(areaBox(), { clientX: 400, clientY: 130 })
    expect(lensAt()).toBe('translate(264px, 94px)')
    fireEvent.pointerUp(areaBox(), { clientX: 400, clientY: 130 })
    expect(lensEl()).toBeNull()
  })

  it('goes back to the pointer when a drag ends over the area', () => {
    renderWithSatin(<ColorPickerPanel defaultValue="#FF0000" />)
    place()
    fireEvent.pointerDown(areaBox(), { button: 0, clientX: 200, clientY: 130 })
    fireEvent.pointerUp(areaBox(), { clientX: 210, clientY: 120 })
    expect(lensAt()).toBe('translate(174px, 84px)')
  })

  it('shows on the arrow keys from keyboard focus, and goes on Escape, blur and scroll', async () => {
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#FF0000" />)
    place()
    area().focus()
    expect(lensEl()).toBeNull()
    await user.keyboard('{ArrowLeft}')
    // Saturation 99%, brightness 100%: the thumb at (298, 50).
    expect(lensAt()).toBe('translate(262px, 14px)')
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
    expect(lensAt()).toBe('translate(262px, 30px)')
    await user.keyboard('{Escape}')
    expect(lensEl()).toBeNull()
    await user.keyboard('{ArrowLeft}')
    expect(lensEl()).toBeTruthy()
    act(() => {
      document.dispatchEvent(new Event('scroll'))
    })
    expect(lensEl()).toBeNull()
    await user.keyboard('{ArrowLeft}')
    expect(lensEl()).toBeTruthy()
    await user.tab()
    expect(lensEl()).toBeNull()
  })

  it('doesn\'t show on a key pressed after a click focused the thumb', async () => {
    const { user } = renderWithSatin(<ColorPickerPanel defaultValue="#FF0000" />)
    place()
    fireEvent.pointerDown(areaBox(), { button: 0, clientX: 200, clientY: 130 })
    fireEvent.pointerUp(areaBox(), { clientX: 400, clientY: 400 })
    expect(document.activeElement).toBe(area())
    expect(lensEl()).toBeNull()
    // As a browser has it after a click: focused, but not :focus-visible.
    const matches = Element.prototype.matches
    vi.spyOn(area(), 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector !== ':focus-visible' && matches.call(this, selector)
    } as Element['matches'])
    await user.keyboard('{ArrowLeft}')
    expect(lensEl()).toBeNull()
  })

  it('appears at once under reduced motion, its glide cut by the data-slot rule', () => {
    setReducedMotion(true)
    const animate = vi.spyOn(Element.prototype, 'animate')
    try {
      renderWithSatin(<ColorPickerPanel defaultValue="#FF0000" />)
      place()
      fireEvent.pointerOver(areaBox(), { clientX: 150, clientY: 90 })
      expect(lensEl()).toBeTruthy()
      // No fade-up; the transform transition is left to motion.css's rule on [data-slot].
      expect(animate).not.toHaveBeenCalled()
    } finally {
      animate.mockRestore()
    }
  })

  it('fades up when it appears with full motion', () => {
    const animate = vi.spyOn(Element.prototype, 'animate')
    try {
      renderWithSatin(<ColorPickerPanel defaultValue="#FF0000" />)
      place()
      fireEvent.pointerOver(areaBox(), { clientX: 150, clientY: 90 })
      expect(animate).toHaveBeenCalledTimes(1)
    } finally {
      animate.mockRestore()
    }
  })

  it('goes with the popover', async () => {
    const { user } = renderWithSatin(<ColorPicker label="Accent" defaultValue="#123456" />)
    await user.click(screen.getByRole('button', { name: 'Accent: #123456' }))
    place()
    fireEvent.pointerOver(areaBox(), { clientX: 150, clientY: 90 })
    expect(lensEl()).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(lensEl()).toBeNull()
  })
})
