'use client'

import * as React from 'react'
import { Slider as SliderPrimitive } from 'radix-ui'
import { Check, Copy, NavArrowDown, WarningCircle } from 'iconoir-react'
import { Button } from '@uisatin/ui/button'
import { Input } from '@uisatin/ui/input'
import { InputGroup, InputGroupAddon } from '@uisatin/ui/input-group'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { Popover } from '@uisatin/ui/popover'
import { Select } from '@uisatin/ui/select'
import { GlassLens, LENS, ZOOM } from './glass-lens'

/**
 * Color picker: a colour for a tag, a folder or a workspace accent. Most people pick one of the
 * curated swatches; some paste a brand hex. A secondary Button shows the colour and its name (or
 * its hex) and opens a Popover titled by `label`, whose body is `ColorPickerPanel`. Focus opens on
 * the picked swatch, or on the area's thumb when no swatch matches the colour:
 *
 * - Swatches: a radio group of named colours (`swatches`, 16 by default: "Red", "Amber"…), 8 to
 *   a row. The arrow keys move through it and pick (←/→ follow the reading direction, ↑/↓ a row),
 *   Home and End go to the ends. The picked one carries a check, black or white by the colour's
 *   luminance; a colour that matches no swatch checks none. Each swatch has an inner border/strong
 *   ring, so white and near-surface colours keep their edge in both themes.
 * - The saturation and brightness area: one `slider` thumb, dragged (pointer capture) or moved with
 *   ←/→ (saturation) and ↑/↓ (brightness), 1% a press, 10% with Shift. It reads "Saturation 64%,
 *   brightness 80%".
 * - Hue, and with `alpha` an opacity track over a checker: Radix sliders with Slider's own thumb.
 *   The area and the tracks run left to right in every direction, as colour spaces do.
 * - The value row: a format Select (Hex, RGB, CSS, HSL, HSB; `format`, kept by ColorPicker
 *   across closing and opening) and one joined InputGroup of fields for it, with an opacity `%`
 *   field last when `alpha` is on. Hex shows six digits without `#`: six or eight apply as they
 *   are typed; `#abc`, `abc`, `rgb(…)` and `rgba(…)` apply on Enter, on blur or when the popover
 *   closes. CSS shows `rgb(31, 111, 235)` and takes anything `parseColor` reads. Something they
 *   can't read marks the field invalid on Enter and keeps the last good colour. RGB, HSL and HSB
 *   are three number fields: digits only, a number in range applies as typed, one past it is
 *   clamped on Enter or blur, ↑/↓ step by 1 (10 with Shift). Leaving a field puts back what it
 *   can't read. Escape mid-edit puts back the colour from when the edit began, without a commit,
 *   and keeps the popover open; a second Escape closes it. A Copy icon button (in the Hex or CSS field, else after the channels) copies the
 *   shown format as CSS-like text, the opacity only below 100%.
 *
 * The picker holds hue, saturation and brightness itself, so dragging to grey or black and back
 * keeps the hue. Values are hex: `#RRGGBB`, or `#RRGGBBAA` with `alpha` when it is below 100%.
 * `onChange` follows every move; `onCommit` comes once a change settles (pointer up, a key, a
 * swatch, an entered value) and on close if the last change hadn't. Swatch colours are the app's
 * data; everything around them is tokens. Every word is in SatinLabels.
 *
 * Other props, `ref` included, go to the trigger Button. `ColorPickerPanel` is the popover's body
 * on its own, for a picker laid out inline; its other props go to its root `div`.
 */

/** The default swatches' ids, named through `colorPickerSwatchName`. */
export type ColorPickerSwatchId =
  | 'red'
  | 'orange'
  | 'amber'
  | 'yellow'
  | 'lime'
  | 'green'
  | 'teal'
  | 'cyan'
  | 'sky'
  | 'blue'
  | 'indigo'
  | 'violet'
  | 'purple'
  | 'pink'
  | 'rose'
  | 'slate'

const swatchNames: Record<ColorPickerSwatchId, string> = {
  red: 'Red',
  orange: 'Orange',
  amber: 'Amber',
  yellow: 'Yellow',
  lime: 'Lime',
  green: 'Green',
  teal: 'Teal',
  cyan: 'Cyan',
  sky: 'Sky',
  blue: 'Blue',
  indigo: 'Indigo',
  violet: 'Violet',
  purple: 'Purple',
  pink: 'Pink',
  rose: 'Rose',
  slate: 'Slate',
}

/** How the value row shows the colour: one hex field, three channels or one CSS `rgb()`. */
export type ColorPickerFormat = 'hex' | 'rgb' | 'css' | 'hsl' | 'hsb'

const formatNames: Record<ColorPickerFormat, string> = {
  hex: 'Hex',
  rgb: 'RGB',
  css: 'CSS',
  hsl: 'HSL',
  hsb: 'HSB',
}
const FORMATS = Object.keys(formatNames) as ColorPickerFormat[]

/** The words Color picker says on its own. They join SatinLabels, so the app translates them there. */
export const colorPickerLabels = {
  /** The trigger's name: "Tag colour: Blue", "Tag colour: #1F6FEB". */
  colorPickerTrigger: (label: string, color: string): string => `${label}: ${color}`,
  /** The swatches' header and radio group: the named colours, under the value row. */
  colorPickerSwatches: 'Recent',
  /** The default swatches' names. */
  colorPickerSwatchName: (id: ColorPickerSwatchId): string => swatchNames[id],
  /** The saturation and brightness area's thumb. */
  colorPickerArea: 'Saturation and brightness',
  /** The area's spoken value. */
  colorPickerAreaValue: (saturation: number, brightness: number): string => `Saturation ${saturation}%, brightness ${brightness}%`,
  colorPickerHue: 'Hue',
  /** The hue slider's spoken value. */
  colorPickerHueValue: (degrees: number): string => `${degrees} degrees`,
  colorPickerAlpha: 'Opacity',
  /** The opacity slider's spoken value. */
  colorPickerAlphaValue: (percent: number): string => `${percent}%`,
  /** The format Select's name. */
  colorPickerFormat: 'Colour format',
  /** The formats' names in the Select. */
  colorPickerFormatName: (format: ColorPickerFormat): string => formatNames[format],
  /** The hex field's name. */
  colorPickerHex: 'Hex colour',
  /** The CSS field's name. */
  colorPickerCss: 'CSS colour',
  /** The RGB fields' names. */
  colorPickerRed: 'Red',
  colorPickerGreen: 'Green',
  colorPickerBlue: 'Blue',
  /** The HSL and HSB hue field's name (the slider is `colorPickerHue`). */
  colorPickerHueField: 'Hue degrees',
  colorPickerSaturation: 'Saturation',
  colorPickerLightness: 'Lightness',
  colorPickerBrightness: 'Brightness',
  /** The copy button in the value row: copies the colour in the shown format. */
  colorPickerCopy: 'Copy color',
  /** Said (politely) when the clipboard refuses; a copy that works says Free's `copied`. */
  colorPickerCopyFailed: 'Couldn’t copy the colour',
  /** The opacity field's name, after the colour's fields (the slider is `colorPickerAlpha`). */
  colorPickerAlphaField: 'Opacity percent',
  /** Under the value row when Enter finds no colour in the hex field. */
  colorPickerInvalid: 'Enter a hex like #1F6FEB or rgb(31, 111, 235)',
  /** Under the value row when Enter finds no colour in the CSS field. */
  colorPickerInvalidCss: 'Enter a colour like rgb(31, 111, 235) or #1F6FEB',
}

