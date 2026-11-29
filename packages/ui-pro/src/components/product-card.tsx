'use client'

import * as React from 'react'
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui'
import { ActionButton } from '@uisatin/ui/action-button'
import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { CloseIcon, DialogBody, DialogClose, DialogContent, DialogRoot, DialogTitle, DialogTrigger } from '@uisatin/ui/dialog'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { NumberInput } from '@uisatin/ui/number-input'
import { Skeleton } from '@uisatin/ui/skeleton'
import { useReducedMotion } from './rolling-number'

/**
 * ProductCard: a product tile for a listing or a commerce page, with its variant picker. The
 * image, the title (a link with `href`), the price, colour swatches, size chips and Add to cart.
 *
 * - The shell is Stat card's (bg/card, a border-default edge, radius-2xl, 16px in). The image
 *   box keeps a 4:3 ratio, so nothing jumps while it loads or changes.
 * - Colour and Size are each a radio group (Radix, the primitive Free's Radio uses): one tab
 *   stop each, the arrow keys move and select. A swatch's fill is the product's own colour
 *   (`color.value`), the only raw colour the card draws; the selected one has a ring with a gap,
 *   so it shows around Black in Dark and Ecru in Light.
 * - A sold-out option, and a size this colour doesn't come in, stays in its group: focusable,
 *   `aria-disabled`, crossed through and named so ("XL, sold out"); choosing it is refused, so
 *   the arrow keys pass over it without moving the selection. A size with `lowStock` or fewer
 *   left reads "M, only 3 left" and shows "Only 3 left" by the price once chosen.
 * - Changing the colour keeps the size. When the pair doesn't exist or has none left (the
 *   unavailable combination), the size chip shows crossed through and Add to cart says why
 *   ("Not available in this colour", "Sold out", "Choose a size") in a line over it.
 * - Add to cart is Free's ActionButton (spinner, then a check). While it can't add, it stays
 *   focusable with `aria-disabled` and is described by that line. If `onAdd` rejects, the button
 *   goes back to idle and "Couldn't add to cart" shows in a polite status.
 * - The price is the variant's: the sale price with the compare-at one struck through and a Sale
 *   badge when it is lower. A change after a selection is announced once in a polite live region
 *   ("€59, was €79"); it is not animated. Amounts are `Intl.NumberFormat` in the product's
 *   currency and `dateLocale`.
 * - The image crossfades to the colour's (opacity, --duration-base, --ease-out); not under
 *   reduced motion. Its alt is "<title>, <colour>".
 * - `quickView` adds a Quick view button that opens the built-in ProductQuickView (Free's
 *   Dialog): a larger image and the same pickers, bound to this card's selection and quantity.
 *   Focus comes back to the button on close. `onQuickView` is called either way, so an app can
 *   open its own instead.
 * - `size="compact"` (160–200px): image, title in two lines at most, price, swatches. Sizes and
 *   Add move into Quick view: a "Choose options" button opens it when there are sizes. With
 *   neither `quickView` nor `onQuickView`, the title link (`href`) is the way on.
 * - `loading` shows Skeletons in the loaded boxes and sets `aria-busy`; `disabled` fades the
 *   content and disables every control.
 *
 * Parts: `ColorSwatches`, `SizePicker`, `ProductPrice` and `ProductQuickView`, each usable on
 * its own (props in, callbacks out). Other props, `ref` included, go to the card's root `div`.
 */

/** The words the Product card says on its own. They join SatinLabels, so the app translates them there. */
export const productCardLabels = {
  /** The colour group's name. */
  productColour: 'Colour',
  /** The size group's name. */
  productSize: 'Size',
  productAddToCart: 'Add to cart',
  productQuickView: 'Quick view',
  /** The compact card's button that opens Quick view to pick a size. */
  productChoose: 'Choose options',
  productSale: 'Sale',
  productSoldOut: 'Sold out',
  /** Shown by the price for a variant with `lowStock` or fewer left. */
  productLowStock: (count: number) => `Only ${count} left`,
  /** Read before the struck-through compare-at price: "was €79". */
  productWas: (price: string) => `was ${price}`,
  /** The price change read in the live region: "€59, was €79". */
  productPriceSummary: (price: string, was?: string) => (was ? `${price}, was ${was}` : price),
  /** An option's name when none are left: "XL, sold out". */
  productOptionSoldOut: (option: string) => `${option}, sold out`,
  /** A size with few left: "M, only 3 left". */
  productOptionLowStock: (option: string, count: number) => `${option}, only ${count} left`,
  /** A size this colour doesn't come in: "XL, not available in this colour". */
  productOptionUnavailable: (option: string) => `${option}, not available in this colour`,
  /** Why Add to cart can't run, over it. */
  productUnavailable: 'Not available in this colour',
  productChooseSize: 'Choose a size',
  productChooseColour: 'Choose a colour',
  /** Shown in a polite status when `onAdd` rejects. */
  productAddError: "Couldn't add to cart",
  /** The image's alt: "Straight-leg jeans, Indigo". */
  productImageAlt: (title: string, colour?: string) => (colour ? `${title}, ${colour}` : title),
  productQuantity: 'Quantity',
  /** Read after the title while the card loads. */
  productLoading: 'Loading',
}

type ProductCardLabels = typeof productCardLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends ProductCardLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...productCardLabels, ...labels }), [labels])
}

