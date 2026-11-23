import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin, setReducedMotion } from 'satin-test'
import { ColorSwatches, ProductCard, ProductPrice, SizePicker, type Product, type ProductVariant } from '../components/product-card'

const stock: Record<string, Record<string, number | undefined>> = {
  black: { s: 10, m: 3, l: 8, xl: 0 },
  ecru: { s: 5, m: 5, l: 5, xl: 0 },
  // No L in Forest: the unavailable combination.
  forest: { s: 4, m: 6, l: undefined, xl: 0 },
}
const variants: ProductVariant[] = Object.entries(stock).flatMap(([colorId, sizes]) =>
  Object.entries(sizes)
    .filter(([, n]) => n !== undefined)
    .map(([sizeId, n]) => ({
      id: `${colorId}-${sizeId}`,
      colorId,
      sizeId,
      stock: n!,
      price: colorId === 'forest' ? 59 : 79,
      compareAtPrice: colorId === 'forest' ? 79 : undefined,
      image: `/${colorId}.svg`,
    })),
)
const hoodie: Product = {
  id: 'hoodie',
  title: 'Hoodie',
  image: '/hoodie.svg',
  currency: 'EUR',
  colors: [
    { id: 'black', label: 'Black', value: '#1c1c1e' },
    { id: 'ecru', label: 'Ecru', value: '#efe9dc' },
    { id: 'forest', label: 'Forest', value: '#2f4a3a' },
  ],
  sizes: [
    { id: 's', label: 'S' },
    { id: 'm', label: 'M' },
    { id: 'l', label: 'L' },
    { id: 'xl', label: 'XL' },
  ],
  variants,
}

const colours = () => screen.getByRole('radiogroup', { name: 'Colour' })
const sizes = () => screen.getByRole('radiogroup', { name: 'Size' })
const add = () => screen.getByRole('button', { name: 'Add to cart' })
const live = () => [...document.querySelectorAll('[data-slot="product-card-live"]')].map((n) => n.textContent)

/**
 * An arrow key held while Radix moves focus (it does so in a timeout) and released after, as a
 * hand does: Radix selects the option it lands on only while an arrow is down.
 */
async function arrow(user: { keyboard: (keys: string) => Promise<void> }, key: string) {
  await user.keyboard(`{${key}>}`)
  await new Promise((resolve) => setTimeout(resolve, 0))
  await user.keyboard(`{/${key}}`)
}

afterEach(() => {
  setReducedMotion(false)
  document.documentElement.removeAttribute('dir')
})