type ColorPickerLabels = typeof colorPickerLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends ColorPickerLabels {}
}

/** A swatch: its colour (any form `parseColor` reads) and its name, which screen readers say. */
export interface ColorSwatch {
  value: string
  name: string
}

/* ---------- colour maths ---------- */

/** 0–255 channels, alpha 0–1. */
export interface RgbaColor {
  r: number
  g: number
  b: number
  a: number
}

/** Hue 0–360, saturation and value (brightness) 0–100, alpha 0–1. */
export interface HsvaColor {
  h: number
  s: number
  v: number
  a: number
}

/** Hue 0–360, saturation and lightness 0–100, alpha 0–1. */
export interface HslaColor {
  h: number
  s: number
  l: number
  a: number
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/**
 * Reads `#abc`, `abc`, `#abcd`, `#aabbcc`, `#aabbccdd` (with or without `#`), `rgb(r, g, b)`,
 * `rgba(r, g, b, a)` and `rgb(r g b / a)` (channels as numbers or percentages). Anything else is
 * `null`.
 */
export function parseColor(input: string): RgbaColor | null {
  const text = input.trim().toLowerCase()
  const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text)
  if (hex) {
    const digits = hex[1].length <= 4 ? [...hex[1]].map((c) => c + c).join('') : hex[1]
    const byte = (i: number) => parseInt(digits.slice(i, i + 2), 16)
    return { r: byte(0), g: byte(2), b: byte(4), a: digits.length === 8 ? byte(6) / 255 : 1 }
  }
  const fn = /^rgba?\(([^)]*)\)$/.exec(text)
  if (!fn) return null
  const parts = fn[1].split(/[\s,/]+/).filter(Boolean)
  if (parts.length !== 3 && parts.length !== 4) return null
  const read = (part: string, scale: number) => {
    const percent = part.endsWith('%')
    const n = Number(percent ? part.slice(0, -1) : part)
    if (!Number.isFinite(n)) return null
    const value = percent ? (n / 100) * scale : n
    return value < 0 || value > scale ? null : value
  }
  const [r, g, b] = parts.slice(0, 3).map((p) => read(p, 255))
  const a = parts[3] == null ? 1 : read(parts[3], 1)
  if (r == null || g == null || b == null || a == null) return null
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b), a }
}

const byteHex = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0').toUpperCase()

/** `#RRGGBB`, or `#RRGGBBAA` when `withAlpha` and the colour is see-through. */
export function formatHex({ r, g, b, a }: RgbaColor, withAlpha = false): string {
  return `#${byteHex(r)}${byteHex(g)}${byteHex(b)}${withAlpha && a < 1 ? byteHex(a * 255) : ''}`
}

export function rgbToHsv({ r, g, b, a }: RgbaColor): HsvaColor {
  const [rr, gg, bb] = [r / 255, g / 255, b / 255]
  const max = Math.max(rr, gg, bb)
  const d = max - Math.min(rr, gg, bb)
  let h = 0
  if (d) {
    if (max === rr) h = ((gg - bb) / d) % 6
    else if (max === gg) h = (bb - rr) / d + 2
    else h = (rr - gg) / d + 4
    h = (h * 60 + 360) % 360
  }
  return { h, s: max ? (d / max) * 100 : 0, v: max * 100, a }
}

export function hsvToRgb({ h, s, v, a }: HsvaColor): RgbaColor {
  const ss = s / 100
  const vv = v / 100
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round((vv - vv * ss * Math.max(0, Math.min(k, 4 - k, 1))) * 255)
  }
  return { r: f(5), g: f(3), b: f(1), a }
}

// HSV and HSL share the hue; these convert the rest exactly, so a typed HSL value keeps it.
const hsvToHsl = ({ h, s, v, a }: HsvaColor): HslaColor => {
  const vv = v / 100
  const l = vv * (1 - s / 200)
  return { h, s: l === 0 || l === 1 ? 0 : ((vv - l) / Math.min(l, 1 - l)) * 100, l: l * 100, a }
}
const hslToHsv = ({ h, s, l, a }: HslaColor): HsvaColor => {
  const ll = l / 100
  const v = ll + (s / 100) * Math.min(ll, 1 - ll)
  return { h, s: v ? 2 * (1 - ll / v) * 100 : 0, v: v * 100, a }
}

export function rgbToHsl(rgba: RgbaColor): HslaColor {
  return hsvToHsl(rgbToHsv(rgba))
}

export function hslToRgb(hsla: HslaColor): RgbaColor {
  return hsvToRgb(hslToHsv(hsla))
}

