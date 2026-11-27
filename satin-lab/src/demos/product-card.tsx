import * as React from 'react'
import { ProductCard, type Product } from '@uisatin/pro/product-card'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

/**
 * Product card (Satin Pro). Commerce, the one the page opens on: straight-leg jeans in Indigo and
 * Black, waist 28 to 36. Waist 32 has 3 left in both colours, 36 is sold out, Black doesn't come
 * in 28 and is on sale. Add to cart waits a moment, then shows its check. Quick view opens inside
 * the stage with the same pickers. Listing: four compact cards at 180px, the tee sold out in every
 * size.
 *
 * Photos, all from Unsplash under the Unsplash License (https://unsplash.com/license): free to
 * use, no attribution required. Downloaded on 2026-11-27, cropped to 4:3, in
 * satin-lab/public/products:
 * - jeans-indigo.jpg, jeans-black.jpg: "A pile of blue jeans stacked on top of each other",
 *   https://unsplash.com/photos/QONUBDaPfcA
 * - tote.jpg: "Canvas tote bag with 'keep shining' text and colorful designs",
 *   https://unsplash.com/photos/XjEMVyeqpeA
 * - socks.jpg: "A pair of green socks laying on top of a white surface" (turned a quarter),
 *   https://unsplash.com/photos/8Al2ylhlCYk
 * - tee.jpg: the navy tee from "Assorted color folded shirts on wooden panel",
 *   https://unsplash.com/photos/tWOz2_EK5EQ
 */

const sizes = [
  { id: 's', label: 'S' },
  { id: 'm', label: 'M' },
  { id: 'l', label: 'L' },
  { id: 'xl', label: 'XL' },
]

const waists = [
  { id: '28', label: '28' },
  { id: '30', label: '30' },
  { id: '32', label: '32' },
  { id: '34', label: '34' },
  { id: '36', label: '36' },
]

/** Stock per waist: 32 has 3 left, 36 none. */
const STOCK: Record<string, number> = { '28': 9, '30': 14, '32': 3, '34': 7, '36': 0 }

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
      // Black doesn't come in 28: the unavailable combination.
      .filter((w) => !(colorId === 'black' && w.id === '28'))
      .map((w) => ({
        id: `${colorId}-${w.id}`,
        colorId,
        sizeId: w.id,
        ...(colorId === 'black' ? { price: 69, compareAtPrice: 89 } : { price: 89 }),
        stock: STOCK[w.id],
        image: `/products/jeans-${colorId}.jpg`,
      })),
  ),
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

const socks: Product = {
  id: 'socks',
  title: 'Ribbed crew socks',
  href: '#',
  image: '/products/socks.jpg',
  currency: 'EUR',
  colors: [{ id: 'green', label: 'Bottle green', value: '#1f3d33' }],
  sizes: [
    { id: '36-40', label: '36–40' },
    { id: '41-46', label: '41–46' },
  ],
  variants: [
    { id: 'socks-small', colorId: 'green', sizeId: '36-40', price: 18, compareAtPrice: 24, stock: 20 },
    { id: 'socks-large', colorId: 'green', sizeId: '41-46', price: 18, compareAtPrice: 24, stock: 2 },
  ],
}

/** Sold out in every size. */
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

const LISTING = [jeans, tote, socks, tee]

/** A cart that answers after a short wait, so the spinner shows before the check. */
const addToCart = () => new Promise<void>((resolve) => setTimeout(resolve, 900))

export const controls: ShowcaseControl[] = [
  { id: 'example', label: 'Example', items: [{ value: 'commerce', label: 'Commerce' }, { value: 'listing', label: 'Listing, 180px' }] },
  { id: 'loading', label: 'Loading', type: 'switch', default: 'off' },
]

const commerceData = `const waists = [
  { id: '28', label: '28' },
  { id: '30', label: '30' },
  { id: '32', label: '32' },
  { id: '34', label: '34' },
  { id: '36', label: '36' },
]
const stock: Record<string, number> = { '28': 9, '30': 14, '32': 3, '34': 7, '36': 0 }

const jeans: Product = {
  id: 'jeans',
  title: 'Straight-leg selvedge jeans',
  href: '/products/jeans',
  image: '/products/jeans-indigo.jpg',
  currency: 'EUR',
  colors: [
    { id: 'indigo', label: 'Indigo', value: '#2b3f66' },
    { id: 'black', label: 'Black', value: '#26262a' },
  ],
  sizes: waists,
  // One variant per colour and waist. Black has no 28, and is on sale.
  variants: ['indigo', 'black'].flatMap((colorId) =>
    waists
      .filter((w) => !(colorId === 'black' && w.id === '28'))
      .map((w) => ({
        id: \`\${colorId}-\${w.id}\`,
        colorId,
        sizeId: w.id,
        ...(colorId === 'black' ? { price: 69, compareAtPrice: 89 } : { price: 89 }),
        stock: stock[w.id],
        image: \`/products/jeans-\${colorId}.jpg\`,
      })),
  ),
}`

