import * as React from 'react'
import { ProductCard, type Product } from '@uisatin/pro/product-card'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'

/**
 * Product card (Satin Pro). Commerce, the one the page opens on: a hoodie in Black, Ecru and
 * Forest, sizes S to XL. M has 3 left in every colour, XL is sold out, Forest doesn't come in S
 * and is on sale. Add to cart waits a moment, then shows its check. Quick view opens inside the
 * stage with the same pickers. Listing: four compact cards at 180px, the tee sold out in every
 * size. The images are flat drawings in satin-lab/public/products.
 */

const sizes = [
  { id: 's', label: 'S' },
  { id: 'm', label: 'M' },
  { id: 'l', label: 'L' },
  { id: 'xl', label: 'XL' },
]

/** Stock per size: M has 3 left, XL none. */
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
      // Forest doesn't come in S: the unavailable combination.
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

const tote: Product = {
  id: 'tote',
  title: 'Canvas tote',
  href: '#',
  image: '/products/tote.svg',
  currency: 'EUR',
  colors: [{ id: 'natural', label: 'Natural', value: '#e9dcc0' }],
  variants: [{ id: 'tote-natural', colorId: 'natural', price: 24, stock: 40 }],
}

const socks: Product = {
  id: 'socks',
  title: 'Striped crew socks, three pairs',
  href: '#',
  image: '/products/sock.svg',
  currency: 'EUR',
  colors: [{ id: 'rust', label: 'Rust', value: '#c8553d' }],
  sizes: [
    { id: '36-40', label: '36–40' },
    { id: '41-46', label: '41–46' },
  ],
  variants: [
    { id: 'socks-small', colorId: 'rust', sizeId: '36-40', price: 18, compareAtPrice: 24, stock: 20 },
    { id: 'socks-large', colorId: 'rust', sizeId: '41-46', price: 18, compareAtPrice: 24, stock: 2 },
  ],
}

/** Sold out in every size. */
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

const LISTING = [hoodie, tote, socks, tee]

/** A cart that answers after a short wait, so the spinner shows before the check. */
const addToCart = () => new Promise<void>((resolve) => setTimeout(resolve, 900))

export const controls: ShowcaseControl[] = [
  { id: 'example', label: 'Example', items: [{ value: 'commerce', label: 'Commerce' }, { value: 'listing', label: 'Listing, 180px' }] },
  { id: 'loading', label: 'Loading', type: 'switch', default: 'off' },
]

const commerceData = `const sizes = [
  { id: 's', label: 'S' },
  { id: 'm', label: 'M' },
  { id: 'l', label: 'L' },
  { id: 'xl', label: 'XL' },
]
const stock: Record<string, number> = { s: 12, m: 3, l: 8, xl: 0 }

const hoodie: Product = {
  id: 'hoodie',
  title: 'Heavyweight hoodie',
  href: '/products/hoodie',
  image: '/products/hoodie-black.svg',
  currency: 'EUR',
  colors: [
    { id: 'black', label: 'Black', value: '#26262a' },
    { id: 'ecru', label: 'Ecru', value: '#f3eddf' },
    { id: 'forest', label: 'Forest', value: '#2f4b3c' },
  ],
  sizes,
  // One variant per colour and size. Forest has no S, and is on sale.
  variants: ['black', 'ecru', 'forest'].flatMap((colorId) =>
    sizes
      .filter((s) => !(colorId === 'forest' && s.id === 's'))
      .map((s) => ({
        id: \`\${colorId}-\${s.id}\`,
        colorId,
        sizeId: s.id,
        ...(colorId === 'forest' ? { price: 59, compareAtPrice: 79 } : { price: 79 }),
        stock: stock[s.id],
        image: \`/products/hoodie-\${colorId}.svg\`,
      })),
  ),
}`

function code(v: Record<string, string>) {
  const loading = v.loading === 'on' ? '\n      loading' : ''
  if (v.example === 'commerce') {
    return `import { ProductCard, type Product } from '@uisatin/pro/product-card'

${commerceData}

export function HoodieCard({ addToCart }: { addToCart: (variantId: string, quantity: number) => Promise<void> }) {
  return (
    <ProductCard
      className="w-[300px]"
      product={hoodie}
      defaultSelected={{ colorId: 'black', sizeId: 'm' }}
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
  image: '/products/tote.svg',
  currency: 'EUR',
  colors: [{ id: 'natural', label: 'Natural', value: '#e9dcc0' }],
  variants: [{ id: 'tote-natural', colorId: 'natural', price: 24, stock: 40 }],
}

const socks: Product = {
  id: 'socks',
  title: 'Striped crew socks, three pairs',
  href: '/products/socks',
  image: '/products/sock.svg',
  currency: 'EUR',
  colors: [{ id: 'rust', label: 'Rust', value: '#c8553d' }],
  sizes: [
    { id: '36-40', label: '36–40' },
    { id: '41-46', label: '41–46' },
  ],
  variants: [
    { id: 'socks-small', colorId: 'rust', sizeId: '36-40', price: 18, compareAtPrice: 24, stock: 20 },
    { id: 'socks-large', colorId: 'rust', sizeId: '41-46', price: 18, compareAtPrice: 24, stock: 2 },
  ],
}

// Sold out in every size.
const tee: Product = {
  id: 'tee',
  title: 'Organic cotton tee',
  href: '/products/tee',
  image: '/products/tee.svg',
  currency: 'EUR',
  colors: [{ id: 'navy', label: 'Navy', value: '#3e5c8a' }],
  sizes,
  variants: sizes.map((s) => ({ id: \`tee-\${s.id}\`, colorId: 'navy', sizeId: s.id, price: 29, stock: 0 })),
}

const products: Product[] = [hoodie, tote, socks, tee]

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
          product={hoodie}
          defaultSelected={{ colorId: 'black', sizeId: 'm' }}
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