/** Relative luminance (WCAG), 0–1: picks the check's colour on a swatch. */
const luminance = ({ r, g, b }: RgbaColor) => {
  const lin = (c: number) => {
    const x = c / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

const cssColor = ({ r, g, b, a }: RgbaColor) => `rgb(${r} ${g} ${b} / ${a})`

/** The hex a colour normalises to in this picker, or null when it can't be read. */
const normalize = (value: string | undefined, alpha: boolean) => {
  const rgba = value == null ? null : parseColor(value)
  return rgba ? formatHex(alpha ? rgba : { ...rgba, a: 1 }, alpha) : null
}

/* ---------- inline paint: colours are the app's data, the rest tokens ---------- */

// A swatch's edge: an inner border/strong ring, so white and colours near the surface keep it.
const swatchRing = 'inset 0 0 0 var(--border-width-strong) var(--border-strong)'
// The area's and the tracks' edge: decoration, so the default width.
const surfaceRing = 'inset 0 0 0 var(--border-width-default) var(--border-default)'
// Under see-through colours: an 8px checker in two surface tokens.
const checker = 'repeating-conic-gradient(var(--bg-muted) 0% 25%, var(--bg-popover) 0% 50%)'
const hueGradient = 'linear-gradient(to right, #FF0000, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000)'
const checkBlack = 'var(--color-black)'
const checkWhite = 'var(--color-white)'

/** A colour over the checker (the checker only shows where it is see-through). */
const paint = (rgba: RgbaColor): React.CSSProperties => ({
  backgroundImage: `linear-gradient(${cssColor(rgba)}, ${cssColor(rgba)}), ${checker}`,
  backgroundSize: '8px 8px',
  boxShadow: swatchRing,
})

const focusRing = 'satin-focus:outline-2 satin-focus:outline-solid satin-focus:outline-offset-2 satin-focus:outline-action-focus-ring'
const swatchClass = /* @__PURE__ */ cn(
  'relative grid aspect-square w-full cursor-pointer place-items-center rounded-lg outline-none',
  focusRing,
)
// Slider's thumb, verbatim (slider.tsx).
const thumbClass = /* @__PURE__ */ cn(
  'relative block size-4 cursor-grab rounded-full border border-strong border-border-strong bg-bg-popover outline-none active:cursor-grabbing',
  '[box-shadow:0_1px_3px_0_var(--effect-shadow-sm)]',
  'transition-[border-color,box-shadow] duration-(--duration-fast) ease-(--ease-out)',
  'hover:border-text-subtle focus-visible:[box-shadow:0_0_0_2px_var(--action-focus-ring)]',
  'data-[disabled]:cursor-not-allowed data-[disabled]:hover:border-border-strong',
)

// The lens's centre mark: the thumb's ring and shadow, smaller and hollow, with a shade inside
// too, so it holds on white and on black.
const lensMarkerClass =
  'pointer-events-none absolute top-1/2 left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-strong border-border-strong [box-shadow:0_1px_3px_0_var(--effect-shadow-sm),inset_0_1px_3px_0_var(--effect-shadow-sm)]'

const defaultSwatchHex: Record<ColorPickerSwatchId, string> = {
  red: '#EF4444',
  orange: '#F97316',
  amber: '#F59E0B',
  yellow: '#EAB308',
  lime: '#84CC16',
  green: '#22C55E',
  teal: '#14B8A6',
  cyan: '#06B6D4',
  sky: '#0EA5E9',
  blue: '#3B82F6',
  indigo: '#6366F1',
  violet: '#8B5CF6',
  purple: '#A855F7',
  pink: '#EC4899',
  rose: '#F43F5E',
  slate: '#64748B',
}

/** The 16 default swatches, named in the labels' language. */
function useDefaultSwatches(labels: ColorPickerLabels) {
  return React.useMemo<ColorSwatch[]>(
    () => (Object.keys(defaultSwatchHex) as ColorPickerSwatchId[]).map((id) => ({ value: defaultSwatchHex[id], name: labels.colorPickerSwatchName(id) })),
    [labels],
  )
}

function useLabels() {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...colorPickerLabels, ...labels }), [labels])
}

const COLUMNS = 8
// Eight to a row, inline: the only place a Pro component lays out eight columns.
const gridStyle: React.CSSProperties = { gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` }

/**
 * ColorPicker's hold on the value row's pending edit: closing the popover applies it first, so the
 * close commits and records the typed colour once (the field's blur comes after the close).
 */
const FlushContext = React.createContext<React.RefObject<(() => void) | null> | null>(null)

/** The swatch whose colour this is, if any. */
const swatchFor = (swatches: ColorSwatch[], hex: string, alpha: boolean) => swatches.find((s) => normalize(s.value, alpha) === hex)

/* ---------- ColorPickerPanel ---------- */

export interface ColorPickerPanelProps extends Omit<React.ComponentProps<'div'>, 'onChange' | 'defaultValue' | 'children'> {
  /** The colour, as hex (or anything `parseColor` reads). */
  value?: string
  defaultValue?: string
  /** Every change, live: `#RRGGBB`, or `#RRGGBBAA` with `alpha` below 100%. */
  onChange?: (value: string) => void
  /** Once a change settles: pointer up, a key, a swatch, an entered value. */
  onCommit?: (value: string) => void
  /** Named colours. Default: 16 from Red to Slate. */
  swatches?: ColorSwatch[]
  /** Adds the opacity slider and `%` field; values gain two digits when below 100%. */
  alpha?: boolean
  /** The value row's format. */
  format?: ColorPickerFormat
  /** Default `'hex'`. */
  defaultFormat?: ColorPickerFormat
  onFormatChange?: (format: ColorPickerFormat) => void
}

/**
 * The picker itself: the saturation and brightness area, hue (and opacity), the value row and
 * the swatches. ColorPicker's popover body; use it on its own for an inline
 * picker. Other props, `ref` included, go to its root `div`.
 */