type Labels = ReturnType<typeof useLabels>

/* ---------- data ---------- */

export type ProductColor = {
  id: string
  label: string
  /** The swatch's fill, any CSS colour. Product data: the one raw colour the card draws. */
  value: string
  /** Never available; shown crossed through, read "Forest, sold out". */
  disabled?: boolean
}

export type ProductSize = {
  id: string
  label: string
  /** Stock for the size, used when no variant says it. */
  stock?: number
  /** Never available; shown crossed through, read "XL, sold out". */
  disabled?: boolean
}

export type ProductVariant = {
  id: string
  colorId?: string
  sizeId?: string
  price: number
  /** The price before the sale. Higher than `price`: struck through, with a Sale badge. */
  compareAtPrice?: number
  stock: number
  image?: string
}

export type Product = {
  id: string
  title: string
  href?: string
  image: string
  images?: string[]
  /** ISO 4217 code: 'EUR', 'USD'. */
  currency: string
  colors?: ProductColor[]
  sizes?: ProductSize[]
  variants: ProductVariant[]
}

export type ProductSelection = { colorId?: string; sizeId?: string; variantId?: string }

/** What an option shows and says: there, few left (with the count), none left, or not in this colour. */
type OptionState = { kind: 'available' | 'low' | 'soldout' | 'unavailable'; stock?: number }

const hasColors = (product: Product) => !!product.colors?.length
const hasSizes = (product: Product) => !!product.sizes?.length

/** The variant for a full selection: every dimension the product has must match. */
function exactVariant(product: Product, colorId?: string, sizeId?: string) {
  if ((hasColors(product) && !colorId) || (hasSizes(product) && !sizeId)) return null
  return (
    product.variants.find(
      (v) => (!hasColors(product) || v.colorId === colorId) && (!hasSizes(product) || v.sizeId === sizeId),
    ) ?? null
  )
}

/** The variant whose price and image show: the exact one, else the colour's first, else the first. */
function previewVariant(product: Product, colorId?: string, sizeId?: string) {
  return (
    exactVariant(product, colorId, sizeId) ??
    (colorId ? product.variants.find((v) => v.colorId === colorId) : undefined) ??
    product.variants[0] ??
    null
  )
}

const colorSoldOut = (product: Product, color: ProductColor) => {
  if (color.disabled) return true
  const own = product.variants.filter((v) => v.colorId === color.id)
  return own.length > 0 ? own.every((v) => v.stock <= 0) : product.variants.some((v) => v.colorId != null)
}

function sizeState(product: Product, size: ProductSize, colorId: string | undefined, lowStock: number): OptionState {
  if (size.disabled) return { kind: 'soldout' }
  let stock: number | undefined
  if (hasColors(product) && colorId) {
    const v = exactVariant(product, colorId, size.id)
    if (!v) return { kind: 'unavailable' }
    stock = v.stock
  } else {
    const own = product.variants.filter((v) => v.sizeId === size.id)
    // No variant in this size, when variants do carry sizes: there is none to sell. Without
    // colours that is "sold out", not "not available in this colour".
    if (!own.length && product.variants.some((v) => v.sizeId != null)) return { kind: 'soldout' }
    stock = own.length ? Math.max(...own.map((v) => v.stock)) : size.stock
  }
  if (stock == null) return { kind: 'available' }
  if (stock <= 0) return { kind: 'soldout' }
  return stock <= lowStock ? { kind: 'low', stock } : { kind: 'available', stock }
}

/** Fills a selection's gaps from its `variantId`, and the default colour when there is none. */
function normalize(product: Product, selection: ProductSelection | undefined, pickColour: boolean): ProductSelection {
  let { colorId, sizeId } = selection ?? {}
  const byId = selection?.variantId ? product.variants.find((v) => v.id === selection.variantId) : undefined
  colorId ??= byId?.colorId
  sizeId ??= byId?.sizeId
  if (pickColour && colorId === undefined && hasColors(product)) {
    const colors = product.colors!
    colorId = (colors.find((c) => !colorSoldOut(product, c)) ?? colors[0]).id
  }
  return { colorId, sizeId, variantId: exactVariant(product, colorId, sizeId)?.id }
}

/**
 * The reading direction around an element, for Radix's arrow keys (ArrowRight moves back in
 * right to left). Read after mount from the nearest `dir`; 'ltr' on the server.
 */
function useDir(ref: React.RefObject<HTMLElement | null>) {
  const [dir, setDir] = React.useState<'ltr' | 'rtl'>('ltr')
  React.useLayoutEffect(() => {
    setDir(ref.current?.closest('[dir]')?.getAttribute('dir') === 'rtl' ? 'rtl' : 'ltr')
  }, [ref])
  return dir
}

/** One ref callback for the part's own ref and the one passed in. */
function useMerged<T>(own: React.RefObject<T | null>, given: React.Ref<T> | undefined) {
  return React.useCallback(
    (node: T | null) => {
      own.current = node
      if (typeof given === 'function') given(node)
      else if (given) given.current = node
    },
    [own, given],
  )
}

function useControllable<T>(value: T | undefined, initial: () => T) {
  const [own, setOwn] = React.useState(initial)
  const controlled = value !== undefined
  return [controlled ? value : own, (next: T) => !controlled && setOwn(next)] as const
}

/* ---------- money ---------- */

