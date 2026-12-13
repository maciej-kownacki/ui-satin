import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Dialog } from '@uisatin/ui/dialog'
import { InlineEdit, type InlineEditProps } from '../components/inline-edit'

const TITLE = 'Northwind renewal'

function setup(props: Partial<InlineEditProps> = {}, options: Parameters<typeof renderWithSatin>[1] = {}) {
  return renderWithSatin(
    <div>
      <h1>
        <InlineEdit label="Title" defaultValue={TITLE} {...props} />
      </h1>
      <button type="button">Elsewhere</button>
    </div>,
    options,
  )
}

const trigger = (name: RegExp | string = /^Title, /) => screen.getByRole('button', { name })
const editor = () => screen.getByRole('textbox', { name: 'Title' })
const status = () => screen.getByRole('status')
/** The error under the field, without the screen-reader hint. */
const errorText = () => document.querySelector('[data-slot="inline-edit-error"]')?.firstChild?.textContent

/** A save the test holds open: `resolve` / `reject` end it, inside act(). */
function held() {
  let resolve!: () => void
  let reject!: (error: unknown) => void
  const onSave = vi.fn(
    () =>
      new Promise<void>((res, rej) => {
        resolve = res
        reject = rej
      }),
  )
  return { onSave, resolve: () => act(async () => resolve()), reject: (e: unknown) => act(async () => reject(e)) }
}

