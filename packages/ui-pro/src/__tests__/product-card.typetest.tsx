/* Type test, never run: ProductCard's props, its parts, refs, the product's shapes and its words in SatinLabels. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  ColorSwatches,
  ProductCard,
  ProductPrice,
  ProductQuickView,
  SizePicker,
  productCardLabels,
  type ColorSwatchesProps,
  type Product,
  type ProductCardProps,
  type ProductColor,
  type ProductPriceProps,
  type ProductQuickViewProps,
  type ProductSelection,
  type ProductSize,
  type ProductVariant,
  type SizePickerProps,
} from '../components/product-card'

const black: ProductColor = { id: 'black', label: 'Black', value: '#1c1c1e' }
const xl: ProductSize = { id: 'xl', label: 'XL', stock: 0, disabled: true }
const variant: ProductVariant = { id: 'black-xl', colorId: 'black', sizeId: 'xl', price: 79, compareAtPrice: 99, stock: 0, image: '/b.svg' }
const product: Product = { id: 'hoodie', title: 'Hoodie', href: '/hoodie', image: '/h.svg', images: ['/h2.svg'], currency: 'EUR', colors: [black], sizes: [xl], variants: [variant] }
const bare: Product = { id: 'mug', title: 'Mug', image: '/m.svg', currency: 'USD', variants: [{ id: 'mug', price: 12, stock: 4 }] }
const selection: ProductSelection = { colorId: 'black', sizeId: 'xl', variantId: 'black-xl' }

// @ts-expect-error: a variant needs its price and stock
const noPrice: ProductVariant = { id: 'x', stock: 1 }
// @ts-expect-error: a product needs its currency
const noCurrency: Product = { id: 'x', title: 'X', image: '/x.svg', variants: [] }
// @ts-expect-error: a swatch needs its colour
const noValue: ProductColor = { id: 'x', label: 'X' }

const cardRef = React.createRef<HTMLDivElement>()
const partRef = React.createRef<HTMLDivElement>()

export const props: ProductCardProps = {
  product,
  selected: selection,
  onSelect: (next: ProductSelection, v: ProductVariant | null) => void [next, v],
  onAdd: async (v: ProductVariant, quantity: number) => void [v, quantity],
  onQuickView: () => {},
  quickView: true,
  container: null,
  size: 'compact',
  showQuantity: true,
  quantity: 2,
  onQuantityChange: (n: number) => void n,
  lowStock: 5,
  loading: false,
  disabled: false,
}

export const cards = (
  <>
    <ProductCard ref={cardRef} product={product} defaultSelected={{ colorId: 'black' }} onAdd={() => {}} quickView />
    <ProductCard product={bare} size="default" showQuantity defaultQuantity={3} aria-describedby="hint" className="w-60" />
    <ProductCard product={product} loading />
  </>
)

// @ts-expect-error: no such size
export const wide = <ProductCard product={product} size="wide" />
// @ts-expect-error: the product is required
export const noProduct = <ProductCard />
// @ts-expect-error: onAdd gets a variant, not a selection
export const wrongAdd = <ProductCard product={product} onAdd={(s: ProductSelection & { extra: true }) => void s} />

const swatchProps: ColorSwatchesProps = { colors: [black], value: 'black', soldOut: ['forest'], size: 'compact', showValue: false }
const sizeProps: SizePickerProps = { sizes: [xl], defaultValue: 'xl', unavailable: ['l'], stock: { xl: 2 }, lowStock: 2 }
const priceProps: ProductPriceProps = { price: 59, compareAtPrice: 79, currency: 'EUR', saleBadge: false }
const quickProps: ProductQuickViewProps = { product, trigger: <button>Quick view</button>, container: null, defaultOpen: false }

export const parts = (
  <>
    <ColorSwatches ref={partRef} {...swatchProps} onValueChange={(id: string) => void id} />
    <SizePicker ref={partRef} {...sizeProps} onValueChange={(id: string) => void id} />
    <ProductPrice ref={partRef} {...priceProps} />
    <ProductQuickView {...quickProps} open onOpenChange={(open: boolean) => void open} onSelect={() => {}} />
  </>
)

// Its words join SatinLabels.
export const translated = (
  <SatinLabels
    labels={{
      productColour: 'Kolor',
      productLowStock: (count) => `Zostało ${count}`,
      productPriceSummary: (price, was) => (was ? `${price}, było ${was}` : price),
    }}
  >
    <ProductCard product={product} />
  </SatinLabels>
)
export const defaults: string = productCardLabels.productAddToCart

void noPrice
void noCurrency
void noValue
