import { ButtonSwap } from '@uisatin/pro/button-swap'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

// A plan's upgrade button: the action at rest, the price on hover.
export const controls: ShowcaseControl[] = [
  {
    id: 'variant',
    label: 'Variant',
    type: 'menu',
    items: [
      { value: 'primary', label: 'Primary' },
      { value: 'secondary', label: 'Secondary' },
      { value: 'tertiary', label: 'Tertiary' },
      { value: 'inverse', label: 'Inverse' },
      { value: 'destructive', label: 'Destructive' },
    ],
  },
  { id: 'size', label: 'Size', default: 'md', items: [{ value: 'xs', label: 'XS' }, { value: 'md', label: 'MD' }, { value: 'lg', label: 'LG' }, { value: 'xl', label: 'XL' }] },
  { id: 'shape', label: 'Shape', items: [{ value: 'default', label: 'Default' }, { value: 'rounded', label: 'Rounded' }] },
]

function code(v: Record<string, string>) {
  const attrs = [
    v.variant !== 'primary' && `  variant="${v.variant}"`,
    v.size !== 'md' && `  size="${v.size}"`,
    v.shape !== 'default' && `  shape="${v.shape}"`,
  ].filter(Boolean)
  return `import { ButtonSwap } from '@uisatin/pro/button-swap'

// As wide as the wider label. The name stays put while the labels swap.
<ButtonSwap
  label="Upgrade"
  swapLabel="$12 a month"
  aria-label="Upgrade for $12 a month"${attrs.length ? `\n${attrs.join('\n')}` : ''}
  onClick={() => openCheckout('pro')}
/>`
}

export const options: ShowcaseOption[] = combos(controls).map((v) => ({ id: comboId(controls, v), label: Object.values(v).join(' · '), code: code(v) }))

export default function ButtonSwapDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Button swap"
      options={options}
      codeHtml={codeHtml}
      controls={controls}
      render={(id, v) => (
        <ButtonSwap
          key={id}
          label="Upgrade"
          swapLabel="$12 a month"
          aria-label="Upgrade for $12 a month"
          variant={v.variant as 'primary'}
          size={v.size as 'md'}
          shape={v.shape as 'default'}
        />
      )}
    />
  )
}
