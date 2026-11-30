'use client'

import * as React from 'react'
import { Check } from 'iconoir-react'
import { cn } from '../lib/utils'
import { Button } from './button'
import { useFormField } from './form-field'
import { defaultLabels, useSatinLabels, type SatinLabelSet } from './labels'
import { PasswordInput, type PasswordInputProps } from './password-input'

/** One rule the password has to meet: its row in the list, and the check run on every change. */
export interface PasswordRequirement {
  id: string
  label: React.ReactNode
  test: (value: string) => boolean
}

type RequirementLabels = Pick<
  SatinLabelSet,
  'passwordMinLength' | 'passwordSpecialCharacter' | 'passwordCapitalLetter' | 'passwordNumber'
>

/**
 * The default rules, in their order: length, a special character, a capital letter, a number.
 * Pass the labels in effect (`useSatinLabels()`) to word them in the app's language, and spread
 * them into your own list to add a rule:
 *
 *   requirements={[...passwordRequirements({ labels }), { id: 'no-name', label: 'Not your name', test }]}
 */
export function passwordRequirements({
  minLength = 12,
  labels = defaultLabels,
}: { minLength?: number; labels?: RequirementLabels } = {}): PasswordRequirement[] {
  return [
    { id: 'length', label: labels.passwordMinLength(minLength), test: (v) => [...v].length >= minLength },
    // Anything that isn't a letter, a digit or a space.
    { id: 'special', label: labels.passwordSpecialCharacter, test: (v) => /[^\p{L}\p{N}\s]/u.test(v) },
    { id: 'capital', label: labels.passwordCapitalLetter, test: (v) => /\p{Lu}/u.test(v) },
    { id: 'number', label: labels.passwordNumber, test: (v) => /\p{Nd}/u.test(v) },
  ]
}

const LOWER = 'abcdefghijkmnopqrstuvwxyz'
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const DIGITS = '23456789'
const SPECIAL = '!@#$%&*-_=+?'

/** A uniform random integer below `max`, from crypto (rejection sampling, no modulo bias). */
function randomBelow(max: number) {
  const limit = Math.floor(0x100000000 / max) * max
  const buf = new Uint32Array(1)
  do crypto.getRandomValues(buf)
  while (buf[0] >= limit)
  return buf[0] % max
}

const pick = (chars: string) => chars[randomBelow(chars.length)]

/**
 * A random password of `length` characters (16 by default) with at least one lowercase and one
 * capital letter, one digit and one special character, in random places. Lookalikes (l, I, O, 0,
 * 1) are left out, so it can be read off the screen.
 */
export function generatePassword(length = 16) {
  const all = LOWER + UPPER + DIGITS + SPECIAL
  const chars = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SPECIAL)]
  while (chars.length < length) chars.push(pick(all))
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

/**
 * PasswordStrength: a PasswordInput for choosing a password, with a bar of pills and the list of
 * requirements under it, checked on every change. The bar fills by the share of requirements met
 * (one pill per requirement, each growing from its start edge in 300 ms); each met row turns its
 * empty mark into a check in status green and its label from muted to default, a 200 ms fade.
 * Both ease out, and nothing around them moves.
 *
 * Under the list, a "Generate password" button (md secondary) fills the field with
 * `generatePassword()`, shows it, and calls `onChange` and `onValueChange` as typing would.
 * `generate={false}` leaves it out; a function replaces the generator. With custom
 * `requirements` the default generator is tried a few times for one that meets them all.
 *
 * Accessibility: the list is named "Password requirements" and describes the field; each row says
 * "Met" or "Not met" after its label. The bar is named "Password strength" and reads "3 of 4
 * requirements met". Meeting the last requirement is announced once, politely; nothing else is.
 *
 * Controlled with `value` and `onValueChange` (or the input's `onChange`), or not, with
 * `defaultValue`; `visible` and `onVisibleChange` as in PasswordInput. Inside a FormField it takes
 * the label, description, error and disabled state; disabled turns off both buttons.
 * `autoComplete` defaults to `new-password`. Other props, `ref` included, go to the input.
 */
export interface PasswordStrengthProps
  extends Omit<PasswordInputProps, 'value' | 'defaultValue'> {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** The rules to meet; the default is `passwordRequirements({ minLength })` in the labels' words. */
  requirements?: PasswordRequirement[]
  /** The length rule of the default requirements. */
  minLength?: number
  /** Show the Generate button (default), leave it out (`false`), or generate with your own function. */
  generate?: boolean | (() => string)
}