/** Whole amounts without decimals when every amount shown with it is whole ("€59", not "€59.00"). */
function money(labels: Labels, currency: string, ...amounts: (number | undefined)[]) {
  const whole = amounts.every((a) => a == null || Number.isInteger(a))
  let format: Intl.NumberFormat
  try {
    format = new Intl.NumberFormat(labels.dateLocale, { style: 'currency', currency, ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}) })
  } catch {
    // An unknown currency code: the number in the locale, the code after it.
    const plain = new Intl.NumberFormat(labels.dateLocale)
    return (n: number) => `${plain.format(n)} ${currency}`
  }
  return (n: number) => format.format(n)
}

const onSale = (price: number, compareAtPrice?: number): compareAtPrice is number => compareAtPrice != null && compareAtPrice > price

/** The price in words for the live region: "€59, was €79". */
function priceSummary(labels: Labels, currency: string, variant: ProductVariant | null) {
  if (!variant) return ''
  const fmt = money(labels, currency, variant.price, variant.compareAtPrice)
  return labels.productPriceSummary(fmt(variant.price), onSale(variant.price, variant.compareAtPrice) ? fmt(variant.compareAtPrice) : undefined)
}

/**
 * A polite live region that says `text` when it changes after the first render, once: the same
 * text again says nothing. Always mounted, so screen readers watch it from the start.
 */
function LivePrice({ text, quiet = false }: { text: string; quiet?: boolean }) {
  const first = React.useRef(text)
  const [said, setSaid] = React.useState('')
  React.useEffect(() => {
    if (text === first.current && !quiet) return
    first.current = text
    // Quiet: another region says it. Note the text, so it isn't said again after.
    setSaid(quiet ? '' : text)
  }, [text, quiet])
  return (
    <span data-slot="product-card-live" aria-live="polite" aria-atomic className="sr-only">
      {said}
    </span>
  )
}

/* ---------- ProductPrice ---------- */

export interface ProductPriceProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  price: number
  /** The price before the sale; shown struck through, with a Sale badge, when higher than `price`. */
  compareAtPrice?: number
  /** ISO 4217 code: 'EUR', 'USD'. */
  currency: string
  /** Show the Sale badge on a sale. Default true. */
  saleBadge?: boolean
}

/**
 * The price: the current amount (16px semibold, tabular) and, on a sale, the compare-at amount struck
 * through (read "was €79") and a red Sale badge. It wraps under a narrow card rather than clip.
 * Not a live region: the card announces a change. Other props, `ref` included, go to its `div`.
 */
export function ProductPrice({ price, compareAtPrice, currency, saleBadge = true, className, ...props }: ProductPriceProps) {
  const labels = useLabels()
  const fmt = money(labels, currency, price, compareAtPrice)
  const sale = onSale(price, compareAtPrice)
  return (
    <div
      data-slot="product-price"
      data-sale={sale || undefined}
      className={cn('flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1', className)}
      {...props}
    >
      <span className="text-lg leading-(--text-lg--line-height) font-semibold whitespace-nowrap text-text-default tabular-nums">{fmt(price)}</span>
      {sale && (
        <>
          <span className="sr-only">{labels.productWas(fmt(compareAtPrice))}</span>
          <s aria-hidden className="text-sm leading-(--text-sm--line-height) whitespace-nowrap text-text-muted tabular-nums">
            {fmt(compareAtPrice)}
          </s>
          {saleBadge && (
            <Badge tone="red" size="sm">
              {labels.productSale}
            </Badge>
          )}
        </>
      )}
    </div>
  )
}

/* ---------- ColorSwatches ---------- */

export interface ColorSwatchesProps
  extends Omit<React.ComponentProps<'div'>, 'children' | 'defaultValue' | 'dir' | 'onChange'> {
  colors: ProductColor[]
  /** The chosen colour's id. */
  value?: string
  defaultValue?: string
  /** Called with an available colour only: a sold-out one is refused. */
  onValueChange?: (colorId: string) => void
  /** Ids of colours with none left, besides those marked `disabled`. */
  soldOut?: string[]
  /** 24px swatches (default) or 20px for a compact card. */
  size?: 'default' | 'compact'
  /** Show the chosen colour's name after the swatches. Default true. */
  showValue?: boolean
  disabled?: boolean
  /** The group's name. Default `productColour` ("Colour"). */
  label?: string
}

/**
 * The colour picker: a radio group of round swatches named "Colour", one tab stop, arrow keys
 * move and select (they wrap and follow the reading direction). A swatch's fill is its colour's
 * `value`, set as a CSS variable; its edge is border/strong, and the chosen one has a text/default
 * ring 2px out with a surface-coloured gap. A sold-out colour stays focusable, crossed with a
 * diagonal, `aria-disabled` and read "Forest, sold out"; choosing it is refused. Other props,
 * `ref` included, go to its root `div`.
 */