export function ColorPickerPanel({
  value,
  defaultValue,
  onChange,
  onCommit,
  swatches: swatchesProp,
  alpha = false,
  format: formatProp,
  defaultFormat = 'hex',
  onFormatChange,
  className,
  ...props
}: ColorPickerPanelProps) {
  const labels = useLabels()
  const defaults = useDefaultSwatches(labels)
  const swatches = swatchesProp ?? defaults
  const [innerFormat, setInnerFormat] = React.useState(defaultFormat)
  const format = formatProp ?? innerFormat

  const [hsva, setHsva] = React.useState<HsvaColor>(() => {
    const rgba = parseColor(value ?? defaultValue ?? swatches[0]?.value ?? '#000000') ?? { r: 0, g: 0, b: 0, a: 1 }
    return rgbToHsv(alpha ? rgba : { ...rgba, a: 1 })
  })
  const rgba = hsvToRgb(hsva)
  const hex = formatHex(rgba, alpha)

  // Controlled: take the incoming colour only when it isn't what our HSV already makes, so a hue
  // survives grey and black. Keep the hue (and the saturation at black) the colour can't carry.
  const incoming = value === undefined ? null : normalize(value, alpha)
  if (incoming && incoming !== hex) {
    const parsed = parseColor(incoming)!
    const next = rgbToHsv(parsed)
    if (next.s === 0 || next.v === 0) next.h = hsva.h
    if (next.v === 0) next.s = hsva.s
    if (formatHex(hsvToRgb(next), alpha) !== hex) setHsva(next)
  }

  const latest = React.useRef({ hsva, hex, onChange, onCommit, alpha })
  latest.current = { hsva, hex, onChange, onCommit, alpha }

  const change = (next: HsvaColor, commit = false) => {
    const nextHex = formatHex(hsvToRgb(next), latest.current.alpha)
    setHsva(next)
    latest.current.hsva = next
    if (nextHex !== latest.current.hex) {
      latest.current.hex = nextHex
      latest.current.onChange?.(nextHex)
    }
    if (commit) latest.current.onCommit?.(nextHex)
  }
  const commit = () => latest.current.onCommit?.(latest.current.hex)

  /** A colour from outside the HSV controls. Keep the hue (and the saturation at black) it can't carry. */
  const fromRgba = (rgba: RgbaColor, settle: boolean) => {
    const next = rgbToHsv(latest.current.alpha ? rgba : { ...rgba, a: 1 })
    if (next.s === 0 || next.v === 0) next.h = latest.current.hsva.h
    if (next.v === 0) next.s = latest.current.hsva.s
    change(next, settle)
  }
  /** A swatch: its colour whole. */
  const pick = (input: string) => {
    const parsed = parseColor(input)
    if (parsed) fromRgba(parsed, true)
  }
  /** Typed into the hex or CSS field: an alpha below 1 applies, else the opacity stays. Settled by the row. */
  const pickTyped = (input: string) => {
    const parsed = parseColor(input)
    if (!parsed) return false
    fromRgba({ ...parsed, a: parsed.a < 1 ? parsed.a : latest.current.hsva.a }, false)
    return true
  }
  // HSL's saturation, kept from the last HSL edit for the colour it made: at lightness 0 or 100
  // the colour can't carry one, so lightness back to 50 would otherwise come back grey.
  const hslSat = React.useRef<{ s: number; hex: string } | null>(null)
  const hslOf = (cur: HsvaColor, curHex: string) => {
    const hsl = hsvToHsl(cur)
    if ((hsl.l <= 0 || hsl.l >= 100) && hslSat.current?.hex === curHex) hsl.s = hslSat.current.s
    return hsl
  }
  const fromHsl = (key: 'h' | 's' | 'l', n: number, settle: boolean) => {
    const cur = latest.current.hsva
    const want = { ...hslOf(cur, latest.current.hex), [key]: n }
    const next = hslToHsv(want)
    if (next.v === 0) next.s = cur.s
    change(next, settle)
    hslSat.current = { s: want.s, hex: latest.current.hex }
  }
  const channel = (key: 'r' | 'g' | 'b', n: number, settle: boolean) => fromRgba({ ...hsvToRgb(latest.current.hsva), [key]: n }, settle)
  const hsb = (key: 'h' | 's' | 'v' | 'a', n: number, settle: boolean) => change({ ...latest.current.hsva, [key]: key === 'a' ? n / 100 : n }, settle)

  const hsl = hslOf(hsva, hex)
  const num = (key: string, label: string, value: number, max: number, apply: (n: number, settle: boolean) => void): Segment => ({
    kind: 'number',
    key,
    label,
    value: Math.round(value),
    max,
    apply,
  })
  const segments: Segment[] =
    format === 'rgb'
      ? [
          num('r', labels.colorPickerRed, rgba.r, 255, (n, x) => channel('r', n, x)),
          num('g', labels.colorPickerGreen, rgba.g, 255, (n, x) => channel('g', n, x)),
          num('b', labels.colorPickerBlue, rgba.b, 255, (n, x) => channel('b', n, x)),
        ]
      : format === 'hsl'
        ? [
            num('hsl-h', labels.colorPickerHueField, hsva.h, 360, (n, x) => fromHsl('h', n, x)),
            num('hsl-s', labels.colorPickerSaturation, hsl.s, 100, (n, x) => fromHsl('s', n, x)),
            num('hsl-l', labels.colorPickerLightness, hsl.l, 100, (n, x) => fromHsl('l', n, x)),
          ]
        : format === 'hsb'
          ? [
              num('hsb-h', labels.colorPickerHueField, hsva.h, 360, (n, x) => hsb('h', n, x)),
              num('hsb-s', labels.colorPickerSaturation, hsva.s, 100, (n, x) => hsb('s', n, x)),
              num('hsb-v', labels.colorPickerBrightness, hsva.v, 100, (n, x) => hsb('v', n, x)),
            ]
          : format === 'css'
            ? [
                {
                  kind: 'text',
                  key: 'css',
                  label: labels.colorPickerCss,
                  value: `rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`,
                  invalidText: labels.colorPickerInvalidCss,
                  // A whole rgb() or six or eight digits apply as typed; the rest on Enter.
                  live: (text) => (/^\s*rgba?\(.*\)\s*$/i.test(text) || fullHex(text)) && pickTyped(text),
                  apply: pickTyped,
                },
              ]
            : [
                {
                  kind: 'text',
                  key: 'hex',
                  label: labels.colorPickerHex,
                  value: hex.slice(1, 7),
                  invalidText: labels.colorPickerInvalid,
                  // Six or eight digits are a whole colour: apply it as it is typed.
                  live: (text) => fullHex(text) && pickTyped(text),
                  apply: pickTyped,
                },
              ]
  // What Copy puts on the clipboard: the shown format as something that pastes as a colour, with
  // the opacity only when it is below 100%.
  // Two decimals; an opacity that rounds to 1 (0.995 and up) is left out, as at 100%.
  const a2 = Math.round(hsva.a * 100) / 100
  const a = alpha && a2 < 1 ? a2 : null
  const r = Math.round
  const copyText =
    format === 'hex'
      ? hex
      : format === 'hsl'
        ? a == null
          ? `hsl(${r(hsva.h)}, ${r(hsl.s)}%, ${r(hsl.l)}%)`
          : `hsla(${r(hsva.h)}, ${r(hsl.s)}%, ${r(hsl.l)}%, ${a})`
        : format === 'hsb'
          ? a == null
            ? `hsb(${r(hsva.h)}, ${r(hsva.s)}%, ${r(hsva.v)}%)`
            : `hsba(${r(hsva.h)}, ${r(hsva.s)}%, ${r(hsva.v)}%, ${a})`
          : a == null
            ? `rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`
            : `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${a})`
  if (alpha) segments.push(num('a', labels.colorPickerAlphaField, hsva.a * 100, 100, (n, x) => hsb('a', n, x)))

  const checkedIndex = swatches.findIndex((s) => normalize(s.value, alpha) === hex)

  return (
    <div {...props} data-slot="color-picker-panel" className={cn('flex flex-col gap-2', className)}>
      <div className="flex flex-col gap-1.5">
        <ColorArea hsva={hsva} labels={labels} onChange={change} onCommit={commit} />
        <div className="flex flex-col gap-1">
          <Track
            label={labels.colorPickerHue}
            valueText={labels.colorPickerHueValue}
            max={360}
            value={Math.round(hsva.h)}
            background={hueGradient}
            onChange={(h) => change({ ...latest.current.hsva, h })}
            onCommit={commit}
          />
          {alpha && (
            <Track
              label={labels.colorPickerAlpha}
              valueText={labels.colorPickerAlphaValue}
              max={100}
              value={Math.round(hsva.a * 100)}
              background={`linear-gradient(to right, ${cssColor({ ...rgba, a: 0 })}, ${cssColor({ ...rgba, a: 1 })}), ${checker}`}
              checker
              onChange={(a) => change({ ...latest.current.hsva, a: a / 100 })}
              onCommit={commit}
            />
          )}
        </div>
      </div>
      <ValueRow
        format={format}
        labels={labels}
        segments={segments}
        copyText={copyText}
        getHex={() => latest.current.hex}
        getHsva={() => latest.current.hsva}
        restore={(start) => change(start)}
        onCommit={commit}
        onFormatChange={(next) => {
          if (formatProp === undefined) setInnerFormat(next)
          onFormatChange?.(next)
        }}
      />
      {swatches.length > 0 && (
        // 16px under the value row, twice the panel's 8.
        <div className="mt-2 flex flex-col gap-1">
          {/* The group is named by the same word; the header is for the eye. */}
          <span aria-hidden className="text-sm leading-[18px] text-text-muted">
            {labels.colorPickerSwatches}
          </span>
          <SwatchGrid swatches={swatches} checkedIndex={checkedIndex} alpha={alpha} label={labels.colorPickerSwatches} onPick={(s) => pick(s.value)} />
        </div>
      )}
    </div>
  )
}