function code(v: Record<string, string>) {
  const loading = v.loading === 'on' ? '\n      loading' : ''
  if (v.example === 'commerce') {
    return `import { ProductCard, type Product } from '@uisatin/pro/product-card'

${commerceData}

export function JeansCard({ addToCart }: { addToCart: (variantId: string, quantity: number) => Promise<void> }) {
  return (
    <ProductCard
      className="w-[300px]"
      product={jeans}
      defaultSelected={{ colorId: 'indigo', sizeId: '32' }}
      onAdd={(variant, quantity) => addToCart(variant.id, quantity)}
      quickView${loading}
    />
  )
}`
  }
  return `import { ProductCard, type Product } from '@uisatin/pro/product-card'

${commerceData}

const tote: Product = {
  id: 'tote',
  title: 'Canvas tote',
  href: '/products/tote',
  image: '/products/tote.jpg',
  currency: 'EUR',
  colors: [{ id: 'natural', label: 'Natural', value: '#e9dcc0' }],
  variants: [{ id: 'tote-natural', colorId: 'natural', price: 24, stock: 40 }],
}

const socks: Product = {
  id: 'socks',
  title: 'Ribbed crew socks',
  href: '/products/socks',
  image: '/products/socks.jpg',
  currency: 'EUR',
  colors: [{ id: 'green', label: 'Bottle green', value: '#1f3d33' }],
  sizes: [
    { id: '36-40', label: '36–40' },
    { id: '41-46', label: '41–46' },
  ],
  variants: [
    { id: 'socks-small', colorId: 'green', sizeId: '36-40', price: 18, compareAtPrice: 24, stock: 20 },
    { id: 'socks-large', colorId: 'green', sizeId: '41-46', price: 18, compareAtPrice: 24, stock: 2 },
  ],
}

const sizes = [
  { id: 's', label: 'S' },
  { id: 'm', label: 'M' },
  { id: 'l', label: 'L' },
  { id: 'xl', label: 'XL' },
]

// Sold out in every size.
const tee: Product = {
  id: 'tee',
  title: 'Organic cotton tee',
  href: '/products/tee',
  image: '/products/tee.jpg',
  currency: 'EUR',
  colors: [{ id: 'navy', label: 'Navy', value: '#1f2f57' }],
  sizes,
  variants: sizes.map((s) => ({ id: \`tee-\${s.id}\`, colorId: 'navy', sizeId: s.id, price: 29, stock: 0 })),
}

const products: Product[] = [jeans, tote, socks, tee]

export function Listing({ addToCart }: { addToCart: (variantId: string, quantity: number) => Promise<void> }) {
  return (
    <div className="grid shrink-0 grid-cols-[repeat(4,180px)] items-start gap-3">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          size="compact"
          product={product}
          onAdd={(variant, quantity) => addToCart(variant.id, quantity)}
          // Sizes and Add to cart are in Quick view: "Choose options" opens it.
          quickView${loading.replace('\n      ', '\n          ')}
        />
      ))}
    </div>
  )
}`
}

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: [v.example === 'commerce' ? 'Commerce' : 'Listing at 180px', ...(v.loading === 'on' ? ['Loading'] : [])].join(' · '),
  code: code(v),
}))

/**
 * Quick view opens inside this box, over the stage, not over the docs page. The box is as tall in
 * both examples, so the dialog has the same room in each.
 */
function Preview({ v }: { v: Record<string, string> }) {
  const [layer, setLayer] = React.useState<HTMLDivElement | null>(null)
  const loading = v.loading === 'on'
  return (
    <div
      className="relative flex min-h-[600px] w-[760px] max-w-full items-start justify-center-safe"
      // The demo's links go nowhere.
      onClickCapture={(e) => (e.target as HTMLElement).closest('a') && e.preventDefault()}
    >
      {v.example === 'commerce' ? (
        <ProductCard
          className="w-[300px]"
          product={jeans}
          defaultSelected={{ colorId: 'indigo', sizeId: '32' }}
          onAdd={addToCart}
          quickView
          container={layer}
          loading={loading}
        />
      ) : (
        <div className="grid shrink-0 grid-cols-[repeat(4,180px)] items-start gap-3">
          {LISTING.map((product) => (
            <ProductCard key={product.id} size="compact" product={product} onAdd={addToCart} quickView container={layer} loading={loading} />
          ))}
        </div>
      )}
      <div ref={setLayer} className="pointer-events-none absolute inset-0 z-10" />
    </div>
  )
}

export default function ProductCardDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Product card" align="top" options={options} codeHtml={codeHtml} controls={controls} render={(id, v) => <Preview key={id} v={v} />} />
}
