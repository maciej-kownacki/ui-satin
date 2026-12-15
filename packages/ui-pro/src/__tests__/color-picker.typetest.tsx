/* Type test, never run: Color picker's props, controlled and uncontrolled value, the inline panel, the colour helpers, its labels and its ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  ColorPicker,
  ColorPickerPanel,
  colorPickerLabels,
  formatHex,
  hslToRgb,
  hsvToRgb,
  parseColor,
  rgbToHsl,
  rgbToHsv,
  type ColorPickerFormat,
  type ColorPickerPanelProps,
  type ColorPickerProps,
  type ColorPickerSwatchId,
  type ColorSwatch,
  type HslaColor,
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
  const [open, setOpen] = React.useState(false)
  return (
    <ColorPicker
      label="Workspace accent"
      alpha
      value={value}
      onChange={setValue}
      open={open}
      onOpenChange={setOpen}
      container={null}
    />
  )
}

export function Inline() {
  return <ColorPickerPanel ref={panelRef} defaultValue="#22C55E" alpha defaultFormat="hsl" onChange={(hex) => hex} aria-label="Accent" />
}

export function Formats() {
  const [format, setFormat] = React.useState<ColorPickerFormat>('rgb')
  return (
    <>
      <ColorPicker label="Accent" format={format} onFormatChange={setFormat} />
      <ColorPicker label="Accent" defaultFormat="css" onFormatChange={(f: ColorPickerFormat) => f} />
      <ColorPickerPanel format={format} onFormatChange={setFormat} />
    </>
  )
}

const formats: ColorPickerFormat[] = ['hex', 'rgb', 'css', 'hsl', 'hsb']
export const formatName: string = colorPickerLabels.colorPickerFormatName(formats[0]) + colorPickerLabels.colorPickerAlphaField + colorPickerLabels.colorPickerCopy
const hsla: HslaColor = rgbToHsl({ r: 1, g: 2, b: 3, a: 1 })
export const fromHsl: RgbaColor = hslToRgb(hsla)

// @ts-expect-error no such format
export const badFormat = <ColorPicker label="x" defaultFormat="cmyk" />

// @ts-expect-error onFormatChange gets a format
export const badFormatChange: ColorPickerPanelProps['onFormatChange'] = (n: number) => n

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

// @ts-expect-error recents are gone
export const recents = <ColorPicker label="Tag colour" recentColors={['#000']} />

// @ts-expect-error label is required
export const missingLabel = <ColorPicker />

// @ts-expect-error swatches need a name
export const unnamed: ColorSwatch = { value: '#fff' }

// @ts-expect-error size is a Button size
export const badSize: ColorPickerProps['size'] = 'huge'

// @ts-expect-error onChange gets a string
export const badChange = <ColorPicker label="x" onChange={(n: number) => n} />
