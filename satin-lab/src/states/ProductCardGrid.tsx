import * as React from 'react'
import { ProductCard, type Product, type ProductCardProps } from '@uisatin/pro/product-card'

/**
 * Every state of Satin Pro's ProductCard on the page's bg/card, the default card at 280px in
 * rows of four (heights compare across a row: a loading card should stand as tall as a loaded
 * one), then the compact card at 180px. ProductCard has no prop for Add to cart's own states,
 * so adding, added and the failed add are reached the honest way: the card's Add button is
 * pressed once on load, against an `onAdd` that never settles, resolves, or rejects. Added
 * holds its check for ActionButton's 1.8 s, then goes back to idle; press Add to see it again.
 */

const sizes = [
  { id: 's', label: 'S' },
  { id: 'm', label: 'M' },
  { id: 'l', label: 'L' },
  { id: 'xl', label: 'XL' },
]
const STOCK: Record<string, number> = { s: 12, m: 3, l: 8, xl: 0 }

const waists = ['28', '30', '32', '34', '36'].map((w) => ({ id: w, label: w }))
const WAIST_STOCK: Record<string, number> = { '28': 9, '30': 14, '32': 3, '34': 7, '36': 0 }

/** The docs demo's jeans: 32 has 3 left, 36 is sold out, Black has no 28 and is on sale. */
const jeans: Product = {
  id: 'jeans',
  title: 'Straight-leg selvedge jeans',
  href: '#',
  image: '/products/jeans-indigo.jpg',
  currency: 'EUR',
  colors: [
    { id: 'indigo', label: 'Indigo', value: '#2b3f66' },
    { id: 'black', label: 'Black', value: '#26262a' },
  ],
  sizes: waists,
  variants: ['indigo', 'black'].flatMap((colorId) =>
    waists
      .filter((w) => !(colorId === 'black' && w.id === '28'))
      .map((w) => ({
        id: `${colorId}-${w.id}`,
        colorId,
        sizeId: w.id,
        ...(colorId === 'black' ? { price: 69, compareAtPrice: 89 } : { price: 89 }),
        stock: WAIST_STOCK[w.id],
        image: `/products/jeans-${colorId}.jpg`,
      })),
  ),
}

const tee: Product = {
  id: 'tee',
  title: 'Organic cotton tee',
  href: '#',
  image: '/products/tee.jpg',
  currency: 'EUR',
  colors: [{ id: 'navy', label: 'Navy', value: '#1f2f57' }],
  sizes,
  variants: sizes.map((s) => ({ id: `tee-${s.id}`, colorId: 'navy', sizeId: s.id, price: 29, stock: 0 })),
}

const tote: Product = {
  id: 'tote',
  title: 'Canvas tote',
  href: '#',
  image: '/products/tote.jpg',
  currency: 'EUR',
  colors: [{ id: 'natural', label: 'Natural', value: '#e9dcc0' }],
  variants: [{ id: 'tote-natural', colorId: 'natural', price: 24, stock: 40 }],
}

const never = () => new Promise<void>(() => {})
const done = () => Promise.resolve()
const fail = () => Promise.reject(new Error('Cart service timed out'))

type State = { name: string; props: ProductCardProps; press?: boolean }

const rows: State[][] = [
  [
    { name: 'loading', props: { product: jeans, loading: true } },
    { name: 'in stock (Indigo, 30)', props: { product: jeans, defaultSelected: { colorId: 'indigo', sizeId: '30' } } },
    { name: 'low stock (Indigo, 32: 3 left)', props: { product: jeans, defaultSelected: { colorId: 'indigo', sizeId: '32' } } },
    { name: 'no size chosen yet', props: { product: jeans } },
  ],
  [
    { name: 'sold-out size (36) chosen in code', props: { product: jeans, selected: { colorId: 'indigo', sizeId: '36' } } },
    { name: 'out of stock (every size)', props: { product: tee, defaultSelected: { sizeId: 'm' } } },
    { name: 'sale (Black, 30)', props: { product: jeans, defaultSelected: { colorId: 'black', sizeId: '30' } } },
    { name: 'unavailable combination (Black, 28)', props: { product: jeans, defaultSelected: { colorId: 'black', sizeId: '28' } } },
  ],
  [
    { name: 'adding (Add pressed on load, onAdd never settles)', props: { product: jeans, defaultSelected: { colorId: 'indigo', sizeId: '30' }, onAdd: never }, press: true },
    { name: 'added (pressed on load; check holds 1.8 s)', props: { product: jeans, defaultSelected: { colorId: 'indigo', sizeId: '30' }, onAdd: done }, press: true },
    { name: 'error on add (pressed on load, onAdd rejects)', props: { product: jeans, defaultSelected: { colorId: 'indigo', sizeId: '30' }, onAdd: fail }, press: true },
    { name: 'disabled', props: { product: jeans, defaultSelected: { colorId: 'indigo', sizeId: '30' }, disabled: true } },
  ],
  [
    { name: 'showQuantity + quickView', props: { product: jeans, defaultSelected: { colorId: 'black', sizeId: '34' }, showQuantity: true, quickView: true } },
    { name: 'no sizes, no href', props: { product: { ...tote, href: undefined } } },
  ],
]

const compact: State[] = [
  { name: 'compact, quickView (Choose options)', props: { product: jeans, size: 'compact', quickView: true } },
  { name: 'compact, sale', props: { product: jeans, size: 'compact', quickView: true, defaultSelected: { colorId: 'black' } } },
  { name: 'compact, out of stock', props: { product: tee, size: 'compact', quickView: true } },
  { name: 'compact, no Quick view (title link only)', props: { product: jeans, size: 'compact' } },
  { name: 'compact, loading', props: { product: jeans, size: 'compact', quickView: true, loading: true } },
]

/** A card whose Add to cart is pressed once after mount, to reach adding, added or the error. */
function Pressed(props: ProductCardProps) {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('[data-slot="product-card-add"] button')?.click()
  }, [])
  return <ProductCard ref={ref} {...props} />
}

function Cell({ state }: { state: State }) {
  const Card = state.press ? Pressed : ProductCard
  return (
    <div className="flex flex-col gap-3">
      <span>{state.name}</span>
      <Card {...state.props} />
    </div>
  )
}

export function ProductCardGrid() {
  return (
    <div
      className="flex flex-col gap-10 p-8 text-xs text-text-muted"
      // The grid's links go nowhere.
      onClickCapture={(e) => (e.target as HTMLElement).closest('a') && e.preventDefault()}
    >
      {rows.map((row, r) => (
        <div key={r} className="grid grid-cols-[repeat(4,280px)] items-start gap-3">
          {row.map((state) => (
            <Cell key={state.name} state={state} />
          ))}
        </div>
      ))}
      <div className="grid grid-cols-[repeat(5,180px)] items-start gap-3">
        {compact.map((state) => (
          <Cell key={state.name} state={state} />
        ))}
      </div>
      <div className="grid grid-cols-[160px] items-start gap-3">
        <Cell state={{ name: 'compact at 160px, sale', props: { product: jeans, size: 'compact', quickView: true, defaultSelected: { colorId: 'black' } } }} />
      </div>
    </div>
  )
}
