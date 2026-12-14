/* Type test, never run: Color picker's props, controlled and uncontrolled value and recents, the inline panel, the colour helpers, its labels and its ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  ColorPicker,
  ColorPickerPanel,
  colorPickerLabels,
  formatHex,
  hsvToRgb,
  parseColor,
  rgbToHsv,
  type ColorPickerProps,
  type ColorPickerSwatchId,
  type ColorSwatch,
  type HsvaColor,
  type RgbaColor,
} from '../components/color-picker'

const swatches: ColorSwatch[] = [
  { value: '#E5533D', name: 'Brand' },
  { value: 'rgb(31, 111, 235)', name: 'Ocean' },
]
const ref = React.createRef<HTMLButtonElement>()
const panelRef = React.createRef<HTMLDivElement>()

export function Uncontrolled() {
  return (
    <ColorPicker
      ref={ref}
      label="Tag colour"
      defaultValue="#3B82F6"
      swatches={swatches}
      defaultRecentColors={['#EF4444']}
      onChange={(hex: string) => hex.toUpperCase()}
      onCommit={(hex: string) => hex}
      onOpenChange={(open: boolean) => open}
      side="bottom"
      align="start"
      size="lg"
      className="w-40"
    />
  )
}

export function Controlled() {
  const [value, setValue] = React.useState('#1F6FEB80')
  const [recent, setRecent] = React.useState<string[]>([])
  const [open, setOpen] = React.useState(false)
  return (
    <ColorPicker
      label="Workspace accent"
      alpha
      value={value}
      onChange={setValue}
      recentColors={recent}
      onRecentChange={setRecent}
      open={open}
      onOpenChange={setOpen}
      container={null}
    />
  )
}

export function Inline() {
  return <ColorPickerPanel ref={panelRef} defaultValue="#22C55E" alpha recentColors={['#000']} onChange={(hex) => hex} aria-label="Accent" />
}

export function Translated() {
  return (
    <SatinLabels
      labels={{
        colorPickerSwatches: 'Próbki',
        colorPickerSwatchName: (id: ColorPickerSwatchId) => id,
        colorPickerAreaValue: (s: number, v: number) => `${s} / ${v}`,
        colorPickerTrigger: (label: string, color: string) => `${label} – ${color}`,
      }}
    >
      <ColorPicker label="Kolor" />
    </SatinLabels>
  )
}

const rgba: RgbaColor | null = parseColor('#abc')
const hsva: HsvaColor = rgbToHsv({ r: 1, g: 2, b: 3, a: 1 })
export const hex: string = formatHex(hsvToRgb(hsva), true) + String(rgba)
export const labelSet: string = colorPickerLabels.colorPickerHex

// @ts-expect-error label is required
export const missingLabel = <ColorPicker />

// @ts-expect-error swatches need a name
export const unnamed: ColorSwatch = { value: '#fff' }

// @ts-expect-error size is a Button size
export const badSize: ColorPickerProps['size'] = 'huge'

// @ts-expect-error onChange gets a string
export const badChange = <ColorPicker label="x" onChange={(n: number) => n} />
