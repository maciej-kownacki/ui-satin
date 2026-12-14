import * as React from 'react'
import { DiffViewer } from '@uisatin/pro/diff-viewer'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

// ---- Two changes up for review: a teammate's config change (a renamed key, a new option, a
// removed flag, one value edited) and an assistant's edit to a refund policy, read as prose.

const configBefore = `import { defineConfig } from '@uisatin/ui/config'

export default defineConfig({
  brand: '#5B5BD6',
  radius: 1,
  font: {
    sans: 'Geist',
    mono: 'Geist Mono',
  },
  darkMode: 'class',
  legacyTokens: true,
  components: {
    button: { size: 'md' },
    dialog: { modal: true },
  },
  labels: {
    dateLocale: 'en-US',
  },
  reducedMotion: 'user',
  prefix: 'sa',
})
`

const configAfter = `import { defineConfig } from '@uisatin/ui/config'

export default defineConfig({
  brand: '#5B5BD6',
  radius: 1,
  font: {
    sans: 'Geist',
    mono: 'Geist Mono',
  },
  colorScheme: 'class',
  density: 'comfortable',
  components: {
    button: { size: 'sm' },
    dialog: { modal: true },
  },
  labels: {
    dateLocale: 'en-US',
  },
  reducedMotion: 'user',
  prefix: 'sa',
})
`

const policyBefore = `# Refund policy

We want you to be happy with every order. If something isn't right, we'll make it right.

## Returns

You can return most items within 14 days of delivery for a full refund.

Items must be unused and in their original packaging.

Sale items can't be returned.

## How refunds are paid

Refunds go back to the original payment method within 10 business days.

Shipping costs are not refunded.
`

const policyAfter = `# Refund policy

We want you to be happy with every order. If something isn't right, we'll make it right.

## Returns

You can return most items within 30 days of delivery for a full refund.

Items must be unused and in their original packaging.

Sale items can be exchanged for store credit within 30 days.

## How refunds are paid

Refunds go back to the original payment method within 5 business days.

Shipping costs are refunded when an item arrives damaged or isn't what you ordered.
`

export const controls: ShowcaseControl[] = [
  {
    id: 'file',
    label: 'File',
    items: [
      { value: 'config', label: 'satin.config.ts' },
      { value: 'policy', label: 'Refund policy.md' },
    ],
  },
]

const code = (file: string) =>
  file === 'config'
    ? `import { DiffViewer } from '@uisatin/pro/diff-viewer'

export function ConfigReview({ change }: { change: Change }) {
  return (
    <DiffViewer
      filename="satin.config.ts"
      oldValue={change.before}
      newValue={change.after}
      // Unified by default; Split puts Before and After side by side.
      defaultView="unified"
    />
  )
}`
    : `import { DiffViewer } from '@uisatin/pro/diff-viewer'

export function PolicyReview({ edit }: { edit: AgentEdit }) {
  return (
    <DiffViewer
      filename="Refund policy.md"
      oldValue={edit.before}
      newValue={edit.after}
      wrap // prose: lines wrap, nothing scrolls sideways
      meta={<>Edited by <strong>Assistant</strong> · Dec 13 at 10:42</>}
    />
  )
}`

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: v.file === 'config' ? 'satin.config.ts' : 'Refund policy.md',
  code: code(v.file),
}))

function Preview({ v }: { v: Record<string, string> }) {
  return (
    <div className="w-full max-w-3xl">
      {v.file === 'config' ? (
        <DiffViewer filename="satin.config.ts" oldValue={configBefore} newValue={configAfter} />
      ) : (
        <DiffViewer
          filename="Refund policy.md"
          oldValue={policyBefore}
          newValue={policyAfter}
          wrap
          meta={
            <>
              Edited by <span className="font-medium text-text-default">Assistant</span> · Dec 13 at 10:42
            </>
          }
        />
      )}
    </div>
  )
}

export default function DiffViewerDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Diff viewer" options={options} codeHtml={codeHtml} controls={controls} align="top" render={(id, v) => <Preview key={id} v={v} />} />
}
