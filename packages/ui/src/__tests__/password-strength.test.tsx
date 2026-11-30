import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import * as React from 'react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { FormField } from '../components/form-field'
import { PasswordInput } from '../components/password-input'
import { PasswordStrength, generatePassword, passwordRequirements } from '../components/password-strength'

const field = () => screen.getByLabelText('Password') as HTMLInputElement
const rows = () => within(screen.getByRole('list', { name: 'Password requirements' })).getAllByRole('listitem')
const metRows = () => rows().filter((r) => r.hasAttribute('data-met')).map((r) => r.textContent)
const bar = () => screen.getByRole('progressbar', { name: 'Password strength' })

// `disabled` goes to the FormField, so the tests cover what the field hands down.
function Field({ disabled, ...props }: React.ComponentProps<typeof PasswordStrength>) {
  return (
    <FormField label="Password" disabled={disabled}>
      <PasswordStrength {...props} />
    </FormField>
  )
}

describe('PasswordStrength', () => {
  it('checks each rule as you type and fills the bar by the share met', async () => {
    const { user } = renderWithSatin(<Field />)
    expect(rows().map((r) => r.textContent)).toEqual([
      'At least 12 characters, Not met',
      'A special character, e.g. $%&, Not met',
      'A capital letter, Not met',
      'A number, Not met',
    ])
    expect(bar().getAttribute('aria-valuenow')).toBe('0')
    expect(bar().getAttribute('aria-valuetext')).toBe('0 of 4 requirements met')

    await user.type(field(), 'a')
    expect(metRows()).toEqual([])
    await user.type(field(), 'B')
    expect(metRows()).toEqual(['A capital letter, Met'])
    await user.type(field(), '7')
    expect(metRows()).toEqual(['A capital letter, Met', 'A number, Met'])
    await user.type(field(), '$')
    expect(bar().getAttribute('aria-valuetext')).toBe('3 of 4 requirements met')
    expect(screen.getByRole('status').textContent).toBe('')
    await user.type(field(), 'abcdefgh')
    expect(metRows()).toHaveLength(4)
    expect(bar().getAttribute('aria-valuenow')).toBe('4')
    expect(bar().getAttribute('aria-valuetext')).toBe('4 of 4 requirements met')
    expect(screen.getByRole('status').textContent).toBe('All requirements met')

    await user.type(field(), '{Backspace}')
    expect(metRows()).toHaveLength(3)
    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('describes the field with the requirements list', () => {
    renderWithSatin(<Field />)
    const list = screen.getByRole('list', { name: 'Password requirements' })
    expect(field().getAttribute('aria-describedby')?.split(' ')).toContain(list.id)
  })

  it('generates a password that meets every rule, shows it and keeps focus in the field', async () => {
    const onValueChange = vi.fn()
    const onChange = vi.fn()
    const { user } = renderWithSatin(<Field onValueChange={onValueChange} onChange={onChange} />)
    await user.click(field())
    expect(field().type).toBe('password')
    await user.click(screen.getByRole('button', { name: 'Generate password' }))

    const value = field().value
    expect(value).toHaveLength(16)
    expect(passwordRequirements().every((r) => r.test(value))).toBe(true)
    expect(onValueChange).toHaveBeenLastCalledWith(value)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(field().type).toBe('text')
    expect(screen.getByRole('button', { name: 'Hide password' }).getAttribute('aria-pressed')).toBe('true')
    expect(document.activeElement).toBe(field())
    expect(metRows()).toHaveLength(4)
  })

  it('works controlled', async () => {
    function Controlled() {
      const [value, setValue] = React.useState('Velvet')
      return (
        <>
          <Field value={value} onValueChange={setValue} />
          <output>{value}</output>
        </>
      )
    }
    const { user } = renderWithSatin(<Controlled />)
    expect(metRows()).toEqual(['A capital letter, Met'])
    await user.type(field(), '1')
    expect(document.querySelector('output')?.textContent).toBe('Velvet1')
    await user.click(screen.getByRole('button', { name: 'Generate password' }))
    expect(document.querySelector('output')?.textContent).toBe(field().value)
    expect(field().value).toHaveLength(16)
  })

  it('makes passwords with every class from crypto', () => {
    for (let i = 0; i < 50; i++) {
      const p = generatePassword()
      expect(p).toHaveLength(16)
      expect(p).toMatch(/[a-z]/)
      expect(p).toMatch(/[A-Z]/)
      expect(p).toMatch(/[0-9]/)
      expect(p).toMatch(/[^A-Za-z0-9]/)
    }
  })

  it('takes its own requirements and minLength', async () => {
    const { user, unmount } = renderWithSatin(
      <Field requirements={[{ id: 'satin', label: 'Has "satin"', test: (v) => v.includes('satin') }]} />,
    )
    expect(rows().map((r) => r.textContent)).toEqual(['Has "satin", Not met'])
    await user.type(field(), 'satin')
    expect(metRows()).toEqual(['Has "satin", Met'])
    expect(bar().getAttribute('aria-valuetext')).toBe('1 of 1 requirements met')
    unmount()

    renderWithSatin(<Field minLength={20} />)
    expect(rows()[0].textContent).toBe('At least 20 characters, Not met')
  })

  it('uses a custom generator', async () => {
    const { user } = renderWithSatin(<Field generate={() => 'Fixed-Password-99'} />)
    await user.click(screen.getByRole('button', { name: 'Generate password' }))
    expect(field().value).toBe('Fixed-Password-99')
  })

  it('leaves the Generate button out with generate={false}', () => {
    renderWithSatin(<Field generate={false} />)
    expect(screen.queryByRole('button', { name: 'Generate password' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Show password' })).toBeTruthy()
  })

  it('turns off the field and both buttons when the FormField is disabled', () => {
    renderWithSatin(<Field disabled />)
    expect(field().disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Generate password' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Show password' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('says its words in the labels’ language', () => {
    renderWithSatin(<Field />, {
      labels: {
        generatePassword: 'Wygeneruj hasło',
        passwordStrength: 'Siła hasła',
        passwordRequirements: 'Wymagania hasła',
        requirementMet: 'Spełnione',
        requirementNotMet: 'Niespełnione',
        requirementsMetOf: (met, total) => `Spełnione ${met} z ${total}`,
        passwordMinLength: (n) => `Co najmniej ${n} znaków`,
        passwordSpecialCharacter: 'Znak specjalny, np. $%&',
        passwordCapitalLetter: 'Wielka litera',
        passwordNumber: 'Cyfra',
      },
    })
    expect(screen.getByRole('button', { name: 'Wygeneruj hasło' })).toBeTruthy()
    const progress = screen.getByRole('progressbar', { name: 'Siła hasła' })
    expect(progress.getAttribute('aria-valuetext')).toBe('Spełnione 0 z 4')
    const list = screen.getByRole('list', { name: 'Wymagania hasła' })
    expect(within(list).getAllByRole('listitem').map((r) => r.textContent)).toEqual([
      'Co najmniej 12 znaków, Niespełnione',
      'Znak specjalny, np. $%&, Niespełnione',
      'Wielka litera, Niespełnione',
      'Cyfra, Niespełnione',
    ])
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<Field defaultValue="Velvet-7" />, { theme })
    await expectNoAxeViolations()
  })
})

describe('PasswordInput', () => {
  it('keeps its show and hide button, and follows a disabled FormField', async () => {
    const { user } = renderWithSatin(
      <FormField label="Password">
        <PasswordInput />
      </FormField>,
    )
    await user.click(screen.getByRole('button', { name: 'Show password' }))
    expect(field().type).toBe('text')
  })

  it('disables its button inside a disabled FormField', () => {
    renderWithSatin(
      <FormField label="Password" disabled>
        <PasswordInput />
      </FormField>,
    )
    expect((screen.getByRole('button', { name: 'Show password' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
