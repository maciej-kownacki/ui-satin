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

const hoodie: Product = {
  id: 'hoodie',
  title: 'Heavyweight hoodie',
  href: '#',
  image: '/products/hoodie-black.svg',
  currency: 'EUR',
  colors: [
    { id: 'black', label: 'Black', value: '#26262a' },
    { id: 'ecru', label: 'Ecru', value: '#f3eddf' },
    { id: 'forest', label: 'Forest', value: '#2f4b3c' },
  ],
  sizes,
  variants: ['black', 'ecru', 'forest'].flatMap((colorId) =>
    sizes
      .filter((s) => !(colorId === 'forest' && s.id === 's'))
      .map((s) => ({
        id: `${colorId}-${s.id}`,
        colorId,
        sizeId: s.id,
        ...(colorId === 'forest' ? { price: 59, compareAtPrice: 79 } : { price: 79 }),
        stock: STOCK[s.id],
        image: `/products/hoodie-${colorId}.svg`,
      })),
  ),
}

const tee: Product = {
  id: 'tee',
  title: 'Organic cotton tee',
  href: '#',
  image: '/products/tee.svg',
  currency: 'EUR',
  colors: [{ id: 'navy', label: 'Navy', value: '#3e5c8a' }],
  sizes,
  variants: sizes.map((s) => ({ id: `tee-${s.id}`, colorId: 'navy', sizeId: s.id, price: 29, stock: 0 })),
}

const tote: Product = {
  id: 'tote',
  title: 'Canvas tote',
  href: '#',
  image: '/products/tote.svg',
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
    { name: 'loading', props: { product: hoodie, loading: true } },
    { name: 'in stock (Black, L)', props: { product: hoodie, defaultSelected: { colorId: 'black', sizeId: 'l' } } },
    { name: 'low stock (Black, M: 3 left)', props: { product: hoodie, defaultSelected: { colorId: 'black', sizeId: 'm' } } },
    { name: 'no size chosen yet', props: { product: hoodie } },
  ],
  [
    { name: 'sold-out size (XL) chosen in code', props: { product: hoodie, selected: { colorId: 'black', sizeId: 'xl' } } },
    { name: 'out of stock (every size)', props: { product: tee, defaultSelected: { sizeId: 'm' } } },
    { name: 'sale (Forest, L)', props: { product: hoodie, defaultSelected: { colorId: 'forest', sizeId: 'l' } } },
    { name: 'unavailable combination (Forest, S)', props: { product: hoodie, defaultSelected: { colorId: 'forest', sizeId: 's' } } },
  ],
  [
    { name: 'adding (Add pressed on load, onAdd never settles)', props: { product: hoodie, defaultSelected: { colorId: 'black', sizeId: 'l' }, onAdd: never }, press: true },
    { name: 'added (pressed on load; check holds 1.8 s)', props: { product: hoodie, defaultSelected: { colorId: 'black', sizeId: 'l' }, onAdd: done }, press: true },
    { name: 'error on add (pressed on load, onAdd rejects)', props: { product: hoodie, defaultSelected: { colorId: 'black', sizeId: 'l' }, onAdd: fail }, press: true },
    { name: 'disabled', props: { product: hoodie, defaultSelected: { colorId: 'black', sizeId: 'l' }, disabled: true } },
  ],
  [
    { name: 'showQuantity + quickView', props: { product: hoodie, defaultSelected: { colorId: 'ecru', sizeId: 'l' }, showQuantity: true, quickView: true } },
    { name: 'no sizes, no href', props: { product: { ...tote, href: undefined } } },
  ],
]

const compact: State[] = [
  { name: 'compact, quickView (Choose options)', props: { product: hoodie, size: 'compact', quickView: true } },
  { name: 'compact, sale', props: { product: hoodie, size: 'compact', quickView: true, defaultSelected: { colorId: 'forest' } } },
  { name: 'compact, out of stock', props: { product: tee, size: 'compact', quickView: true } },
  { name: 'compact, no Quick view (title link only)', props: { product: hoodie, size: 'compact' } },
  { name: 'compact, loading', props: { product: hoodie, size: 'compact', quickView: true, loading: true } },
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
        <Cell state={{ name: 'compact at 160px, sale', props: { product: hoodie, size: 'compact', quickView: true, defaultSelected: { colorId: 'forest' } } }} />
      </div>
    </div>
  )
}
