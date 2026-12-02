import { ButtonSwap } from '@uisatin/pro/button-swap'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

export const options: ShowcaseOption[] = [
  {
    id: 'wrap',
    label: 'Narrow',
    code: `import { ButtonSwap } from '@uisatin/pro/button-swap'

// In a 160px column the German labels wrap, balanced, and the button grows taller.
<div style={{ width: 160 }}>
  <ButtonSwap
    variant="secondary"
    label="Jetzt upgraden"
    swapLabel="12 $ im Monat, jederzeit kündbar"
    aria-label="Jetzt upgraden für 12 $ im Monat"
  />
</div>`,
  },
]

export default function ButtonSwapWrapDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Button swap, narrow"
      options={options}
      codeHtml={codeHtml}
      render={() => (
        <div className="w-40 shrink-0">
          <ButtonSwap
            variant="secondary"
            label="Jetzt upgraden"
            swapLabel="12 $ im Monat, jederzeit kündbar"
            aria-label="Jetzt upgraden für 12 $ im Monat"
          />
        </div>
      )}
    />
  )
}