export function PasswordStrength({
  value,
  defaultValue = '',
  onValueChange,
  onChange,
  requirements: ownRequirements,
  minLength = 12,
  generate = true,
  visible,
  onVisibleChange,
  disabled,
  autoComplete = 'new-password',
  'aria-describedby': ariaDescribedBy,
  ref,
  ...props
}: PasswordStrengthProps) {
  const labels = useSatinLabels()
  const field = useFormField()
  const isDisabled = disabled ?? field?.disabled ?? false
  const listId = React.useId()

  const [own, setOwn] = React.useState(defaultValue)
  const current = value ?? own
  const [ownVisible, setOwnVisible] = React.useState(false)
  const shown = visible ?? ownVisible
  const setShown = (next: boolean) => {
    if (visible === undefined) setOwnVisible(next)
    onVisibleChange?.(next)
  }

  const requirements = ownRequirements ?? passwordRequirements({ minLength, labels })
  const results = requirements.map((r) => r.test(current))
  const met = results.filter(Boolean).length
  const total = requirements.length
  const allMet = total > 0 && met === total

  // "All requirements met", said once as the last one is met; cleared when one is lost again.
  const [announcement, setAnnouncement] = React.useState('')
  const wasAllMet = React.useRef(allMet)
  React.useEffect(() => {
    if (allMet && !wasAllMet.current) setAnnouncement(labels.allRequirementsMet)
    else if (!allMet) setAnnouncement('')
    wasAllMet.current = allMet
  }, [allMet, labels.allRequirementsMet])

  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const setInput = React.useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )

  const fill = () => {
    const input = inputRef.current
    if (!input) return
    let next = ''
    if (typeof generate === 'function') next = generate()
    else {
      const length = Math.max(16, minLength)
      // Custom rules may ask for more than the four classes; try a few times for one that meets them.
      for (let i = 0; i < 20; i++) {
        next = generatePassword(length)
        if (requirements.every((r) => r.test(next))) break
      }
    }
    // Set it the way typing does, so React's onChange (and a form library listening to it) runs.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, next)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    // Show what was made.
    if (!shown) setShown(true)
  }

  return (
    <div data-slot="password-strength" className="flex w-full flex-col gap-3">
      <PasswordInput
        {...props}
        ref={setInput}
        value={current}
        onChange={(e) => {
          if (value === undefined) setOwn(e.target.value)
          onValueChange?.(e.target.value)
          onChange?.(e)
        }}
        visible={shown}
        onVisibleChange={setShown}
        disabled={disabled}
        autoComplete={autoComplete}
        aria-describedby={[ariaDescribedBy, listId].filter(Boolean).join(' ')}
      />
      {/* One pill per requirement; as many fill, from the start, as are met. */}
      <div
        role="progressbar"
        aria-label={labels.passwordStrength}
        aria-valuemin={0}
        aria-valuemax={Math.max(total, 1)}
        aria-valuenow={met}
        aria-valuetext={labels.requirementsMetOf(met, total)}
        data-slot="password-strength-bar"
        className={cn('flex w-full gap-1', isDisabled && 'opacity-50')}
      >
        {requirements.map((r, i) => (
          <span key={r.id} aria-hidden className="relative h-1 flex-1 overflow-hidden rounded-full bg-bg-muted">
            <span
              className={cn(
                // Grows from the start edge, as Progress does (300 ms, ease-out); empties back the same way.
                'absolute inset-0 origin-left scale-x-0 rounded-full bg-action-primary-bg transition-transform duration-300 ease-(--ease-out) rtl:origin-right',
                i < met && 'scale-x-100',
              )}
            />
          </span>
        ))}
      </div>
      <ul
        id={listId}
        aria-label={labels.passwordRequirements}
        className={cn('flex flex-col gap-1.5', isDisabled && 'opacity-50')}
      >
        {requirements.map((r, i) => {
          const ok = results[i]
          return (
            <li
              key={r.id}
              data-met={ok || undefined}
              className={cn(
                'flex items-start gap-2 text-sm text-text-muted transition-colors duration-(--duration-base) ease-(--ease-out)',
                ok && 'text-text-default',
              )}
            >
              {/* The mark and the check share one 16px box and cross-fade, so the row never moves. */}
              <span aria-hidden className="relative mt-0.5 grid size-4 shrink-0 place-items-center">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  className={cn(
                    'absolute inset-0 text-text-subtle transition-opacity duration-(--duration-base) ease-(--ease-out)',
                    ok && 'opacity-0',
                  )}
                >
                  <circle cx="8" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.25" />
                </svg>
                <Check
                  className={cn(
                    'absolute inset-0 size-4 text-status-green-fg opacity-0 transition-opacity duration-(--duration-base) ease-(--ease-out) [stroke-width:1.875]',
                    ok && 'opacity-100',
                  )}
                />
              </span>
              <span>
                {r.label}
                <span className="sr-only">, {ok ? labels.requirementMet : labels.requirementNotMet}</span>
              </span>
            </li>
          )
        })}
      </ul>
      {generate !== false && (
        <Button
          variant="secondary"
          size="md"
          disabled={isDisabled}
          // Keep the focus (and the caret) in the field on a click; the keyboard still reaches it.
          onMouseDown={(e) => e.preventDefault()}
          onClick={fill}
          className="self-start"
        >
          {labels.generatePassword}
        </Button>
      )}
      <span role="status" className="sr-only">
        {announcement}
      </span>
    </div>
  )
}