describe('InlineEdit', () => {
  it('reads as a named button inside the heading and edits on the same box', async () => {
    const { user } = setup()
    const heading = screen.getByRole('heading', { level: 1 })
    const button = trigger(`Title, ${TITLE}. Edit`)
    expect(heading.contains(button)).toBe(true)
    const root = heading.querySelector<HTMLElement>('[data-slot="inline-edit"]')!
    const box = heading.querySelector<HTMLElement>('[data-slot="inline-edit-box"]')!
    // State variants (hover:, placeholder:) colour things; they don't lay anything out.
    const layout = (el: HTMLElement) => el.className.split(' ').filter((c) => !c.includes(':')).join(' ')
    const classes = [layout(root), layout(box), layout(button)]

    await user.tab()
    expect(document.activeElement).toBe(button)
    await user.keyboard('{Enter}')
    const input = editor()
    expect(document.activeElement).toBe(input)
    expect((input as HTMLInputElement).value).toBe(TITLE)
    expect(input.tagName).toBe('INPUT')
    // Nothing that lays the box out changes between the two states.
    expect([layout(root), layout(box), layout(input)]).toEqual(classes)
    expect(heading.contains(input)).toBe(true)
  })

  it('opens on a click and on Space', async () => {
    const { user } = setup()
    await user.click(trigger())
    expect(editor()).toBeTruthy()
    await user.keyboard('{Escape}')
    trigger().focus()
    await user.keyboard(' ')
    expect(document.activeElement).toBe(editor())
  })

  it('saves a changed value with Enter, returns focus and says "Saved"', async () => {
    const onSave = vi.fn()
    const { user } = setup({ onSave })
    await user.click(trigger())
    await user.clear(editor())
    await user.type(editor(), 'Northwind — 2027 renewal{Enter}')
    expect(onSave).toHaveBeenCalledExactlyOnceWith('Northwind — 2027 renewal')
    expect(screen.queryByRole('textbox')).toBeNull()
    const button = trigger('Title, Northwind — 2027 renewal. Edit')
    expect(document.activeElement).toBe(button)
    expect(status().textContent).toBe('Saved')
    expect(document.querySelector('[data-slot="inline-edit-saved"]')).toBeTruthy()
  })

  it('cancels with Escape: no save, the old value, focus back on the text', async () => {
    const onSave = vi.fn()
    const { user } = setup({ onSave })
    await user.click(trigger())
    await user.type(editor(), ' draft')
    await user.keyboard('{Escape}')
    expect(onSave).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(trigger(`Title, ${TITLE}. Edit`))
    expect(status().textContent).toBe('')
  })

  it('puts the check and the cross inside the field box, colour-coded', async () => {
    const { user } = setup({})
    await user.click(trigger())
    await user.type(editor(), '!')
    const box = document.querySelector('[data-slot="inline-edit-box"]')!
    const actions = box.querySelector('[data-slot="inline-edit-actions"]')
    expect(actions).toBeTruthy()
    expect(editor().parentElement).toBe(box)
    const save = screen.getByRole('button', { name: 'Save' })
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    expect(actions!.contains(save) && actions!.contains(cancel)).toBe(true)
    expect(save.className).toContain('text-status-green-fg')
    expect(save.className).toContain('satin-inline-edit-save')
    expect(cancel.className).toContain('text-text-muted')
    expect(cancel.className).toContain('satin-inline-edit-cancel')
  })

  it('shows a check and a cross in the field once the value changes; clicking them keeps focus in the editor', async () => {
    const onSave = vi.fn()
    const { user } = setup({ onSave })
    await user.click(trigger())
    const actions = () => document.querySelector('[data-slot="inline-edit-actions"]')
    expect(actions()).toBeNull()
    await user.type(editor(), '!')
    expect(actions()).toBeTruthy()
    await user.keyboard('{Backspace}')
    expect(actions()).toBeNull()

    await user.type(editor(), ' draft')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onSave).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(trigger(`Title, ${TITLE}. Edit`))

    await user.click(trigger())
    await user.type(editor(), '!')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave).toHaveBeenCalledExactlyOnceWith(`${TITLE}!`)
    expect(document.activeElement).toBe(trigger(`Title, ${TITLE}!. Edit`))
    expect(status().textContent).toBe('Saved')
  })

  it('tabbing to the check isn’t a blur; leaving the component is', async () => {
    const onSave = vi.fn()
    const { user } = setup({ onSave })
    await user.click(trigger())
    await user.type(editor(), '!')
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save' }))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }))
    expect(onSave).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(onSave).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(trigger(`Title, ${TITLE}. Edit`))

    await user.click(trigger())
    await user.type(editor(), '?')
    await user.tab()
    await user.keyboard('{Enter}')
    expect(onSave).toHaveBeenCalledExactlyOnceWith(`${TITLE}?`)
    expect(document.activeElement).toBe(trigger(`Title, ${TITLE}?. Edit`))

    await user.click(trigger())
    await user.type(editor(), '.')
    await user.tab()
    await user.tab()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(trigger(`Title, ${TITLE}?. Edit`)).toBeTruthy()
  })

  it('closes silently on Enter or blur when nothing changed', async () => {
    const onSave = vi.fn()
    const { user } = setup({ onSave })
    await user.click(trigger())
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(document.activeElement).toBe(trigger())
    await user.click(trigger())
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(onSave).not.toHaveBeenCalled()
    expect(status().textContent).toBe('')
    expect(document.querySelector('[data-slot="inline-edit-saved"]')).toBeNull()
  })

  it('cancels on blur: the previous value comes back, focus stays where it went', async () => {
    const onSave = vi.fn()
    const { user } = setup({ onSave })
    await user.click(trigger())
    await user.type(editor(), '!')
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
    await user.click(elsewhere)
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(document.activeElement).toBe(elsewhere)
    expect(trigger(`Title, ${TITLE}. Edit`)).toBeTruthy()
    await user.click(trigger())
    expect((editor() as HTMLInputElement).value).toBe(TITLE)
  })

  it('cancels on blur back to an empty field, and drops an invalid value', async () => {
    const onSave = vi.fn()
    const validate = (v: string) => (v.length < 20 ? undefined : 'Too long')
    const { user } = setup({ onSave, validate, defaultValue: '', placeholder: 'Add a title' })
    await user.click(screen.getByRole('button', { name: /^Title, / }))
    await user.type(editor(), 'A title that runs on too long{Enter}')
    expect(errorText()).toBe('Too long')
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.queryByRole('textbox')).toBeNull()
    await user.click(screen.getByRole('button', { name: /^Title, / }))
    expect((editor() as HTMLInputElement).value).toBe('')
    expect(editor().getAttribute('aria-invalid')).toBeNull()
  })

  it('saves on blur with submitOnBlur, without taking focus back', async () => {
    const onSave = vi.fn()
    const { user } = setup({ onSave, submitOnBlur: true })
    await user.click(trigger())
    await user.type(editor(), '!')
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
    await user.click(elsewhere)
    expect(onSave).toHaveBeenCalledExactlyOnceWith(`${TITLE}!`)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(document.activeElement).toBe(elsewhere)
  })

  it('blocks an invalid value with an error under the field, rechecked as you type', async () => {
    const onSave = vi.fn()
    const validate = (v: string) => (/^\d+$/.test(v) ? undefined : 'Enter a whole number')
    const { user } = setup({ onSave, validate, label: 'Amount', defaultValue: '48000' })
    await user.click(screen.getByRole('button', { name: /^Amount, / }))
    const input = screen.getByRole('textbox', { name: 'Amount' })
    expect(input.getAttribute('aria-invalid')).toBeNull()
    await user.type(input, 'x{Enter}')
    expect(onSave).not.toHaveBeenCalled()
    expect(input.getAttribute('aria-invalid')).toBe('true')
    const error = document.getElementById(input.getAttribute('aria-describedby')!)!
    expect(error.textContent).toBe('Enter a whole number')
    expect(status().textContent).toBe('Enter a whole number')
    expect(document.activeElement).toBe(input)
    await user.type(input, '{Backspace}')
    expect(input.getAttribute('aria-invalid')).toBeNull()
    expect(input.getAttribute('aria-describedby')).toBeNull()
    await user.type(input, '0{Enter}')
    expect(onSave).toHaveBeenCalledExactlyOnceWith('480000')
  })

  it('submitOnBlur: stays open on blur with an invalid value and doesn’t hold focus', async () => {
    const validate = (v: string) => (v.trim() ? undefined : 'A title is required')
    const { user } = setup({ validate, submitOnBlur: true })
    await user.click(trigger())
    await user.clear(editor())
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
    await user.click(elsewhere)
    expect(document.activeElement).toBe(elsewhere)
    expect(editor().getAttribute('aria-invalid')).toBe('true')
    expect(errorText()).toBe('A title is required')
  })

  it('ignores Enter while an IME is composing', async () => {
    const onSave = vi.fn()
    const { user } = setup({ onSave })
    await user.click(trigger())
    await user.type(editor(), 'ア')
    fireEvent.keyDown(editor(), { key: 'Enter', isComposing: true })
    fireEvent.keyDown(editor(), { key: 'Enter', keyCode: 229 })
    expect(onSave).not.toHaveBeenCalled()
    expect(editor()).toBeTruthy()
    fireEvent.keyDown(editor(), { key: 'Enter' })
    expect(onSave).toHaveBeenCalledExactlyOnceWith(`${TITLE}ア`)
  })

  it('multiline: Enter adds a line, Ctrl or ⌘+Enter saves', async () => {
    const onSave = vi.fn()
    const { user } = setup({ onSave, multiline: true, label: 'Summary', defaultValue: 'First line' })
    await user.click(screen.getByRole('button', { name: /^Summary, / }))
    const area = screen.getByRole('textbox', { name: 'Summary' })
    expect(area.tagName).toBe('TEXTAREA')
    expect(document.getElementById(area.getAttribute('aria-describedby')!)!.textContent).toMatch(/Ctrl\+Enter/)
    await user.keyboard('{Enter}Second line')
    expect(onSave).not.toHaveBeenCalled()
    expect((area as HTMLTextAreaElement).value).toBe('First line\nSecond line')
    await user.keyboard('{Control>}{Enter}{/Control}')
    expect(onSave).toHaveBeenCalledExactlyOnceWith('First line\nSecond line')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Summary, First line/ }))

    await user.keyboard('{Enter}')
    await user.keyboard(' again{Meta>}{Enter}{/Meta}')
    expect(onSave).toHaveBeenLastCalledWith('First line\nSecond line again')
  })

  it('shows the placeholder muted at rest and in the editor', async () => {
    const { user } = setup({ label: 'Summary', defaultValue: '', placeholder: 'Add a summary', multiline: true })
    const button = screen.getByRole('button', { name: 'Summary, Add a summary. Edit' })
    expect(button.hasAttribute('data-empty')).toBe(true)
    await user.click(button)
    expect(screen.getByRole('textbox', { name: 'Summary' }).getAttribute('placeholder')).toBe('Add a summary')
  })

  it('names an empty value without a placeholder', () => {
    setup({ defaultValue: '' })
    expect(trigger('Title, empty. Edit')).toBeTruthy()
  })

  it('formats the shown value and edits the raw one', async () => {
    const format = (v: string) => `$${Number(v).toLocaleString('en-US')}`
    const { user } = setup({ label: 'Amount', defaultValue: '48000', format, inputMode: 'decimal' })
    const button = screen.getByRole('button', { name: 'Amount, $48,000. Edit' })
    expect(button.textContent).toBe('$48,000')
    await user.click(button)
    const input = screen.getByRole('textbox', { name: 'Amount' }) as HTMLInputElement
    expect(input.value).toBe('48000')
    expect(input.inputMode).toBe('decimal')
  })

  it('async save: read-only and busy, a spinner after 300ms, then the new value', async () => {
    const save = held()
    const { user } = setup({ onSave: save.onSave })
    await user.click(trigger())
    await user.type(editor(), '!{Enter}')
    const input = editor() as HTMLInputElement
    expect(input.readOnly).toBe(true)
    expect(input.getAttribute('aria-busy')).toBe('true')
    expect(document.querySelector('[data-slot="spinner"]')).toBeNull()
    await act(() => new Promise((r) => setTimeout(r, 350)))
    expect(document.querySelector('[data-slot="spinner"]')).toBeTruthy()
    // The spinner takes the check and the cross's place.
    expect(document.querySelector('[data-slot="inline-edit-actions"]')).toBeNull()
    // Escape and Enter wait for the save.
    await user.keyboard('{Escape}{Enter}')
    expect(save.onSave).toHaveBeenCalledTimes(1)
    expect(editor()).toBe(input)

    await save.resolve()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(document.activeElement).toBe(trigger(`Title, ${TITLE}!. Edit`))
    expect(status().textContent).toBe('Saved')
    expect(document.querySelector('[data-slot="spinner"]')).toBeNull()
  })

  it('ignores a blur while saving and doesn’t take focus back when it ends', async () => {
    const save = held()
    const { user } = setup({ onSave: save.onSave })
    await user.click(trigger())
    await user.type(editor(), '!{Enter}')
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
    await user.click(elsewhere)
    expect(save.onSave).toHaveBeenCalledTimes(1)
    await save.resolve()
    expect(document.activeElement).toBe(elsewhere)
    expect(trigger(`Title, ${TITLE}!. Edit`)).toBeTruthy()
  })

  it('a failed save keeps the typed text and the error; Enter retries, Escape reverts', async () => {
    const save = held()
    const { user } = setup({ onSave: save.onSave })
    await user.click(trigger())
    await user.type(editor(), ' draft{Enter}')
    await save.reject(new Error('The server is busy'))

    const input = editor() as HTMLInputElement
    expect(input.value).toBe(`${TITLE} draft`)
    expect(input.readOnly).toBe(false)
    expect(document.activeElement).toBe(input)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    const error = document.getElementById(input.getAttribute('aria-describedby')!)!
    expect(error.textContent).toBe('The server is busy Enter to try again, Escape to undo')
    expect(status().textContent).toBe('The server is busy')

    await user.keyboard('{Enter}')
    expect(save.onSave).toHaveBeenCalledTimes(2)
    expect(save.onSave).toHaveBeenLastCalledWith(`${TITLE} draft`)
    await save.reject('nope')
    expect(errorText()).toBe('nope')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(document.activeElement).toBe(trigger(`Title, ${TITLE}. Edit`))
  })

  it('a failed save without a message says so, and a retry can succeed', async () => {
    const save = held()
    const { user } = setup({ onSave: save.onSave })
    await user.click(trigger())
    await user.type(editor(), '!{Enter}')
    await save.reject(undefined)
    expect(errorText()).toBe('Couldn’t save this change')
    await user.keyboard('{Enter}')
    await save.resolve()
    expect(document.activeElement).toBe(trigger(`Title, ${TITLE}!. Edit`))
    expect(status().textContent).toBe('Saved')
  })

  it('a save that throws keeps the editor open', async () => {
    const { user } = setup({
      onSave: () => {
        throw new Error('Read-only record')
      },
    })
    await user.click(trigger())
    await user.type(editor(), '!{Enter}')
    expect(errorText()).toBe('Read-only record')
    expect(editor().getAttribute('aria-invalid')).toBe('true')
  })

  it('submitOnBlur: a blur-save that fails stays open without taking focus', async () => {
    const save = held()
    const { user } = setup({ onSave: save.onSave, submitOnBlur: true })
    await user.click(trigger())
    await user.type(editor(), '!')
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
    await user.click(elsewhere)
    await save.reject(new Error('Offline'))
    expect(document.activeElement).toBe(elsewhere)
    expect((editor() as HTMLInputElement).value).toBe(`${TITLE}!`)
    expect(errorText()).toBe('Offline')
  })

  it('controlled: shows `value`, saves through onSave', async () => {
    function Controlled() {
      const [value, setValue] = React.useState('Call Dana')
      return <InlineEdit label="Next step" value={value} onSave={setValue} />
    }
    const { user } = renderWithSatin(<Controlled />)
    await user.click(screen.getByRole('button', { name: 'Next step, Call Dana. Edit' }))
    await user.clear(screen.getByRole('textbox', { name: 'Next step' }))
    await user.type(screen.getByRole('textbox', { name: 'Next step' }), 'Send the order form{Enter}')
    expect(screen.getByRole('button', { name: 'Next step, Send the order form. Edit' })).toBeTruthy()
  })

  it('disabled: plain text, nothing to focus or edit', async () => {
    const { user } = setup({ disabled: true })
    expect(screen.queryByRole('button', { name: /^Title/ })).toBeNull()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(TITLE)
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Elsewhere' }))
  })

  it('keeps Escape from an enclosing Dialog while editing and saving', async () => {
    const save = held()
    const onOpenChange = vi.fn()
    const { user } = renderWithSatin(
      <Dialog defaultOpen title="Deal" onOpenChange={onOpenChange}>
        <InlineEdit label="Title" defaultValue={TITLE} onSave={save.onSave} />
      </Dialog>,
    )
    // Editing: Escape cancels the edit, not the dialog.
    await user.click(trigger())
    await user.keyboard('{Escape}')
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.queryByRole('textbox')).toBeNull()
    // Saving: Escape does nothing at all.
    await user.click(trigger())
    await user.type(editor(), '!{Enter}')
    await user.keyboard('{Escape}')
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(editor()).toBeTruthy()
    await save.resolve()
    // At rest, Escape is the dialog's again.
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('gives the app’s ref the root and still tells its own parts apart', async () => {
    const ref = React.createRef<HTMLSpanElement>()
    const { user } = setup({ ref, multiline: true, defaultValue: '' })
    expect(ref.current?.getAttribute('data-slot')).toBe('inline-edit')
    await user.click(trigger())
    expect(editor()).toBeTruthy()
  })

  it('closes the editor and its error when it turns disabled mid-edit', async () => {
    function Toggle({ disabled }: { disabled: boolean }) {
      return <InlineEdit label="Title" defaultValue={TITLE} validate={(v) => (v ? undefined : 'Add a title')} disabled={disabled} />
    }
    const { user, rerender } = renderWithSatin(<Toggle disabled={false} />)
    await user.click(trigger())
    await user.clear(editor())
    await user.keyboard('{Enter}')
    expect(errorText()).toBe('Add a title')
    rerender(<Toggle disabled />)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(document.querySelector('[data-slot="inline-edit-error"]')).toBeNull()
    rerender(<Toggle disabled={false} />)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(trigger(`Title, ${TITLE}. Edit`)).toBeTruthy()
  })

  it('reads "Saved" again on a second save, in a new node', async () => {
    const { user } = setup()
    await user.click(trigger())
    await user.type(editor(), '!{Enter}')
    const first = status().firstElementChild
    expect(first?.textContent).toBe('Saved')
    await user.click(trigger())
    await user.type(editor(), '?{Enter}')
    expect(status().textContent).toBe('Saved')
    expect(status().firstElementChild).not.toBe(first)
  })

  it('says its words through labels', async () => {
    const { user } = setup(
      { onSave: vi.fn(), label: 'Tytuł' },
      { labels: { inlineEditTrigger: (label, text) => `${label}: ${text}. Edytuj`, inlineEditSaved: 'Zapisano' } },
    )
    await user.click(screen.getByRole('button', { name: `Tytuł: ${TITLE}. Edytuj` }))
    await user.type(screen.getByRole('textbox', { name: 'Tytuł' }), '!{Enter}')
    expect(status().textContent).toBe('Zapisano')
  })

  it.each(['light', 'dark'] as const)('has no axe violations at rest, editing and with an error in %s', async (theme) => {
    const { user } = setup({ validate: (v) => (v ? undefined : 'A title is required') }, { theme })
    await expectNoAxeViolations()
    await user.click(trigger())
    await user.clear(editor())
    await user.keyboard('{Enter}')
    await expectNoAxeViolations()
  })

  it.each(['light', 'dark'] as const)('has no axe violations multiline, empty and disabled in %s', async (theme) => {
    renderWithSatin(
      <div>
        <InlineEdit label="Summary" multiline placeholder="Add a summary" />
        <InlineEdit label="Owner" defaultValue="Dana Kim" disabled />
      </div>,
      { theme },
    )
    await expectNoAxeViolations()
  })
})