export function ColorSwatches({
  colors,
  value: given,
  defaultValue,
  onValueChange,
  soldOut,
  size = 'default',
  showValue = true,
  disabled = false,
  label,
  className,
  ref,
  ...props
}: ColorSwatchesProps) {
  const labels = useLabels()
  const [value, setValue] = useControllable<string>(given, () => defaultValue ?? '')
  const refused = (c: ProductColor) => !!c.disabled || !!soldOut?.includes(c.id)
  const chosen = colors.find((c) => c.id === value)
  const root = React.useRef<HTMLDivElement>(null)
  const dir = useDir(root)
  return (
    <div ref={useMerged(root, ref)} data-slot="product-swatches" data-size={size} className={cn('flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2', className)} {...props}>
      <RadioGroupPrimitive.Root
        aria-label={label ?? labels.productColour}
        value={value}
        disabled={disabled}
        dir={dir}
        loop
        onValueChange={(id) => {
          const c = colors.find((x) => x.id === id)
          if (!c || refused(c)) return
          setValue(id)
          onValueChange?.(id)
        }}
        className="flex flex-wrap items-center gap-2.5 p-1"
      >
        {colors.map((c) => {
          const out = refused(c)
          return (
            <RadioGroupPrimitive.Item
              key={c.id}
              value={c.id}
              data-slot="product-swatch"
              data-unavailable={out || undefined}
              aria-disabled={out || undefined}
              aria-label={out ? labels.productOptionSoldOut(c.label) : c.label}
              title={c.label}
              style={{ '--satin-product-swatch': c.value } as React.CSSProperties}
            />
          )
        })}
      </RadioGroupPrimitive.Root>
      {showValue && chosen && (
        // Read already through the checked swatch.
        <span aria-hidden data-slot="product-swatches-value" className="min-w-0 truncate text-sm leading-(--text-sm--line-height) text-text-muted">
          {chosen.label}
        </span>
      )}
    </div>
  )
}

/* ---------- SizePicker ---------- */

export interface SizePickerProps extends Omit<React.ComponentProps<'div'>, 'children' | 'defaultValue' | 'dir' | 'onChange'> {
  sizes: ProductSize[]
  /** The chosen size's id. */
  value?: string
  defaultValue?: string
  /** Called with an available size only: a sold-out or unavailable one is refused. */
  onValueChange?: (sizeId: string) => void
  /** Ids of sizes with none left, besides those marked `disabled` or with `stock: 0`. */
  soldOut?: string[]
  /** Ids of sizes the chosen colour doesn't come in. */
  unavailable?: string[]
  /** Stock per size id, for "only 3 left"; falls back to each size's `stock`. */
  stock?: Record<string, number | undefined>
  /** At or under this many left a size reads "M, only 3 left". Default 3. */
  lowStock?: number
  disabled?: boolean
  /** The group's name. Default `productSize` ("Size"). */
  label?: string
}

/**
 * The size picker: a radio group of chips named "Size", one tab stop, arrow keys move and
 * select. A chip has a border/strong edge; the chosen one a text/default edge on bg/selected. A
 * sold-out size, or one the colour doesn't come in, stays focusable, crossed through,
 * `aria-disabled` and read "XL, sold out" / "XL, not available in this colour"; choosing it is
 * refused, so the arrows pass over it. A size with `lowStock` or fewer left reads "M, only 3
 * left". Other props, `ref` included, go to its root `div`.
 */
export function SizePicker({
  sizes,
  value: given,
  defaultValue,
  onValueChange,
  soldOut,
  unavailable,
  stock,
  lowStock = 3,
  disabled = false,
  label,
  className,
  ref,
  ...props
}: SizePickerProps) {
  const labels = useLabels()
  const [value, setValue] = useControllable<string>(given, () => defaultValue ?? '')
  const root = React.useRef<HTMLDivElement>(null)
  const dir = useDir(root)
  const stateOf = (s: ProductSize): OptionState => {
    if (unavailable?.includes(s.id)) return { kind: 'unavailable' }
    if (s.disabled || soldOut?.includes(s.id)) return { kind: 'soldout' }
    const n = stock?.[s.id] ?? s.stock
    if (n == null) return { kind: 'available' }
    if (n <= 0) return { kind: 'soldout' }
    return n <= lowStock ? { kind: 'low', stock: n } : { kind: 'available', stock: n }
  }
  return (
    <RadioGroupPrimitive.Root
      ref={useMerged(root, ref)}
      data-slot="product-sizes"
      aria-label={label ?? labels.productSize}
      value={value}
      disabled={disabled}
      dir={dir}
      loop
      onValueChange={(id) => {
        const s = sizes.find((x) => x.id === id)
        if (!s) return
        const kind = stateOf(s).kind
        if (kind === 'soldout' || kind === 'unavailable') return
        setValue(id)
        onValueChange?.(id)
      }}
      className={cn('flex min-w-0 flex-wrap gap-1.5', className)}
      {...props}
    >
      {sizes.map((s) => {
        const state = stateOf(s)
        const out = state.kind === 'soldout' || state.kind === 'unavailable'
        const name =
          state.kind === 'soldout'
            ? labels.productOptionSoldOut(s.label)
            : state.kind === 'unavailable'
              ? labels.productOptionUnavailable(s.label)
              : state.kind === 'low'
                ? labels.productOptionLowStock(s.label, state.stock!)
                : undefined
        return (
          <RadioGroupPrimitive.Item
            key={s.id}
            value={s.id}
            data-slot="product-size"
            data-unavailable={out || undefined}
            data-low={state.kind === 'low' || undefined}
            aria-disabled={out || undefined}
            aria-label={name}
          >
            {s.label}
          </RadioGroupPrimitive.Item>
        )
      })}
    </RadioGroupPrimitive.Root>
  )
}

/* ---------- shared state ---------- */