describe('ProductCard', () => {
  it('names its radio groups Colour and Size, with the stock in the options', () => {
    renderWithSatin(<ProductCard product={hoodie} />)
    expect(screen.getByRole('group', { name: 'Hoodie' })).toBeTruthy()
    expect(within(colours()).getByRole('radio', { name: 'Black' }).getAttribute('aria-checked')).toBe('true')
    expect(within(sizes()).getByRole('radio', { name: 'M, only 3 left' })).toBeTruthy()
    const xl = within(sizes()).getByRole('radio', { name: 'XL, sold out' })
    expect(xl.getAttribute('aria-disabled')).toBe('true')
    expect(xl.hasAttribute('disabled')).toBe(false)
    expect(screen.getByRole('img', { name: 'Hoodie, Black' })).toBeTruthy()
  })

  it('says a colour with nothing left is sold out and refuses it', async () => {
    const onSelect = vi.fn()
    const product = { ...hoodie, variants: variants.map((v) => (v.colorId === 'ecru' ? { ...v, stock: 0 } : v)) }
    const { user } = renderWithSatin(<ProductCard product={product} onSelect={onSelect} />)
    await user.click(screen.getByRole('radio', { name: 'Ecru, sold out' }))
    expect(onSelect).not.toHaveBeenCalled()
    expect(screen.getByRole('radio', { name: 'Black' }).getAttribute('aria-checked')).toBe('true')
  })

  it('keeps the choice when the arrow keys land on a sold-out size', async () => {
    const onSelect = vi.fn()
    const product = { ...hoodie, sizes: hoodie.sizes!.filter((s) => s.id === 'm' || s.id === 'xl') }
    const { user } = renderWithSatin(<ProductCard product={product} defaultSelected={{ colorId: 'black', sizeId: 'm' }} onSelect={onSelect} />)
    await user.tab()
    await user.tab()
    const m = screen.getByRole('radio', { name: 'M, only 3 left' })
    expect(document.activeElement).toBe(m)
    await arrow(user, 'ArrowRight')
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'XL, sold out' }))
    expect(m.getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'XL, sold out' }).getAttribute('aria-checked')).toBe('false')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('selects with the arrow keys and tells the app', async () => {
    const onSelect = vi.fn()
    const { user } = renderWithSatin(<ProductCard product={hoodie} onSelect={onSelect} />)
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Black' }))
    await arrow(user, 'ArrowRight')
    expect(onSelect).toHaveBeenLastCalledWith({ colorId: 'ecru', sizeId: undefined, variantId: undefined }, null)
    expect(screen.getByRole('img', { name: 'Hoodie, Ecru' })).toBeTruthy()
  })

  it('keeps the size on a colour change and says why the pair cannot be added', async () => {
    const onSelect = vi.fn()
    const { user } = renderWithSatin(<ProductCard product={hoodie} onSelect={onSelect} />)
    // No size yet: Add says so.
    expect(add().getAttribute('aria-disabled')).toBe('true')
    expect(screen.getByText('Choose a size')).toBeTruthy()
    await user.click(screen.getByRole('radio', { name: 'L' }))
    expect(add().getAttribute('aria-disabled')).toBeNull()
    await user.click(screen.getByRole('radio', { name: 'Forest' }))
    expect(onSelect).toHaveBeenLastCalledWith({ colorId: 'forest', sizeId: 'l', variantId: undefined }, null)
    const l = screen.getByRole('radio', { name: 'L, not available in this colour' })
    expect(l.getAttribute('aria-checked')).toBe('true')
    expect(add().getAttribute('aria-disabled')).toBe('true')
    // The reason is visible and describes the button.
    expect(screen.getByRole('button', { name: 'Add to cart', description: 'Not available in this colour' })).toBeTruthy()
  })

  it('cannot add a sold-out pair, and says so', async () => {
    const onAdd = vi.fn()
    const { user } = renderWithSatin(<ProductCard product={hoodie} selected={{ colorId: 'black', sizeId: 'xl' }} onAdd={onAdd} />)
    expect(screen.getByRole('button', { name: 'Add to cart', description: 'Sold out' })).toBeTruthy()
    await user.click(add())
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('shows the sale price, the compare-at price and Sale', () => {
    renderWithSatin(<ProductCard product={hoodie} defaultSelected={{ colorId: 'forest' }} />)
    const price = document.querySelector('[data-slot="product-price"]')!
    expect(price.getAttribute('data-sale')).toBe('true')
    expect(price.textContent).toContain('€59')
    expect(price.querySelector('s')!.textContent).toBe('€79')
    expect(price.textContent).toContain('was €79')
    expect(within(price as HTMLElement).getByText('Sale')).toBeTruthy()
  })

  it('adds the variant with its quantity', async () => {
    const onAdd = vi.fn()
    const { user } = renderWithSatin(
      <ProductCard product={hoodie} defaultSelected={{ colorId: 'black', sizeId: 'm' }} showQuantity defaultQuantity={2} onAdd={onAdd} />,
    )
    expect(screen.getByText('Only 3 left')).toBeTruthy()
    expect(screen.getByRole('spinbutton', { name: 'Quantity' })).toBeTruthy()
    await user.click(add())
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ id: 'black-m' }), 2)
  })

  it('goes back to idle and shows the reason when adding fails', async () => {
    const onAdd = vi.fn(() => Promise.reject(new Error('offline')))
    const { user } = renderWithSatin(<ProductCard product={hoodie} defaultSelected={{ colorId: 'black', sizeId: 'l' }} onAdd={onAdd} />)
    await user.click(add())
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe("Couldn't add to cart"))
    expect(add().getAttribute('data-state')).toBe('idle')
    // A new choice clears it.
    await user.click(screen.getByRole('radio', { name: 'S' }))
    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('opens Quick view with the same pickers on the same state, and gives focus back', async () => {
    const onQuickView = vi.fn()
    const onSelect = vi.fn()
    const { user } = renderWithSatin(<ProductCard product={hoodie} quickView onQuickView={onQuickView} onSelect={onSelect} />)
    const button = screen.getByRole('button', { name: 'Quick view' })
    await user.click(button)
    expect(onQuickView).toHaveBeenCalledTimes(1)
    const dialog = screen.getByRole('dialog', { name: 'Hoodie' })
    expect(within(dialog).getByRole('radio', { name: 'Black' }).getAttribute('aria-checked')).toBe('true')
    await user.click(within(dialog).getByRole('radio', { name: 'Ecru' }))
    await user.click(within(dialog).getByRole('radio', { name: 'M' }))
    expect(onSelect).toHaveBeenLastCalledWith({ colorId: 'ecru', sizeId: 'm', variantId: 'ecru-m' }, expect.objectContaining({ id: 'ecru-m' }))
    expect(within(dialog).getByRole('img', { name: 'Hoodie, Ecru' })).toBeTruthy()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(button)
    // The card shows what was chosen in the dialog.
    expect(screen.getByRole('radio', { name: 'Ecru' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'M' }).getAttribute('aria-checked')).toBe('true')
  })

  it('announces a price change once, politely, and not on the first render', async () => {
    const { user } = renderWithSatin(<ProductCard product={hoodie} />)
    expect(live()).toEqual([''])
    await user.click(screen.getByRole('radio', { name: 'Forest' }))
    expect(live()).toEqual(['€59, was €79'])
    // The same price again says nothing new.
    await user.click(screen.getByRole('radio', { name: 'S' }))
    expect(live()).toEqual(['€59, was €79'])
  })

  it('keeps the old image until the new one loads, then fades it in, but not under reduced motion', async () => {
    const box = () => document.querySelector('[data-slot="product-card-image"]')!
    const first = renderWithSatin(<ProductCard product={hoodie} />)
    await first.user.click(screen.getByRole('radio', { name: 'Ecru' }))
    // Not loaded yet: the old image stays and the new one waits, unseen, without fading.
    expect(box().querySelectorAll('img')).toHaveLength(2)
    const next = box().querySelector('img[data-pending]')!
    expect(next.getAttribute('src')).toBe('/ecru.svg')
    expect(box().querySelector('img[data-enter]')).toBeNull()
    fireEvent.load(next)
    expect(box().querySelector('img[data-enter]')).toBe(next)
    expect(box().querySelectorAll('img')).toHaveLength(2)
    // jsdom has no AnimationEvent, so React listens for the prefixed name.
    fireEvent(next, new Event('AnimationEvent' in window ? 'animationend' : 'webkitAnimationEnd', { bubbles: true }))
    expect(box().querySelectorAll('img')).toHaveLength(1)
    expect(box().querySelector('img')!.getAttribute('src')).toBe('/ecru.svg')
    first.unmount()

    setReducedMotion(true)
    const { user } = renderWithSatin(<ProductCard product={hoodie} />)
    await user.click(screen.getByRole('radio', { name: 'Ecru' }))
    expect(box().querySelectorAll('img')).toHaveLength(1)
    expect(box().querySelector('img[data-enter]')).toBeNull()
  })

  it('drops the old image when the new one fails to load', async () => {
    const box = () => document.querySelector('[data-slot="product-card-image"]')!
    const { user } = renderWithSatin(<ProductCard product={hoodie} />)
    await user.click(screen.getByRole('radio', { name: 'Ecru' }))
    fireEvent.error(box().querySelector('img[data-pending]')!)
    expect(box().querySelectorAll('img')).toHaveLength(1)
    expect(box().querySelector('img[data-pending], img[data-enter]')).toBeNull()
  })

  it('fades a cached image in without waiting for a load event, and swaps one that already failed', async () => {
    const box = () => document.querySelector('[data-slot="product-card-image"]')!
    const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true)
    const width = vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(400)
    try {
      const first = renderWithSatin(<ProductCard product={hoodie} />)
      await first.user.click(screen.getByRole('radio', { name: 'Ecru' }))
      const next = box().querySelector('img[data-enter]')!
      expect(next.getAttribute('src')).toBe('/ecru.svg')
      expect(box().querySelectorAll('img')).toHaveLength(2)
      fireEvent(next, new Event('AnimationEvent' in window ? 'animationend' : 'webkitAnimationEnd', { bubbles: true }))
      expect(box().querySelectorAll('img')).toHaveLength(1)
      first.unmount()

      width.mockReturnValue(0)
      const { user } = renderWithSatin(<ProductCard product={hoodie} />)
      await user.click(screen.getByRole('radio', { name: 'Ecru' }))
      expect(box().querySelectorAll('img')).toHaveLength(1)
      expect(box().querySelector('img[data-pending], img[data-enter]')).toBeNull()
    } finally {
      complete.mockRestore()
      width.mockRestore()
    }
  })

  it('starts again from the first colour with stock when the product changes', async () => {
    const tee: Product = {
      id: 'tee',
      title: 'Tee',
      image: '/tee.svg',
      currency: 'EUR',
      colors: [
        { id: 'white', label: 'White', value: '#fff' },
        { id: 'navy', label: 'Navy', value: '#123' },
      ],
      sizes: [{ id: 's', label: 'S' }],
      variants: [
        { id: 'white-s', colorId: 'white', sizeId: 's', stock: 0, price: 20 },
        { id: 'navy-s', colorId: 'navy', sizeId: 's', stock: 4, price: 20 },
      ],
    }
    const { user, rerender } = renderWithSatin(<ProductCard product={hoodie} />)
    await user.click(screen.getByRole('radio', { name: 'Ecru' }))
    await user.click(screen.getByRole('radio', { name: 'M' }))
    rerender(<ProductCard product={tee} />)
    expect(screen.getByRole('radio', { name: 'Navy' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'S' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByText('Choose a size')).toBeTruthy()
  })

  it('says sold out, not "not available in this colour", for a size without a variant on a product without colours', () => {
    const socks: Product = {
      id: 'socks',
      title: 'Socks',
      image: '/socks.svg',
      currency: 'EUR',
      sizes: [
        { id: 's', label: 'S' },
        { id: 'm', label: 'M' },
      ],
      variants: [{ id: 'socks-s', sizeId: 's', stock: 9, price: 9 }],
    }
    renderWithSatin(<ProductCard product={socks} defaultSelected={{ sizeId: 'm' }} />)
    expect(screen.getByRole('radio', { name: 'M, sold out' })).toBeTruthy()
    expect(screen.queryByText('Not available in this colour')).toBeNull()
    expect(screen.getByRole('button', { name: 'Add to cart', description: 'Sold out' })).toBeTruthy()
  })

  it('keeps an open Quick view open while the card loads', async () => {
    const { user, rerender } = renderWithSatin(<ProductCard product={hoodie} quickView showQuantity />)
    await user.click(screen.getByRole('button', { name: 'Quick view' }))
    const dialog = screen.getByRole('dialog', { name: 'Hoodie' })
    await user.click(within(dialog).getByRole('radio', { name: 'M, only 3 left' }))
    rerender(<ProductCard product={hoodie} quickView showQuantity loading />)
    expect(screen.getByRole('dialog', { name: 'Hoodie' })).toBe(dialog)
    expect(within(dialog).getByRole('radio', { name: 'M, only 3 left' }).getAttribute('aria-checked')).toBe('true')
    rerender(<ProductCard product={hoodie} quickView showQuantity />)
    expect(screen.getByRole('dialog', { name: 'Hoodie' })).toBe(dialog)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Quick view' }))
  })

  it('says a price chosen in Quick view once, in the dialog, not on the card too', async () => {
    const { user } = renderWithSatin(<ProductCard product={hoodie} quickView />)
    await user.click(screen.getByRole('button', { name: 'Quick view' }))
    const dialog = screen.getByRole('dialog', { name: 'Hoodie' })
    await user.click(within(dialog).getByRole('radio', { name: 'Forest' }))
    expect(live().filter((t) => t === '€59, was €79')).toHaveLength(1)
    expect(within(dialog).getByText('€59, was €79', { selector: '[data-slot="product-card-live"]' })).toBeTruthy()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    // Closed: the card doesn't say it again.
    expect(live()).toEqual([''])
  })

  it('leaves sizes and Add out of a compact card and offers Choose options', async () => {
    const onQuickView = vi.fn()
    const { user } = renderWithSatin(<ProductCard product={hoodie} size="compact" onQuickView={onQuickView} />)
    expect(screen.queryByRole('radiogroup', { name: 'Size' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Add to cart' })).toBeNull()
    expect(colours()).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Choose options' }))
    expect(onQuickView).toHaveBeenCalledTimes(1)
  })

  it('has no Choose options button on a compact card with nothing to open', () => {
    renderWithSatin(<ProductCard product={hoodie} size="compact" />)
    expect(screen.queryByRole('button', { name: 'Choose options' })).toBeNull()
  })

  it('shows Sold out on a compact card with nothing left', () => {
    const product = { ...hoodie, variants: variants.map((v) => ({ ...v, stock: 0 })) }
    renderWithSatin(<ProductCard product={product} size="compact" />)
    expect(screen.getByText('Sold out')).toBeTruthy()
  })

  it('is busy while loading', () => {
    renderWithSatin(<ProductCard product={hoodie} loading />)
    const root = screen.getByRole('group', { name: 'Hoodie Loading' })
    expect(root.getAttribute('aria-busy')).toBe('true')
    expect(root.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(3)
    expect(screen.queryByRole('radiogroup')).toBeNull()
  })

  it('disables every control when disabled', () => {
    renderWithSatin(<ProductCard product={hoodie} disabled quickView />)
    expect(screen.getByRole('group', { name: 'Hoodie' }).getAttribute('aria-disabled')).toBe('true')
    expect((screen.getByRole('radio', { name: 'Black' }) as HTMLButtonElement).disabled).toBe(true)
    expect((add() as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Quick view' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('links the title with href', () => {
    renderWithSatin(<ProductCard product={{ ...hoodie, href: '/hoodie' }} />)
    expect(screen.getByRole('link', { name: 'Hoodie' }).getAttribute('href')).toBe('/hoodie')
  })

  it('moves the other way right to left', async () => {
    const onSelect = vi.fn()
    const { user } = renderWithSatin(<ProductCard product={hoodie} onSelect={onSelect} />, { dir: 'rtl' })
    await user.tab()
    await arrow(user, 'ArrowLeft')
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ colorId: 'ecru' }), null)
  })

  it('says its words through SatinLabels', () => {
    renderWithSatin(<ProductCard product={hoodie} />, {
      labels: { productColour: 'Kolor', productSize: 'Rozmiar', productAddToCart: 'Do koszyka', productOptionSoldOut: (o) => `${o}, wyprzedane` },
    })
    expect(screen.getByRole('radiogroup', { name: 'Kolor' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'XL, wyprzedane' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Do koszyka' })).toBeTruthy()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(
      <>
        <ProductCard product={{ ...hoodie, href: '/hoodie' }} defaultSelected={{ colorId: 'forest', sizeId: 'm' }} quickView showQuantity />
        <ProductCard product={hoodie} size="compact" quickView />
        <ProductCard product={hoodie} loading />
      </>,
      { theme },
    )
    await expectNoAxeViolations()
  })

  it.each(['light', 'dark'] as const)('has no axe violations with Quick view open in %s', async (theme) => {
    const { user } = renderWithSatin(<ProductCard product={hoodie} quickView />, { theme })
    await user.click(screen.getByRole('button', { name: 'Quick view' }))
    await expectNoAxeViolations()
  })
})

describe('parts', () => {
  it('ProductPrice shows a plain price without Sale', () => {
    renderWithSatin(<ProductPrice price={49.5} currency="USD" />)
    expect(document.querySelector('[data-slot="product-price"]')!.textContent).toBe('$49.50')
    expect(screen.queryByText('Sale')).toBeNull()
  })

  it('ColorSwatches and SizePicker work on their own', async () => {
    const onColour = vi.fn()
    const onSize = vi.fn()
    const { user } = renderWithSatin(
      <>
        <ColorSwatches colors={hoodie.colors!} defaultValue="black" soldOut={['forest']} onValueChange={onColour} />
        <SizePicker sizes={[{ id: 's', label: 'S', stock: 2 }, { id: 'm', label: 'M', stock: 0 }]} onValueChange={onSize} />
      </>,
    )
    await user.click(screen.getByRole('radio', { name: 'Forest, sold out' }))
    expect(onColour).not.toHaveBeenCalled()
    await user.click(screen.getByRole('radio', { name: 'Ecru' }))
    expect(onColour).toHaveBeenCalledWith('ecru')
    expect(screen.getByRole('radio', { name: 'Ecru' }).getAttribute('aria-checked')).toBe('true')
    await user.click(screen.getByRole('radio', { name: 'M, sold out' }))
    expect(onSize).not.toHaveBeenCalled()
    await user.click(screen.getByRole('radio', { name: 'S, only 2 left' }))
    expect(onSize).toHaveBeenCalledWith('s')
  })
})