/* ---------- swatches ---------- */

function SwatchGrid({
  swatches,
  checkedIndex,
  alpha,
  label,
  onPick,
}: {
  swatches: ColorSwatch[]
  checkedIndex: number
  alpha: boolean
  label: string
  onPick: (swatch: ColorSwatch) => void
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  // The tab stop: the checked swatch, else the last one focused, else the first.
  const [active, setActive] = React.useState(0)
  const tabIndex = checkedIndex >= 0 ? checkedIndex : Math.min(active, swatches.length - 1)

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const el = event.currentTarget
    const rtl = (getComputedStyle(el).direction || el.closest('[dir]')?.getAttribute('dir')) === 'rtl'
    const step: Record<string, number> = {
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
      ArrowDown: COLUMNS,
      ArrowUp: -COLUMNS,
    }
    let next: number | null = null
    if (event.key in step) next = index + step[event.key]
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = swatches.length - 1
    if (next == null) return
    event.preventDefault()
    next = clamp(next, 0, swatches.length - 1)
    if (next === index) return
    setActive(next)
    refs.current[next]?.focus({ preventScroll: true })
    onPick(swatches[next])
  }

  return (
    <div role="radiogroup" aria-label={label} data-slot="color-picker-swatches" className="grid gap-2" style={gridStyle}>
      {swatches.map((swatch, i) => {
        const rgba = parseColor(swatch.value) ?? { r: 0, g: 0, b: 0, a: 1 }
        const checked = i === checkedIndex
        return (
          <button
            key={`${swatch.value}-${i}`}
            ref={(node) => {
              refs.current[i] = node
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={swatch.name}
            title={swatch.name}
            tabIndex={i === tabIndex ? 0 : -1}
            data-slot="color-picker-swatch"
            data-checked={checked || undefined}
            className={swatchClass}
            style={paint(alpha ? rgba : { ...rgba, a: 1 })}
            onFocus={() => setActive(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
            onClick={() => onPick(swatch)}
          >
            {checked && <Check aria-hidden className="size-4" strokeWidth={2} style={{ color: luminance(rgba) > 0.4 ? checkBlack : checkWhite }} />}
          </button>
        )
      })}
    </div>
  )
}

/* ---------- saturation and brightness ---------- */

function ColorArea({
  hsva,
  labels,
  onChange,
  onCommit,
}: {
  hsva: HsvaColor
  labels: ColorPickerLabels
  onChange: (next: HsvaColor) => void
  onCommit: () => void
}) {
  const areaRef = React.useRef<HTMLDivElement>(null)
  const thumbRef = React.useRef<HTMLSpanElement>(null)
  const dragging = React.useRef(false)
  const latest = React.useRef(hsva)
  latest.current = hsva
  const [lens, setLens] = React.useState<Lens | null>(null)

  /** The lens on the pointer (hover), or on the thumb (a drag, the arrow keys). */
  const lensOnPointer = (event: React.PointerEvent) => {
    const rect = areaRef.current?.getBoundingClientRect()
    if (!rect || !rect.width || !rect.height) return
    setLens({ rect, at: { x: clamp(event.clientX - rect.left, 0, rect.width), y: clamp(event.clientY - rect.top, 0, rect.height) } })
  }
  const lensOnThumb = () => {
    const rect = areaRef.current?.getBoundingClientRect()
    if (rect && rect.width && rect.height) setLens({ rect, at: null })
  }

  // The lens is placed from the area's box when it shows, so a scroll that moves the area hides it.
  const lensShown = !!lens
  React.useEffect(() => {
    if (!lensShown) return
    const onScroll = (e: Event) => {
      const target = e.target as Node
      if (target !== document && !target.contains?.(areaRef.current)) return
      setLens(null)
    }
    window.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => window.removeEventListener('scroll', onScroll, { capture: true })
  }, [lensShown])

  const fromPointer = (event: React.PointerEvent) => {
    const rect = areaRef.current?.getBoundingClientRect()
    if (!rect || !rect.width || !rect.height) return
    const s = clamp(((event.clientX - rect.left) / rect.width) * 100, 0, 100)
    const v = clamp(100 - ((event.clientY - rect.top) / rect.height) * 100, 0, 100)
    onChange({ ...latest.current, s, v })
  }

  const s = Math.round(hsva.s)
  const v = Math.round(hsva.v)
  const pure = hsvToRgb({ h: hsva.h, s: 100, v: 100, a: 1 })
  const background = `linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, ${cssColor(pure)})`

  return (
    <div
      ref={areaRef}
      dir="ltr"
      data-slot="color-picker-area"
      className="relative h-40 w-full shrink-0 touch-none rounded-xl select-none"
      style={{
        cursor: 'crosshair',
        backgroundImage: background,
        boxShadow: surfaceRing,
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        dragging.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
        thumbRef.current?.focus({ preventScroll: true })
        fromPointer(event)
        lensOnThumb()
      }}
      onPointerOver={(event) => {
        if (!dragging.current) lensOnPointer(event)
      }}
      onPointerMove={(event) => {
        if (dragging.current) fromPointer(event)
        else lensOnPointer(event)
      }}
      onPointerLeave={() => {
        if (!dragging.current) setLens(null)
      }}
      onPointerUp={(event) => {
        if (!dragging.current) return
        dragging.current = false
        event.currentTarget.releasePointerCapture(event.pointerId)
        onCommit()
        // Let go over the area, the lens goes back to the pointer; outside it, it goes.
        const rect = event.currentTarget.getBoundingClientRect()
        const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom
        if (inside) lensOnPointer(event)
        else setLens(null)
      }}
      onPointerCancel={() => {
        setLens(null)
        if (!dragging.current) return
        dragging.current = false
        onCommit()
      }}
    >
      {/* Placed by inline percentages, no transition: the thumb stays under the pointer. */}
      <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${hsva.s}%`, top: `${100 - hsva.v}%` }}>
        <span
          ref={thumbRef}
          role="slider"
          tabIndex={0}
          aria-label={labels.colorPickerArea}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={s}
          aria-valuetext={labels.colorPickerAreaValue(s, v)}
          data-slot="color-picker-area-thumb"
          className={thumbClass}
          style={{ backgroundColor: cssColor(hsvToRgb({ ...hsva, a: 1 })) }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setLens(null)
              return
            }
            const by = event.shiftKey ? 10 : 1
            const d: Record<string, [number, number]> = { ArrowRight: [by, 0], ArrowLeft: [-by, 0], ArrowUp: [0, by], ArrowDown: [0, -by] }
            const delta = d[event.key]
            if (!delta) return
            event.preventDefault()
            const cur = latest.current
            onChange({ ...cur, s: clamp(Math.round(cur.s) + delta[0], 0, 100), v: clamp(Math.round(cur.v) + delta[1], 0, 100) })
            onCommit()
            // Only from the keyboard's focus: a key pressed after a click on the area doesn't show it.
            if (event.currentTarget.matches(':focus-visible')) lensOnThumb()
          }}
          onBlur={() => {
            if (!dragging.current) setLens(null)
          }}
        />
      </span>
      {lens && <AreaLens lens={lens} hsva={hsva} background={background} />}
    </div>
  )
}

/** Where the lens is: the area's box when it showed, and the pointer in it, or null for the thumb. */
interface Lens {
  rect: DOMRect
  at: { x: number; y: number } | null
}

/**
 * The area's lens: a copy of its gradient at the area's size, centred on the pointer or the
 * thumb, with a ring at the centre in the thumb's own look (border/strong, its shadow), hollow
 * so the magnified colour shows through it.
 */
function AreaLens({ lens, hsva, background }: { lens: Lens; hsva: HsvaColor; background: string }) {
  const { rect } = lens
  const at = lens.at ?? { x: (hsva.s / 100) * rect.width, y: ((100 - hsva.v) / 100) * rect.height }
  return (
    <GlassLens
      slot="color-picker-lens"
      x={rect.left + at.x - LENS / 2}
      y={rect.top + at.y - LENS / 2}
      tx={LENS / 2 - ZOOM * at.x}
      ty={LENS / 2 - ZOOM * at.y}
      overlay={<span className={lensMarkerClass} />}
    >
      <div className="rounded-xl" style={{ width: rect.width, height: rect.height, backgroundImage: background, boxShadow: surfaceRing }} />
    </GlassLens>
  )
}

/* ---------- hue and opacity ---------- */

function Track({
  label,
  valueText,
  max,
  value,
  background,
  checker: withChecker = false,
  onChange,
  onCommit,
}: {
  label: string
  valueText: (n: number) => string
  max: number
  value: number
  background: string
  checker?: boolean
  onChange: (n: number) => void
  onCommit: () => void
}) {
  return (
    <SliderPrimitive.Root
      dir="ltr"
      min={0}
      max={max}
      step={1}
      value={[value]}
      onValueChange={([n]) => onChange(n)}
      onValueCommit={onCommit}
      data-slot="color-picker-track"
      className="relative flex h-5 w-full min-w-0 shrink-0 touch-none items-center select-none"
    >
      <SliderPrimitive.Track
        className="relative h-3 grow cursor-pointer rounded-full"
        style={{ backgroundImage: background, backgroundSize: withChecker ? '100% 100%, 8px 8px' : undefined, boxShadow: surfaceRing }}
      />
      <SliderPrimitive.Thumb aria-label={label} aria-valuetext={valueText(value)} className={thumbClass} />
    </SliderPrimitive.Root>
  )
}

/* ---------- value row ---------- */

/** One field of the value row: a 0–max number, or text (hex, CSS) that `parseColor` reads. */
type Segment =
  | { kind: 'number'; key: string; label: string; value: number; max: number; apply: (n: number, settle: boolean) => void }
  | { kind: 'text'; key: string; label: string; value: string; invalidText: string; live: (text: string) => boolean; apply: (text: string) => boolean }

const fullHex = (text: string) => /^#?([0-9a-f]{6}|[0-9a-f]{8})$/i.test(text.trim())

/**
 * The format Select and the joined fields for it. One edit at a time: the field being typed in
 * holds a draft until Enter, blur, Escape or the popover closing (FlushContext); the edit commits
 * once, when it leaves the colour other than it found it.
 */
function ValueRow({
  format,
  labels,
  segments,
  copyText,
  getHex,
  getHsva,
  restore,
  onCommit,
  onFormatChange,
}: {
  format: ColorPickerFormat
  labels: ReturnType<typeof useLabels>
  segments: Segment[]
  copyText: string
  getHex: () => string
  getHsva: () => HsvaColor
  /** Puts the colour back to one the edit began from, without a commit. */
  restore: (hsva: HsvaColor) => void
  onCommit: () => void
  onFormatChange: (format: ColorPickerFormat) => void
}) {
  const errorId = React.useId()
  // The field being typed in and its text. The ref is read by a flush that runs before this
  // render's state lands (the popover closing, then the blur).
  const [draft, setDraftState] = React.useState<{ key: string; text: string } | null>(null)
  const draftRef = React.useRef(draft)
  const setDraft = (next: { key: string; text: string } | null) => {
    draftRef.current = next
    setDraftState(next)
  }
  const [invalid, setInvalid] = React.useState<string | null>(null)
  // The colour when the edit began: the edit commits if it leaves another, and Escape goes back to it.
  const startHex = React.useRef<string | null>(null)
  const startHsva = React.useRef<HsvaColor | null>(null)
  const latest = React.useRef({ segments, getHex, getHsva, restore, onCommit })
  latest.current = { segments, getHex, getHsva, restore, onCommit }

  const begin = () => {
    if (startHex.current != null) return
    startHex.current = latest.current.getHex()
    startHsva.current = latest.current.getHsva()
  }
  const finish = () => {
    const start = startHex.current
    startHex.current = null
    setDraft(null)
    setInvalid(null)
    if (start != null && latest.current.getHex() !== start) latest.current.onCommit()
  }
  const readNumber = (text: string, max: number) => (/^\d+$/.test(text) ? clamp(Number(text), 0, max) : null)
  /** Applies a draft without settling; false when there is nothing it can read. */
  const apply = ({ key, text }: { key: string; text: string }) => {
    const seg = latest.current.segments.find((s) => s.key === key)
    if (!seg) return false
    if (seg.kind === 'text') return seg.apply(text)
    const n = readNumber(text, seg.max)
    if (n == null) return false
    seg.apply(n, false)
    return true
  }
  /** Blur or close: what it can read applies, anything else goes back. Once per edit. */
  const flush = () => {
    const pending = draftRef.current
    if (pending == null) return
    apply(pending)
    finish()
  }
  // Registered with ColorPicker, which flushes the edit when its popover closes.
  const flushRef = React.useContext(FlushContext)
  const flushLatest = React.useRef(flush)
  flushLatest.current = flush
  React.useLayoutEffect(() => {
    if (!flushRef) return
    const run = () => flushLatest.current()
    flushRef.current = run
    return () => {
      if (flushRef.current !== run) return
      flushRef.current = null
      // The app closed a controlled popover: the field goes before ColorPicker counts the close.
      run()
    }
  }, [flushRef])

  const type = (key: string, text: string) => {
    begin()
    setDraft({ key, text })
    setInvalid(null)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>, seg: Segment) => {
    const pending = draftRef.current?.key === seg.key ? draftRef.current : null
    if (event.key === 'Enter') {
      event.preventDefault()
      if (!pending) return
      if (apply(pending) || seg.kind === 'number') finish()
      else setInvalid(seg.key)
    } else if (event.key === 'Escape') {
      // ColorPicker keeps its popover open while the field is `data-dirty`: the colour goes back
      // to the one the edit began from, so the edit has nothing to commit.
      if (!pending) return
      if (startHsva.current) latest.current.restore(startHsva.current)
      finish()
    } else if (seg.kind === 'number' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault()
      const from = (pending && readNumber(pending.text, seg.max)) ?? seg.value
      begin()
      seg.apply(clamp(from + (event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : 1), 0, seg.max), false)
      finish()
    }
  }

  const message = segments.find((s) => s.key === invalid)
  // Hex and CSS: Copy sits inside the one field, at its end. Three channels: its own segment
  // before the opacity %, so the numbers keep their room.
  const single = segments[0].kind === 'text'
  const copy = <CopyButton text={copyText} labels={labels} />
  return (
    <div data-slot="color-picker-values" data-format={format} className="satin-color-picker-values flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          size="sm"
          aria-label={labels.colorPickerFormat}
          options={FORMATS.map((f) => ({ value: f, label: labels.colorPickerFormatName(f) }))}
          value={format}
          onValueChange={(v) => onFormatChange(v as ColorPickerFormat)}
          wrapperClassName="w-18 shrink-0"
        />
        <InputGroup size="sm" className="min-w-0 flex-1 tabular-nums">
          {segments.map((seg, i) => {
            const shown = seg.kind === 'number' ? String(seg.value) : seg.value
            const text = draft?.key === seg.key ? draft.text : shown
            const field = (
              <Input
                key={seg.key}
                aria-label={seg.label}
                value={text}
                error={invalid === seg.key}
                aria-describedby={invalid === seg.key ? errorId : undefined}
                spellCheck={false}
                autoComplete="off"
                inputMode={seg.kind === 'number' ? 'numeric' : undefined}
                maxLength={seg.kind === 'number' ? 3 : undefined}
                trailingText={seg.key === 'a' ? '%' : undefined}
                trailingIcon={single && seg === segments[0] ? copy : undefined}
                data-dirty={draft?.key === seg.key ? '' : undefined}
                wrapperClassName={seg.key === 'a' ? 'satin-color-picker-alpha' : undefined}
                onChange={(event) => {
                  if (seg.kind === 'text') {
                    type(seg.key, event.target.value)
                    seg.live(event.target.value)
                    return
                  }
                  const digits = event.target.value.replace(/\D/g, '').slice(0, 3)
                  type(seg.key, digits)
                  // A number in range applies as typed; one past it waits for Enter or blur.
                  if (digits && Number(digits) <= seg.max) seg.apply(Number(digits), false)
                }}
                onKeyDown={(event) => onKeyDown(event, seg)}
                onBlur={flush}
              />
            )
            // The channels' Copy segment comes after the last of them, before the opacity %.
            return !single && i === 2 ? (
              <React.Fragment key={seg.key}>
                {field}
                <InputGroupAddon data-slot="color-picker-copy-segment">{copy}</InputGroupAddon>
              </React.Fragment>
            ) : (
              field
            )
          })}
        </InputGroup>
      </div>
      {message?.kind === 'text' && (
        <p id={errorId} className="text-sm text-text-destructive">
          {message.invalidText}
        </p>
      )}
    </div>
  )
}

/* ---------- copy ---------- */

type CopyState = 'idle' | 'copied' | 'failed'

/**
 * Copy, CodeBlock's and ShareDialog's way: the icon turns to a check for 1.5s (a warning for 4s
 * when the clipboard refuses), fading in with a 2px rise (none under reduced motion), and a
 * hidden polite region says "Copied" or the failure.
 */
function CopyButton({ text, labels }: { text: string; labels: ReturnType<typeof useLabels> }) {
  const [state, setState] = React.useState<CopyState>('idle')
  // The swap animates only after a first copy, not when the button first shows.
  const [swapped, setSwapped] = React.useState(false)
  // What the live region says. A second copy while it still says "Copied" clears it and says it
  // again a beat later, so a screen reader hears it again.
  const [said, setSaid] = React.useState('')
  const saidRef = React.useRef('')
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const sayTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // The clipboard answers after an await: nothing is set or timed once the button is gone.
  const alive = React.useRef(true)
  React.useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      clearTimeout(timer.current)
      clearTimeout(sayTimer.current)
    }
  }, [])
  const say = (words: string) => {
    clearTimeout(sayTimer.current)
    const set = (next: string) => {
      saidRef.current = next
      setSaid(next)
    }
    if (words && saidRef.current === words) {
      set('')
      sayTimer.current = setTimeout(() => set(words), 100)
    } else set(words)
  }
  const settle = (next: CopyState, words: string, ms: number) => {
    if (!alive.current) return
    clearTimeout(timer.current)
    setState(next)
    say(words)
    timer.current = setTimeout(() => {
      setState('idle')
      say('')
    }, ms)
  }
  const run = async () => {
    clearTimeout(timer.current)
    setSwapped(true)
    try {
      await navigator.clipboard.writeText(text)
      settle('copied', labels.copied, 1500)
    } catch {
      settle('failed', labels.colorPickerCopyFailed, 4000)
    }
  }
  return (
    <>
      <Button
        variant="tertiary"
        size="xs"
        iconOnly
        aria-label={labels.colorPickerCopy}
        data-slot="color-picker-copy"
        data-state={state}
        // 24px tall in Input's 16px icon slot: 4px out above and below keeps it on the field's middle.
        className="-my-1 text-text-muted"
        onClick={run}
      >
        <span key={state} className={swapped ? 'satin-color-picker-copy-icon grid place-items-center' : 'grid place-items-center'}>
          {state === 'copied' ? <Check /> : state === 'failed' ? <WarningCircle className="text-text-destructive" /> : <Copy />}
        </span>
      </Button>
      <span aria-live="polite" className="sr-only">
        {said}
      </span>
    </>
  )
}

/* ---------- ColorPicker ---------- */

export interface ColorPickerProps extends Omit<React.ComponentProps<'button'>, 'value' | 'defaultValue' | 'onChange' | 'children'> {
  /** Names the popover (its title) and the trigger: "Tag colour". */
  label: string
  /** The colour, as hex (or anything `parseColor` reads). */
  value?: string
  defaultValue?: string
  /** Every change, live: `#RRGGBB`, or `#RRGGBBAA` with `alpha` below 100%. */
  onChange?: (value: string) => void
  /** Once a change settles (pointer up, a key, a swatch, an entered value), and on close if it hadn't. */
  onCommit?: (value: string) => void
  /** Named colours. Default: 16 from Red to Slate. */
  swatches?: ColorSwatch[]
  /** Adds the opacity slider and `%` field; values gain two digits when below 100%. */
  alpha?: boolean
  /** The value row's format; ColorPicker keeps it across closing and opening. */
  format?: ColorPickerFormat
  /** Default `'hex'`. */
  defaultFormat?: ColorPickerFormat
  onFormatChange?: (format: ColorPickerFormat) => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  /**
   * The popover's distance from the viewport's edges when it flips or shifts, in px: one number or
   * per side. Default 8. Give `top` the height of a fixed header so the popover stays clear of it.
   */
  collisionPadding?: number | Partial<Record<'top' | 'right' | 'bottom' | 'left', number>>
  /** Portal target for the popover. Defaults to `document.body`. */
  container?: HTMLElement | null
  size?: 'xs' | 'md' | 'lg' | 'xl'
}

export function ColorPicker({
  label,
  value: valueProp,
  defaultValue,
  onChange,
  onCommit,
  swatches: swatchesProp,
  alpha = false,
  format: formatProp,
  defaultFormat = 'hex',
  onFormatChange,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  side,
  align,
  collisionPadding = 8,
  container,
  size = 'md',
  className,
  ...props
}: ColorPickerProps) {
  const labels = useLabels()
  const defaults = useDefaultSwatches(labels)
  const swatches = swatchesProp ?? defaults

  const [innerValue, setInnerValue] = React.useState(() => normalize(defaultValue ?? swatches[0]?.value, alpha) ?? '#000000')
  const value = (valueProp !== undefined ? normalize(valueProp, alpha) : null) ?? innerValue
  const [innerFormat, setInnerFormat] = React.useState(defaultFormat)
  const format = formatProp ?? innerFormat
  const [innerOpen, setInnerOpen] = React.useState(defaultOpen)
  const open = openProp ?? innerOpen

  const committed = React.useRef(value)
  const latest = React.useRef(value)
  latest.current = value
  const panelRef = React.useRef<HTMLDivElement>(null)
  const flushRef = React.useRef<(() => void) | null>(null)

  const setOpen = (next: boolean) => {
    if (next === open) return
    // A hex typed but not entered applies before the close is counted.
    if (!next) flushRef.current?.()
    if (openProp === undefined) setInnerOpen(next)
    onOpenChange?.(next)
  }

  // The bookkeeping follows `open` itself, so a controlled open set by the app counts too.
  const wasOpen = React.useRef(open)
  React.useLayoutEffect(() => {
    if (open === wasOpen.current) return
    wasOpen.current = open
    if (open) {
      committed.current = latest.current
      return
    }
    flushRef.current?.()
    const now = latest.current
    if (now !== committed.current) {
      committed.current = now
      onCommit?.(now)
    }
    // Only a change of `open` runs it; the rest is read as of that render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const rgba = parseColor(value) ?? { r: 0, g: 0, b: 0, a: 1 }
  const shown = swatchFor(swatches, value, alpha)?.name ?? value

  return (
    <Popover
      title={label}
      // A 16px corner on the picker's surface, not Popover's 12.
      className="rounded-2xl"
      open={open}
      onOpenChange={setOpen}
      side={side}
      align={align}
      collisionPadding={collisionPadding}
      container={container}
      // Focus opens on the picked swatch; a colour no swatch matches opens on the area's thumb,
      // the control that holds it (not a value field, which would raise a phone's keyboard).
      onOpenAutoFocus={(event) => {
        const panel = panelRef.current
        const target =
          panel?.querySelector<HTMLElement>('[data-slot="color-picker-swatch"][aria-checked="true"]') ??
          panel?.querySelector<HTMLElement>('[data-slot="color-picker-area-thumb"]')
        if (!target) return
        event.preventDefault()
        target.focus({ preventScroll: true })
      }}
      // Escape in a value field mid-edit puts the value back; it doesn't close the popover.
      onEscapeKeyDown={(event) => {
        if ((document.activeElement as HTMLElement | null)?.hasAttribute('data-dirty')) event.preventDefault()
      }}
      body={
        <FlushContext.Provider value={flushRef}>
          <ColorPickerPanel
            ref={panelRef}
            value={value}
            swatches={swatches}
            alpha={alpha}
            format={format}
            onFormatChange={(next) => {
              if (formatProp === undefined) setInnerFormat(next)
              onFormatChange?.(next)
            }}
            onChange={(next) => {
              latest.current = next
              if (valueProp === undefined) setInnerValue(next)
              onChange?.(next)
            }}
            onCommit={(next) => {
              committed.current = next
              onCommit?.(next)
            }}
          />
        </FlushContext.Provider>
      }
    >
      <Button
        variant="secondary"
        size={size}
        aria-label={labels.colorPickerTrigger(label, shown)}
        data-slot="color-picker"
        className={cn('max-w-full', className)}
        {...props}
      >
        <span aria-hidden data-slot="color-picker-trigger-swatch" className="size-4 shrink-0 rounded-full" style={paint(rgba)} />
        <span className="min-w-0 truncate tabular-nums">{shown}</span>
        <NavArrowDown aria-hidden />
      </Button>
    </Popover>
  )
}
