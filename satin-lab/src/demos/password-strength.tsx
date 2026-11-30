import { FormField } from '@uisatin/ui/form-field'
import { PasswordStrength } from '@uisatin/ui/password-strength'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

export const controls: ShowcaseControl[] = [
  { id: 'size', label: 'Size', default: 'md', items: [{ value: 'sm', label: 'SM' }, { value: 'md', label: 'MD' }, { value: 'lg', label: 'LG' }] },
  { id: 'disabled', label: 'Disabled', type: 'switch', default: 'off' },
]

function code(v: Record<string, string>) {
  const field = ['label="Password"', v.disabled === 'on' && 'disabled'].filter(Boolean)
  return `import { FormField } from '@uisatin/ui/form-field'
import { PasswordStrength } from '@uisatin/ui/password-strength'

<FormField ${field.join(' ')}>
  <PasswordStrength${v.size !== 'md' ? ` size="${v.size}"` : ''} onValueChange={setPassword} />
</FormField>`
}

export const options: ShowcaseOption[] = combos(controls).map((v) => ({ id: comboId(controls, v), label: Object.values(v).join(' · '), code: code(v) }))

export default function PasswordStrengthDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Password strength"
      options={options}
      codeHtml={codeHtml}
      controls={controls}
      render={(id, v) => (
        <div className="w-80 max-w-full">
          <FormField label="Password" disabled={v.disabled === 'on'}>
            <PasswordStrength key={id} size={v.size as 'md'} />
          </FormField>
        </div>
      )}
    />
  )
}