type SelectionProps = {
  product: Product
  selected?: ProductSelection
  defaultSelected?: ProductSelection
  onSelect?: (selection: ProductSelection, variant: ProductVariant | null) => void
  lowStock?: number
}

/** The selection, what follows from it, and the pickers' props. Shared by the card and Quick view. */
function useProductState({ product, selected, defaultSelected, onSelect, lowStock = 3 }: SelectionProps) {
  const [raw, setRaw] = useControllable<ProductSelection>(selected, () => normalize(product, defaultSelected, true))
  // Another product: the old choice means nothing here. Start again from defaultSelected when it
  // names this product's options, else from the first colour with stock.
  const [seenId, setSeenId] = React.useState(product.id)
  if (seenId !== product.id) {
    setSeenId(product.id)
    const fits =
      (!defaultSelected?.colorId || !!product.colors?.some((c) => c.id === defaultSelected.colorId)) &&
      (!defaultSelected?.sizeId || !!product.sizes?.some((s) => s.id === defaultSelected.sizeId))
    setRaw(normalize(product, fits ? defaultSelected : undefined, true))
  }
  const selection = React.useMemo(() => normalize(product, raw, selected === undefined), [product, raw, selected])
  const { colorId, sizeId } = selection
  const variant = exactVariant(product, colorId, sizeId)
  const preview = previewVariant(product, colorId, sizeId)
  const color = product.colors?.find((c) => c.id === colorId)
  const size = product.sizes?.find((s) => s.id === sizeId)

  const commit = (next: Omit<ProductSelection, 'variantId'>) => {
    const v = exactVariant(product, next.colorId, next.sizeId)
    const full = { ...next, variantId: v?.id }
    setRaw(full)
    onSelect?.(full, v)
  }

  const soldOutColors = (product.colors ?? []).filter((c) => colorSoldOut(product, c)).map((c) => c.id)
  const sizeStates = new Map((product.sizes ?? []).map((s) => [s.id, sizeState(product, s, colorId, lowStock)]))
  const ids = (kind: OptionState['kind']) => [...sizeStates].filter(([, s]) => s.kind === kind).map(([id]) => id)
  const stock = Object.fromEntries([...sizeStates].map(([id, s]) => [id, s.stock]))

  // Why Add can't run, if it can't.
  const sizeKind = sizeId ? sizeStates.get(sizeId)?.kind : undefined
  const colourOut = color ? soldOutColors.includes(color.id) : false
  const blocked: Blocked | null =
    hasColors(product) && !colorId
      ? 'productChooseColour'
      : colourOut
        ? 'productSoldOut'
        : hasSizes(product) && !sizeId
          ? 'productChooseSize'
          : sizeKind === 'unavailable' || (!variant && hasSizes(product) && hasColors(product))
            ? 'productUnavailable'
            : !variant || variant.stock <= 0 || sizeKind === 'soldout'
              ? 'productSoldOut'
              : null

  const low = variant && variant.stock > 0 && variant.stock <= lowStock ? variant.stock : null
  const images = [variant?.image, preview?.image, product.variants.find((v) => v.colorId === colorId && v.image)?.image, product.image]
  const image = images.find((src): src is string => !!src)!

  return {
    selection,
    commit,
    variant,
    preview,
    color,
    size,
    blocked,
    low,
    image,
    colourOut,
    colorProps: {
      value: colorId ?? '',
      soldOut: soldOutColors,
      onValueChange: (id: string) => commit({ colorId: id, sizeId }),
    },
    sizeProps: {
      value: sizeId ?? '',
      soldOut: ids('soldout'),
      unavailable: ids('unavailable'),
      stock,
      lowStock,
      onValueChange: (id: string) => commit({ colorId, sizeId: id }),
    },
  }
}

type ProductState = ReturnType<typeof useProductState>
type Blocked = 'productChooseColour' | 'productSoldOut' | 'productChooseSize' | 'productUnavailable'

/* ---------- image ---------- */

/**
 * The image box, 4:3. On a colour change the image shown so far stays until the new one has
 * loaded, then the new one fades in over it (opacity, --duration-base, --ease-out) and the old
 * one goes. A cached image fades in at once; one that fails, and reduced motion, swap at once.
 */
function ProductImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const reduced = useReducedMotion()
  const img = React.useRef<HTMLImageElement>(null)
  // phase: 'wait' until the new image loads, 'fade' while it fades in, 'done' after.
  const [layers, setLayers] = React.useState<{ src: string; prev: string | null; key: number; phase: 'wait' | 'fade' | 'done' }>({
    src,
    prev: null,
    key: 0,
    phase: 'done',
  })
  if (layers.src !== src) {
    // What is on screen stays under the new image: the last image, or, if it never loaded, the one under it.
    const shown = layers.phase === 'wait' ? layers.prev : layers.src
    const prev = reduced ? null : shown
    setLayers({ src, prev, key: layers.key + 1, phase: prev ? 'wait' : 'done' })
  }
  const swap = () => setLayers((l) => (l.prev ? { ...l, prev: null, phase: 'done' } : l))
  // Already there when it mounts (cached): no load event will come, so fade now; if it already failed, swap.
  React.useLayoutEffect(() => {
    const el = img.current
    if (layers.phase !== 'wait' || !el?.complete) return
    if (el.naturalWidth > 0) setLayers((l) => (l.phase === 'wait' ? { ...l, phase: 'fade' } : l))
    else swap()
  }, [layers.key]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div
      data-slot="product-card-image"
      className={cn('relative grid aspect-[4/3] w-full overflow-hidden rounded-xl bg-bg-muted *:col-start-1 *:row-start-1', className)}
    >
      {layers.prev && <img aria-hidden alt="" src={layers.prev} className="size-full object-cover" />}
      <img
        ref={img}
        key={layers.key}
        src={layers.src}
        alt={alt}
        data-pending={layers.phase === 'wait' ? '' : undefined}
        data-enter={layers.phase === 'fade' ? '' : undefined}
        onLoad={() => setLayers((l) => (l.phase === 'wait' ? { ...l, phase: 'fade' } : l))}
        onError={swap}
        onAnimationEnd={() => setLayers((l) => (l.phase === 'fade' ? { ...l, prev: null, phase: 'done' } : l))}
        className="size-full object-cover"
      />
    </div>
  )
}

