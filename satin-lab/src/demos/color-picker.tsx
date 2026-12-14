import * as React from 'react'
import { ColorPickerPanel } from '@uisatin/pro/color-picker'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

// ---- The picker alone, open: ColorPickerPanel on the popover's surface and width, nothing around
// it. ColorPicker puts this same panel in a Popover under its trigger; the code shows both.

const code = `import { ColorPicker, ColorPickerPanel } from '@uisatin/pro/color-picker'

// In a form: a swatch button that opens the picker in a popover.
// onChange is live; onCommit saves once a change settles.
export function WorkspaceAccent() {
  const [accent, setAccent] = useWorkspaceSetting('accent')
  const [recent, setRecent] = useUserSetting<string[]>('recentColors', [])
  return (
    <ColorPicker
      label="Workspace accent"
      alpha // values are #RRGGBBAA below 100%
      value={accent}
      onChange={setAccent}
      recentColors={recent}
      onRecentChange={setRecent}
      swatches={[
        { value: '#1F6FEB', name: 'Acme blue' },
        { value: '#E5533D', name: 'Ember' },
        // …your brand's named colours
      ]}
    />
  )
}

// Inline, always open: the panel on its own.
export function InlineAccent() {
  const [accent, setAccent] = React.useState('#1F6FEB')
  return <ColorPickerPanel alpha value={accent} onChange={setAccent} aria-label="Workspace accent" />
}`

export const options: ShowcaseOption[] = [{ id: 'panel', label: 'Color picker', code }]

const ACCENTS = [
  { value: '#1F6FEB', name: 'Acme blue' },
  { value: '#0F766E', name: 'Pine' },
  { value: '#7C3AED', name: 'Grape' },
  { value: '#E5533D', name: 'Ember' },
  { value: '#D97706', name: 'Honey' },
  { value: '#BE185D', name: 'Berry' },
  { value: '#334155', name: 'Graphite' },
  { value: '#111827', name: 'Ink' },
]

function Preview() {
  const [color, setColor] = React.useState('#1F6FEB')
  return (
    // mt-4 -mb-6: the stage pads 24 above and 64 below (room for an options switcher this demo
    // doesn't have), so this evens it to 40 all round, like the sides.
    <div className="mt-4 -mb-6 w-[320px] max-w-full rounded-xl border border-border-subtle bg-bg-popover p-4">
      <ColorPickerPanel
        alpha
        value={color}
        onChange={setColor}
        swatches={ACCENTS}
        recentColors={['#0EA5E9', '#1F6FEB99']}
        aria-label="Workspace accent"
      />
    </div>
  )
}

export default function ColorPickerDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Color picker" options={options} codeHtml={codeHtml} align="top" render={() => <Preview />} />
}
