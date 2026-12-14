'use client'

import * as React from 'react'
import { Slider as SliderPrimitive } from 'radix-ui'
import { Check, NavArrowDown } from 'iconoir-react'
import { Button } from '@uisatin/ui/button'
import { Input } from '@uisatin/ui/input'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { Popover } from '@uisatin/ui/popover'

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
 * - A hex field. Six or eight digits apply as they are typed; `#abc`, `abc`, `rgb(…)` and
 *   `rgba(…)` apply on Enter, on blur or when the popover closes. Something it can't read marks the
 *   field invalid on Enter and keeps the last good colour; Escape or leaving the field puts the hex
 *   back.
 * - Recent colours, once there are any: recorded when the popover closes on a colour other than
 *   the one it opened with, newest first, 8 at most. Uncontrolled, or `recentColors` /
 *   `onRecentChange`.
 *
 * The picker holds hue, saturation and brightness itself, so dragging to grey or black and back
 * keeps the hue. Values are hex: `#RRGGBB`, or `#RRGGBBAA` with `alpha` when it is below 100%.
 * `onChange` follows every move; `onCommit` comes once a change settles (pointer up, a key, a
 * swatch, an entered hex) and on close if the last change hadn't. Swatch colours are the app's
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

/** The words Color picker says on its own. They join SatinLabels, so the app translates them there. */
export const colorPickerLabels = {
  /** The trigger's name: "Tag colour: Blue", "Tag colour: #1F6FEB". */
  colorPickerTrigger: (label: string, color: string): string => `${label}: ${color}`,
  /** The swatches' header and radio group: the named colours, under the hex field. */
  colorPickerSwatches: 'Popular',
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
  /** The hex field's name. */
  colorPickerHex: 'Hex colour',
  /** Under the hex field when Enter finds no colour in it. */
  colorPickerInvalid: 'Enter a hex like #1F6FEB or rgb(31, 111, 235)',
  /** The recent colours' row. */
  colorPickerRecent: 'Recent',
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
  'relative grid aspect-square w-full cursor-pointer place-items-center rounded-full outline-none',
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
const MAX_RECENT = 8
// Eight to a row, inline: the only place a Pro component lays out eight columns.
const gridStyle: React.CSSProperties = { gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` }

/**
 * ColorPicker's hold on the hex field's pending edit: closing the popover applies it first, so the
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
  /** Once a change settles: pointer up, a key, a swatch, an entered hex. */
  onCommit?: (value: string) => void
  /** Named colours. Default: 16 from Red to Slate. */
  swatches?: ColorSwatch[]
  /** Adds the opacity slider; values gain two digits when below 100%. */
  alpha?: boolean
  /** Shown under the field, newest first. The panel only shows them; ColorPicker records them. */
  recentColors?: string[]
}

/**
 * The picker itself: swatches, the saturation and brightness area, hue (and opacity), the hex
 * field and the recent colours. ColorPicker's popover body; use it on its own for an inline
 * picker. Other props, `ref` included, go to its root `div`.
 */
export function ColorPickerPanel({
  value,
  defaultValue,
  onChange,
  onCommit,
  swatches: swatchesProp,
  alpha = false,
  recentColors,
  className,
  ...props
}: ColorPickerPanelProps) {
  const labels = useLabels()
  const defaults = useDefaultSwatches(labels)
  const swatches = swatchesProp ?? defaults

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

  /** A colour from outside the HSV controls: a swatch, a recent colour, the hex field. */
  const pick = (input: string, settle = true) => {
    const parsed = parseColor(input)
    if (!parsed) return false
    const next = rgbToHsv(latest.current.alpha ? parsed : { ...parsed, a: 1 })
    if (next.s === 0 || next.v === 0) next.h = latest.current.hsva.h
    if (next.v === 0) next.s = latest.current.hsva.s
    change(next, settle)
    return true
  }

  const checkedIndex = swatches.findIndex((s) => normalize(s.value, alpha) === hex)
  const recents = [...new Set((recentColors ?? []).map((c) => normalize(c, alpha)).filter((c): c is string => !!c))].slice(0, MAX_RECENT)
  const recentId = React.useId()

  return (
    <div {...props} data-slot="color-picker-panel" className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-col gap-3">
        <ColorArea hsva={hsva} labels={labels} onChange={change} onCommit={commit} />
        <div className="flex flex-col gap-2">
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
      <div className="flex items-center gap-2">
        <span aria-hidden data-slot="color-picker-preview" className="size-7 shrink-0 rounded-lg" style={paint(rgba)} />
        <HexField hex={hex} label={labels.colorPickerHex} invalidText={labels.colorPickerInvalid} onLive={(v) => pick(v, false)} onEnter={(v) => pick(v)} />
      </div>
      {swatches.length > 0 && (
        <div className="flex flex-col gap-2">
          {/* The group is named by the same word; the header is for the eye. */}
          <span aria-hidden className="text-sm leading-[18px] text-text-muted">
            {labels.colorPickerSwatches}
          </span>
          <SwatchGrid swatches={swatches} checkedIndex={checkedIndex} alpha={alpha} label={labels.colorPickerSwatches} onPick={(s) => pick(s.value)} />
        </div>
      )}
      {recents.length > 0 && (
        <div className="flex flex-col gap-2">
          <span id={recentId} className="text-sm leading-[18px] text-text-muted">
            {labels.colorPickerRecent}
          </span>
          <div role="group" aria-labelledby={recentId} className="grid gap-2" style={gridStyle}>
            {recents.map((c) => {
              const swatch = swatchFor(swatches, c, alpha)
              return (
                <button
                  key={c}
                  type="button"
                  data-slot="color-picker-recent"
                  aria-label={swatch ? `${swatch.name}, ${c}` : c}
                  title={swatch?.name ?? c}
                  className={swatchClass}
                  style={paint(parseColor(c)!)}
                  onClick={() => pick(c)}
                />
              )
            })}
          </div>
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

  return (
    <div
      ref={areaRef}
      dir="ltr"
      data-slot="color-picker-area"
      className="relative h-40 w-full shrink-0 touch-none rounded-lg select-none"
      style={{
        cursor: 'crosshair',
        backgroundImage: `linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, ${cssColor(pure)})`,
        boxShadow: surfaceRing,
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        dragging.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
        thumbRef.current?.focus({ preventScroll: true })
        fromPointer(event)
      }}
      onPointerMove={(event) => {
        if (dragging.current) fromPointer(event)
      }}
      onPointerUp={(event) => {
        if (!dragging.current) return
        dragging.current = false
        event.currentTarget.releasePointerCapture(event.pointerId)
        onCommit()
      }}
      onPointerCancel={() => {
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
            const by = event.shiftKey ? 10 : 1
            const d: Record<string, [number, number]> = { ArrowRight: [by, 0], ArrowLeft: [-by, 0], ArrowUp: [0, by], ArrowDown: [0, -by] }
            const delta = d[event.key]
            if (!delta) return
            event.preventDefault()
            const cur = latest.current
            onChange({ ...cur, s: clamp(Math.round(cur.s) + delta[0], 0, 100), v: clamp(Math.round(cur.v) + delta[1], 0, 100) })
            onCommit()
          }}
        />
      </span>
    </div>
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

/* ---------- hex field ---------- */

function HexField({
  hex,
  label,
  invalidText,
  onLive,
  onEnter,
}: {
  hex: string
  label: string
  invalidText: string
  onLive: (value: string) => boolean
  onEnter: (value: string) => boolean
}) {
  // null while the field shows the colour; a string while someone types in it. The ref is read by
  // a flush that runs before this render's state lands (the popover closing, then the blur).
  const [draft, setDraftState] = React.useState<string | null>(null)
  const draftRef = React.useRef<string | null>(null)
  const setDraft = (next: string | null) => {
    draftRef.current = next
    setDraftState(next)
  }
  const [invalid, setInvalid] = React.useState(false)
  const revert = () => {
    setDraft(null)
    setInvalid(false)
  }
  const latestHex = React.useRef(hex)
  latestHex.current = hex
  const onEnterRef = React.useRef(onEnter)
  onEnterRef.current = onEnter
  /** A colour it can read applies; anything else puts the hex back. Once per edit. */
  const flush = () => {
    const pending = draftRef.current
    if (pending == null) return
    if (pending !== latestHex.current) onEnterRef.current(pending)
    revert()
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
  const full = (text: string) => /^#?([0-9a-f]{6}|[0-9a-f]{8})$/i.test(text.trim())
  const enter = (text: string) => {
    if (onEnter(text)) revert()
    else setInvalid(true)
  }
  return (
    <Input
      size="sm"
      aria-label={label}
      value={draft ?? hex}
      error={invalid ? invalidText : undefined}
      spellCheck={false}
      autoComplete="off"
      data-dirty={draft != null && draft !== hex ? '' : undefined}
      wrapperClassName="min-w-0 flex-1"
      onChange={(event) => {
        const text = event.target.value
        setDraft(text)
        setInvalid(false)
        // Six or eight digits are a whole colour: apply it as it is typed.
        if (full(text)) onLive(text)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          if (draft != null) enter(draft)
        } else if (event.key === 'Escape' && draft != null && draft !== hex) {
          revert()
        }
      }}
      onBlur={flush}
    />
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
  /** Once a change settles (pointer up, a key, a swatch, an entered hex), and on close if it hadn't. */
  onCommit?: (value: string) => void
  /** Named colours. Default: 16 from Red to Slate. */
  swatches?: ColorSwatch[]
  /** Adds the opacity slider; values gain two digits when below 100%. */
  alpha?: boolean
  /** Show the recent colours. Default true. */
  recent?: boolean
  /** The recent colours, newest first (controlled). */
  recentColors?: string[]
  defaultRecentColors?: string[]
  /** Called when the popover closes on a new colour, with it first and 8 at most. */
  onRecentChange?: (colors: string[]) => void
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
  recent = true,
  recentColors: recentProp,
  defaultRecentColors,
  onRecentChange,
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
  const [innerRecent, setInnerRecent] = React.useState<string[]>(defaultRecentColors ?? [])
  const recents = recentProp ?? innerRecent
  const [innerOpen, setInnerOpen] = React.useState(defaultOpen)
  const open = openProp ?? innerOpen

  const opened = React.useRef<string | null>(open ? value : null)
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
      opened.current = latest.current
      committed.current = latest.current
      return
    }
    flushRef.current?.()
    const now = latest.current
    if (now !== committed.current) {
      committed.current = now
      onCommit?.(now)
    }
    // Recorded once, on close, when the colour changed since the popover opened.
    if (opened.current != null && now !== opened.current) {
      const list = [now, ...recents.filter((c) => normalize(c, alpha) !== now)].slice(0, MAX_RECENT)
      if (recentProp === undefined) setInnerRecent(list)
      onRecentChange?.(list)
    }
    opened.current = null
    // Only a change of `open` runs it; the rest is read as of that render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const rgba = parseColor(value) ?? { r: 0, g: 0, b: 0, a: 1 }
  const shown = swatchFor(swatches, value, alpha)?.name ?? value

  return (
    <Popover
      title={label}
      open={open}
      onOpenChange={setOpen}
      side={side}
      align={align}
      collisionPadding={collisionPadding}
      container={container}
      // Focus opens on the picked swatch; a colour no swatch matches opens on the area's thumb,
      // the control that holds it (not the hex field, which would raise a phone's keyboard).
      onOpenAutoFocus={(event) => {
        const panel = panelRef.current
        const target =
          panel?.querySelector<HTMLElement>('[data-slot="color-picker-swatch"][aria-checked="true"]') ??
          panel?.querySelector<HTMLElement>('[data-slot="color-picker-area-thumb"]')
        if (!target) return
        event.preventDefault()
        target.focus({ preventScroll: true })
      }}
      // Escape in a hex field mid-edit puts the hex back; it doesn't close the popover.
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
            recentColors={recent ? recents : undefined}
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