/* ---------- add ---------- */

function AddToCart({
  state,
  onAdd,
  quantity,
  disabled,
  trailing,
  className,
}: {
  state: ProductState
  onAdd?: (variant: ProductVariant, quantity: number) => void | Promise<void>
  quantity: number
  disabled: boolean
  /** Beside the button, in its row (the card's Quick view button). */
  trailing?: React.ReactNode
  className?: string
}) {
  const labels = useLabels()
  const reasonId = React.useId()
  const [failed, setFailed] = React.useState(false)
  const { blocked, variant } = state
  // A new choice clears the last error.
  const key = `${state.selection.colorId}/${state.selection.sizeId}`
  const [seen, setSeen] = React.useState(key)
  if (seen !== key) {
    setSeen(key)
    setFailed(false)
  }
  return (
    <div data-slot="product-card-add" className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      {/* One line over the button, always there, so the card never changes height and its foot
          keeps the same 16px as its head: the reason Add is off, or the failed add. */}
      <div className="relative h-[1lh] text-sm leading-(--text-sm--line-height)">
        {blocked && !disabled && (
          <p id={reasonId} data-slot="product-card-reason" className="truncate text-text-muted">
            {labels[blocked]}
          </p>
        )}
        <p role="status" data-slot="product-card-status" className={cn('truncate text-text-destructive', failed ? 'absolute inset-0 bg-bg-card' : 'sr-only')}>
          {failed ? labels.productAddError : ''}
        </p>
      </div>
      <div className="flex min-w-0 flex-wrap items-start gap-2">
        <ActionButton
          className="min-w-32 flex-1"
          disabled={disabled}
          aria-disabled={blocked != null || undefined}
          aria-describedby={blocked && !disabled ? reasonId : undefined}
          trailingIcon={null}
          onAction={() => {
            setFailed(false)
            if (variant) return onAdd?.(variant, quantity)
          }}
          onError={() => setFailed(true)}
        >
          {labels.productAddToCart}
        </ActionButton>
        {trailing}
      </div>
    </div>
  )
}

/* ---------- ProductQuickView ---------- */

export interface ProductQuickViewProps extends SelectionProps {
  /** The element that opens it (rendered `asChild`, so pass a Button); focus returns to it on close. */
  trigger?: React.ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  onAdd?: (variant: ProductVariant, quantity: number) => void | Promise<void>
  showQuantity?: boolean
  quantity?: number
  defaultQuantity?: number
  onQuantityChange?: (quantity: number) => void
  disabled?: boolean
  /** Portal target for the Dialog. Default `document.body`; inside it the dialog centres on that element. */
  container?: HTMLElement | null
  className?: string
}

/**
 * Quick view: Free's Dialog parts, a larger image and, beside it when the dialog is 448px or
 * wider (under it when narrower), the title over the price, the same ColorSwatches and
 * SizePicker as the card, and Add to cart at the foot of the column, level with the image's
 * bottom edge. Bind `selected` / `onSelect` (and `quantity`) to the card's
 * state and both show the same choice; ProductCard does that for `quickView`. It traps focus and
 * gives it back to the trigger on close. The price has its own live region inside the dialog.
 * `className` goes to the dialog panel.
 */
export function ProductQuickView(props: ProductQuickViewProps) {
  return <QuickViewDialog {...props} />
}

/** ProductQuickView, plus where focus goes on close: the card's opener is not a Dialog trigger. */
function QuickViewDialog({
  trigger,
  open,
  defaultOpen,
  onOpenChange,
  container,
  className,
  onCloseAutoFocus,
  ...rest
}: ProductQuickViewProps & { onCloseAutoFocus?: (event: Event) => void }) {
  const labels = useSatinLabels()
  return (
    <DialogRoot open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseAutoFocus}
        container={container}
        closeButton={false}
        className={cn('w-[560px]', className)}
      >
        <DialogBody className="p-6">
          <QuickViewBody {...rest} />
        </DialogBody>
        {/* Dialog's own close sits 7px in; with 24px in here the X glyph lines up with the
            content's end edge instead: 24px less the button's 10px around the 16px icon, and
            centred on the title's first line (24px + 21px / 2 - 36px / 2). */}
        <DialogClose asChild>
          <Button variant="tertiary" size="xl" iconOnly aria-label={labels.close} className="absolute end-3.5 top-[16.5px] rounded-lg">
            <CloseIcon />
          </Button>
        </DialogClose>
      </DialogContent>
    </DialogRoot>
  )
}

function QuickViewBody({
  product,
  selected,
  defaultSelected,
  onSelect,
  lowStock,
  onAdd,
  showQuantity,
  quantity: givenQuantity,
  defaultQuantity = 1,
  onQuantityChange,
  disabled = false,
}: Omit<ProductQuickViewProps, 'trigger' | 'open' | 'defaultOpen' | 'onOpenChange' | 'container' | 'className'>) {
  const labels = useLabels()
  const state = useProductState({ product, selected, defaultSelected, onSelect, lowStock })
  const [quantity, setQuantity] = useControllable<number>(givenQuantity, () => defaultQuantity)
  return (
    <div data-slot="product-quick-view" className="@container">
      <div className="grid gap-6 @md:grid-cols-2">
        <ProductImage src={state.image} alt={labels.productImageAlt(product.title, state.color?.label)} className="@md:min-h-full" />
        {/* The title over the price, and Add to cart at the column's foot, level with the image's. */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <DialogTitle className="pe-9 text-base leading-(--text-base--line-height)">{product.title}</DialogTitle>
            {state.preview && <PriceRow state={state} product={product} />}
          </div>
          {product.colors?.length ? <ColorSwatches colors={product.colors} disabled={disabled} {...state.colorProps} /> : null}
          {product.sizes?.length ? <SizePicker sizes={product.sizes} disabled={disabled} {...state.sizeProps} /> : null}
          {showQuantity && (
            <NumberInput
              size="sm"
              min={1}
              value={quantity}
              disabled={disabled}
              aria-label={labels.productQuantity}
              onValueChange={(n) => {
                setQuantity(n)
                onQuantityChange?.(n)
              }}
              wrapperClassName="w-28"
            />
          )}
          {/* The reason line goes over the button here, so the button sits on the column's foot. */}
          <AddToCart state={state} onAdd={onAdd} quantity={quantity} disabled={disabled} className="mt-auto" />
        </div>
      </div>
      <LivePrice text={priceSummary(labels, product.currency, state.variant ?? state.preview)} />
    </div>
  )
}

function PriceRow({ state, product, compact }: { state: ProductState; product: Product; compact?: boolean }) {
  const labels = useLabels()
  const p = state.preview!
  return (
    <div className="flex h-6 min-w-0 items-center gap-2 overflow-hidden">
      <ProductPrice price={p.price} compareAtPrice={p.compareAtPrice} currency={product.currency} />
      {state.low != null && (
        <Badge tone="amber" size="sm">
          {labels.productLowStock(state.low)}
        </Badge>
      )}
      {/* The full card says it over Add to cart; the compact one has no Add. */}
      {compact && state.colourOut && (
        <Badge tone="neutral" size="sm">
          {labels.productSoldOut}
        </Badge>
      )}
    </div>
  )
}

/* ---------- ProductCard ---------- */

export interface ProductCardProps extends Omit<React.ComponentProps<'div'>, 'children' | 'onSelect'> {
  product: Product
  /** The chosen colour and size, controlled. */
  selected?: ProductSelection
  /** The first choice, uncontrolled. Default: the first colour with stock, no size. */
  defaultSelected?: ProductSelection
  /** Called with every accepted choice and its variant, `null` while incomplete or unavailable. */
  onSelect?: (selection: ProductSelection, variant: ProductVariant | null) => void
  /** Add to cart. A rejected promise shows "Couldn't add to cart". */
  onAdd?: (variant: ProductVariant, quantity: number) => void | Promise<void>
  /** Called when Quick view (or Choose options) is pressed; with `quickView` the built-in one opens too. */
  onQuickView?: () => void
  /** Render the built-in ProductQuickView, bound to this card's state. */
  quickView?: boolean
  /** Portal target for the Quick view Dialog. */
  container?: HTMLElement | null
  /** `compact` (160–200px): no sizes or Add; Choose options opens Quick view. */
  size?: 'default' | 'compact'
  /** Render a quantity field before Add to cart. */
  showQuantity?: boolean
  quantity?: number
  /** Default 1. */
  defaultQuantity?: number
  onQuantityChange?: (quantity: number) => void
  /** At or under this many left a size reads "only 3 left" and the card shows "Only 3 left". Default 3. */
  lowStock?: number
  loading?: boolean
  disabled?: boolean
}

export function ProductCard({
  product,
  selected,
  defaultSelected,
  onSelect,
  onAdd,
  onQuickView,
  quickView = false,
  container,
  size = 'default',
  showQuantity = false,
  quantity: givenQuantity,
  defaultQuantity = 1,
  onQuantityChange,
  lowStock = 3,
  loading = false,
  disabled = false,
  className,
  ...props
}: ProductCardProps) {
  const labels = useLabels()
  const titleId = React.useId()
  const loadingId = React.useId()
  const state = useProductState({ product, selected, defaultSelected, onSelect, lowStock })
  const [quantity, setQuantityRaw] = useControllable<number>(givenQuantity, () => defaultQuantity)
  const setQuantity = (n: number) => {
    setQuantityRaw(n)
    onQuantityChange?.(n)
  }
  const compact = size === 'compact'
  const sizes = !!product.sizes?.length

  // The quick view shares this card's selection and quantity. Without one to open, no button:
  // a button that opens nothing is a dead control, and the title link is the way on.
  const opener = quickView || onQuickView
  const openerLabel = compact && sizes ? labels.productChoose : labels.productQuickView
  // The dialog sits outside the loading branch, so an open one survives `loading`: its button
  // only sets `open`, and focus goes back to the button by hand when it is there.
  const [open, setOpen] = React.useState(false)
  const openerRef = React.useRef<HTMLButtonElement>(null)
  const opening = opener && (
    <Button
      ref={openerRef}
      variant="secondary"
      size={compact ? 'xs' : 'md'}
      disabled={disabled}
      aria-haspopup={quickView ? 'dialog' : undefined}
      aria-expanded={quickView ? open : undefined}
      onClick={() => {
        onQuickView?.()
        if (quickView) setOpen(true)
      }}
      className={cn(compact && 'w-full')}
    >
      {openerLabel}
    </Button>
  )

  const title = product.href ? (
    <a href={disabled ? undefined : product.href} className="rounded-sm outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-focus-ring focus-visible:outline-solid">
      {product.title}
    </a>
  ) : (
    product.title
  )

  return (
    <div
      data-slot="product-card"
      data-size={size}
      data-state={loading ? 'loading' : undefined}
      data-disabled={disabled || undefined}
      role="group"
      aria-labelledby={loading ? `${titleId} ${loadingId}` : titleId}
      aria-busy={loading || undefined}
      aria-disabled={disabled || undefined}
      className={cn(
        'flex min-w-0 flex-col rounded-2xl border border-border-default bg-bg-card p-4',
        compact ? 'gap-2' : 'gap-4',
        disabled && '*:opacity-50',
        className,
      )}
      {...props}
    >
      {loading ? (
        <>
          <span id={titleId} className="sr-only">
            {product.title}
          </span>
          <span id={loadingId} className="sr-only">
            {labels.productLoading}
          </span>
          <Skeleton animated shape="rect" className="aspect-[4/3] h-auto w-full rounded-xl" />
          {/* The title and the price, 4px apart as when loaded. */}
          <div aria-hidden className="flex flex-col gap-1">
            <div className={cn('flex flex-col justify-center gap-2 text-base leading-(--text-base--line-height)', compact ? 'h-[2lh]' : 'h-[1lh]')}>
              <Skeleton animated width="70%" />
              {compact && <Skeleton animated width="45%" />}
            </div>
            <div className="flex h-6 items-center">
              <Skeleton animated width={64} height={16} />
            </div>
          </div>
          {product.colors?.length ? (
            <div aria-hidden className={cn('flex items-center', compact ? 'h-7' : 'h-8')}>
              <Skeleton animated width={compact ? 80 : 104} height={compact ? 20 : 24} className="rounded-pill" />
            </div>
          ) : null}
          {!compact && sizes && <Skeleton animated width="80%" height={28} className="rounded-md" />}
          {!compact && (
            <div aria-hidden className="flex flex-col gap-1.5">
              {/* The reason line over Add, empty. */}
              <div className="h-[1lh] text-sm leading-(--text-sm--line-height)" />
              <Skeleton animated className="h-control-height w-full rounded-lg" />
            </div>
          )}
          {compact && sizes && <Skeleton animated height={24} className="w-full rounded-md" />}
        </>
      ) : (
        <>
          <ProductImage src={state.image} alt={labels.productImageAlt(product.title, state.color?.label)} />
          <div className="flex min-w-0 flex-col gap-1">
            <p
              id={titleId}
              title={product.title}
              data-slot="product-card-title"
              className={cn(
                'min-w-0 text-base leading-(--text-base--line-height) font-medium text-text-default',
                // A fixed height: one line on the card, two on the compact one, cut with an ellipsis.
                compact ? 'line-clamp-2 h-[2lh] break-words' : 'truncate',
              )}
            >
              {title}
            </p>
            {state.preview && <PriceRow state={state} product={product} compact={compact} />}
          </div>
          {product.colors?.length ? (
            <ColorSwatches
              colors={product.colors}
              size={compact ? 'compact' : 'default'}
              showValue={!compact}
              disabled={disabled}
              {...state.colorProps}
            />
          ) : null}
          {!compact && sizes && <SizePicker sizes={product.sizes!} disabled={disabled} {...state.sizeProps} />}
          {!compact && showQuantity && (
            <NumberInput
              size="sm"
              min={1}
              value={quantity}
              disabled={disabled}
              aria-label={labels.productQuantity}
              onValueChange={setQuantity}
              wrapperClassName="w-28"
            />
          )}
          {compact ? (
            opening
          ) : (
            <AddToCart state={state} onAdd={onAdd} quantity={quantity} disabled={disabled} trailing={opening} />
          )}
          {/* While Quick view is open its own live region says the price; one voice, not two. */}
          <LivePrice text={priceSummary(labels, product.currency, state.variant ?? state.preview)} quiet={open} />
        </>
      )}
      {quickView && (
        <QuickViewDialog
          open={open}
          onOpenChange={setOpen}
          onCloseAutoFocus={(e) => {
            if (!openerRef.current) return
            e.preventDefault()
            openerRef.current.focus()
          }}
          container={container}
          product={product}
          selected={state.selection}
          onSelect={state.commit}
          lowStock={lowStock}
          onAdd={onAdd}
          showQuantity={showQuantity}
          quantity={quantity}
          onQuantityChange={setQuantity}
          disabled={disabled}
        />
      )}
    </div>
  )
}
