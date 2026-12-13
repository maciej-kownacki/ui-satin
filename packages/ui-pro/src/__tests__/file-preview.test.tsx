import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Attachment, AttachmentGroup } from '@uisatin/ui/attachment'
import { FilePreview, type FilePreviewFile, type FilePreviewProps } from '../components/file-preview'

const FILES: FilePreviewFile[] = [
  { id: 'shot', name: 'Checkout — desktop.png', kind: 'image', size: 1258291, src: '/files/shot.svg', alt: 'The checkout page on desktop' },
  { id: 'brief', name: 'Brief — Q1 launch.pdf', kind: 'document', size: 2516582, pages: ['/files/p1.svg', '/files/p2.svg', '/files/p3.svg'], url: '/files/brief.pdf' },
  { id: 'slide', name: 'Launch slide.jpg', kind: 'image', size: 845000, src: '/files/slide.svg' },
  { id: 'export', name: 'export-2026-11.csv', kind: 'other', size: 48200, url: '/files/export.csv' },
]

/** The app's side: an attachment strip that opens the preview at the file clicked. */
function Harness({ startOpen = false, startIndex = 0, onIndexChange, ...props }: Partial<FilePreviewProps> & { startOpen?: boolean; startIndex?: number }) {
  const [open, setOpen] = React.useState(startOpen)
  const [index, setIndex] = React.useState(startIndex)
  return (
    <>
      <AttachmentGroup>
        {FILES.map((f, i) => (
          <Attachment
            key={f.id}
            name={f.name}
            meta="File"
            onOpen={() => {
              setIndex(i)
              setOpen(true)
            }}
          />
        ))}
      </AttachmentGroup>
      <FilePreview
        files={FILES}
        open={open}
        onOpenChange={setOpen}
        index={index}
        onIndexChange={(i) => {
          setIndex(i)
          onIndexChange?.(i)
        }}
        {...props}
      />
    </>
  )
}

/** jsdom never loads pictures: give one its natural size and fire `load`. */
function load(img: HTMLElement, w = 800, h = 600) {
  Object.defineProperty(img, 'naturalWidth', { value: w, configurable: true })
  Object.defineProperty(img, 'naturalHeight', { value: h, configurable: true })
  fireEvent.load(img)
}

const status = () => screen.getByRole('status').textContent
const percent = () => within(screen.getByRole('group', { name: 'Zoom' })).getByText(/%$/).textContent
const region = (name: string) => screen.getByRole('region', { name: `Preview of ${name}` })

describe('FilePreview', () => {
  it('opens from an attachment, names itself by the file, and gives focus back on Escape', async () => {
    const { user } = renderWithSatin(<Harness />)
    const opener = screen.getByRole('button', { name: /Brief — Q1 launch\.pdf/ })
    await user.click(opener)
    const dialog = screen.getByRole('dialog', { name: 'Brief — Q1 launch.pdf' })
    expect(dialog.getAttribute('data-slot')).toBe('file-preview')
    expect(status()).toBe('2 of 4, Brief — Q1 launch.pdf')
    expect(screen.getByText('2 of 4')).toBeTruthy()
    expect(screen.getByText('PDF · 2.4 MB')).toBeTruthy()
    // Focus lands on the preview itself, not on a button (no tooltip pops up).
    expect(document.activeElement).toBe(region('Brief — Q1 launch.pdf'))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(opener)
  })

  it('gives focus back after Close too', async () => {
    const { user } = renderWithSatin(<Harness />)
    const opener = screen.getByRole('button', { name: /Launch slide\.jpg/ })
    await user.click(opener)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(opener)
  })

  it('over the viewport locks the page while open and frees it after Close', async () => {
    const { user } = renderWithSatin(<Harness />)
    await user.click(screen.getByRole('button', { name: /Launch slide\.jpg/ }))
    expect(document.body.hasAttribute('data-scroll-locked')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.body.hasAttribute('data-scroll-locked')).toBe(false)
    expect(document.body.style.pointerEvents).toBe('')
  })

  it('inside a container never locks the page: it scrolls and takes clicks, and the preview stays open', async () => {
    const box = document.createElement('div')
    document.body.append(box)
    const { user } = renderWithSatin(
      <>
        <Harness container={box} />
        <button type="button">Elsewhere</button>
      </>,
    )
    await user.click(screen.getByRole('button', { name: /Launch slide\.jpg/ }))
    const dialog = screen.getByRole('dialog')
    expect(box.contains(dialog)).toBe(true)
    expect(document.body.hasAttribute('data-scroll-locked')).toBe(false)
    expect(document.body.style.pointerEvents).toBe('')
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.getByRole('dialog')).toBe(dialog)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    box.remove()
  })

  it('moves between files with ← and →, and stops at the ends', async () => {
    const onIndexChange = vi.fn()
    const { user } = renderWithSatin(<Harness startOpen onIndexChange={onIndexChange} />)
    const previous = screen.getByRole('button', { name: 'Previous file' })
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    await user.keyboard('{ArrowLeft}')
    expect(onIndexChange).not.toHaveBeenCalled()
    expect(status()).toBe('1 of 4, Checkout — desktop.png')

    await user.keyboard('{ArrowRight}')
    expect(onIndexChange).toHaveBeenLastCalledWith(1)
    expect(screen.getByRole('dialog', { name: 'Brief — Q1 launch.pdf' })).toBeTruthy()
    expect(previous.getAttribute('aria-disabled')).toBeNull()

    const nextButton = screen.getByRole('button', { name: 'Next file' })
    await user.click(nextButton)
    await user.click(nextButton)
    expect(status()).toBe('4 of 4, export-2026-11.csv')
    expect(nextButton.getAttribute('aria-disabled')).toBe('true')
    await user.click(nextButton)
    await user.keyboard('{ArrowRight}')
    expect(status()).toBe('4 of 4, export-2026-11.csv')
    expect(onIndexChange).toHaveBeenCalledTimes(3)

    await user.keyboard('{ArrowLeft}')
    expect(status()).toBe('3 of 4, Launch slide.jpg')
  })

  it('swaps ← and → right to left', async () => {
    const { user } = renderWithSatin(<Harness startOpen startIndex={1} />, { dir: 'rtl' })
    await user.keyboard('{ArrowLeft}')
    expect(status()).toBe('3 of 4, Launch slide.jpg')
  })

  it('zooms with the buttons and the keys, from 25 to 400%, and fits again', async () => {
    const { user } = renderWithSatin(<Harness startOpen />)
    // A Spinner stands in while the picture loads.
    expect(region('Checkout — desktop.png').getAttribute('aria-busy')).toBe('true')
    load(screen.getByRole('img', { name: 'The checkout page on desktop' }))
    expect(region('Checkout — desktop.png').getAttribute('aria-busy')).toBeNull()
    const fit = screen.getByRole('button', { name: 'Fit' })
    expect(percent()).toBe('100%')
    expect(fit.getAttribute('aria-pressed')).toBe('true')

    await user.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(percent()).toBe('125%')
    expect(fit.getAttribute('aria-pressed')).toBe('false')
    await user.keyboard('+')
    expect(percent()).toBe('150%')
    await user.keyboard('=')
    expect(percent()).toBe('200%')
    await user.keyboard('-')
    expect(percent()).toBe('150%')
    await user.click(screen.getByRole('button', { name: 'Zoom out' }))
    expect(percent()).toBe('125%')
    await user.keyboard('0')
    expect(percent()).toBe('100%')
    expect(fit.getAttribute('aria-pressed')).toBe('true')

    for (let i = 0; i < 8; i++) await user.keyboard('+')
    expect(percent()).toBe('400%')
    const zoomIn = screen.getByRole('button', { name: 'Zoom in' })
    expect(zoomIn.getAttribute('aria-disabled')).toBe('true')
    await user.click(zoomIn)
    expect(percent()).toBe('400%')

    for (let i = 0; i < 12; i++) await user.keyboard('-')
    expect(percent()).toBe('25%')
    expect(screen.getByRole('button', { name: 'Zoom out' }).getAttribute('aria-disabled')).toBe('true')

    await user.click(fit)
    expect(percent()).toBe('100%')
  })

  it('opens the next file fitted again', async () => {
    const { user } = renderWithSatin(<Harness startOpen startIndex={2} />)
    load(screen.getByRole('img', { name: 'Launch slide.jpg' }))
    await user.keyboard('++')
    expect(percent()).toBe('150%')
    // Zoomed past the view, ← pans; Previous switches.
    await user.click(screen.getByRole('button', { name: 'Previous file' }))
    load(screen.getByRole('img', { name: 'Brief — Q1 launch.pdf, Page 1' }))
    expect(percent()).toBe('100%')
  })

  it('zooms with the wheel only while Ctrl or ⌘ is held', () => {
    renderWithSatin(<Harness startOpen />)
    load(screen.getByRole('img', { name: 'The checkout page on desktop' }))
    const box = region('Checkout — desktop.png')
    fireEvent.wheel(box, { deltaY: -100 })
    expect(percent()).toBe('100%')
    const event = new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true })
    act(() => {
      box.dispatchEvent(event)
    })
    expect(event.defaultPrevented).toBe(true)
    expect(Number.parseInt(percent()!)).toBeGreaterThan(100)
    const before = Number.parseInt(percent()!)
    fireEvent.wheel(box, { deltaY: 200, metaKey: true })
    expect(Number.parseInt(percent()!)).toBeLessThan(before)
  })

  it('stacks a document\'s pages and follows the page in view', async () => {
    const { user } = renderWithSatin(<Harness startOpen startIndex={1} />)
    const pages = [1, 2, 3].map((n) => screen.getByRole('img', { name: `Brief — Q1 launch.pdf, Page ${n}` }))
    // The pager shows once the first page has a size.
    expect(screen.queryByText('Page 1 of 3')).toBeNull()
    load(pages[0], 816, 1056)
    expect(screen.getByText('Page 1 of 3')).toBeTruthy()

    const box = region('Brief — Q1 launch.pdf')
    Object.defineProperty(box, 'clientHeight', { value: 800, configurable: true })
    pages.forEach((p, i) => {
      p.getBoundingClientRect = () => ({ top: [-900, 100, 1100][i], left: 0, width: 816, height: 1056, right: 816, bottom: 0, x: 0, y: 0, toJSON() {} }) as DOMRect
    })
    fireEvent.scroll(box)
    expect(screen.getByText('Page 2 of 3')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Next section' }))
    expect(screen.getByText('Page 3 of 3')).toBeTruthy()
    // aria-disabled at the end, so focus stays on the button that got there.
    const nextSection = screen.getByRole('button', { name: 'Next section' })
    expect(nextSection.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(nextSection)
  })

  it('shows a card with Download for a type it cannot preview', async () => {
    const onDownload = vi.fn()
    const { user } = renderWithSatin(<Harness startOpen startIndex={3} onDownload={onDownload} />)
    expect(screen.getByText('No preview for CSV files')).toBeTruthy()
    // In the top bar and on the card.
    expect(screen.getAllByText('CSV · 47 KB')).toHaveLength(2)
    expect(screen.queryByRole('group', { name: 'Zoom' })).toBeNull()
    const downloads = screen.getAllByRole('button', { name: 'Download' })
    expect(downloads).toHaveLength(2)
    await user.click(downloads[1])
    expect(onDownload).toHaveBeenCalledWith(FILES[3])
  })

  it('downloads from the top bar', async () => {
    const onDownload = vi.fn()
    const { user } = renderWithSatin(<Harness startOpen onDownload={onDownload} />)
    await user.click(screen.getByRole('button', { name: 'Download' }))
    expect(onDownload).toHaveBeenCalledWith(FILES[0])
  })

  it('downloads url through a link in a new tab without onDownload, so another origin never navigates the app', async () => {
    const clicked: HTMLAnchorElement[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this)
    })
    const { user } = renderWithSatin(<Harness startOpen startIndex={1} />)
    await user.click(screen.getByRole('button', { name: 'Download' }))
    expect(clicked).toHaveLength(1)
    expect(clicked[0].getAttribute('href')).toBe('/files/brief.pdf')
    expect(clicked[0].download).toBe('Brief — Q1 launch.pdf')
    expect(clicked[0].target).toBe('_blank')
    expect(clicked[0].rel).toBe('noopener')
    vi.restoreAllMocks()
  })

  it('reads the zoom out after a button or a key, not the wheel, from the one status region', async () => {
    const { user } = renderWithSatin(<Harness startOpen />)
    load(screen.getByRole('img', { name: 'The checkout page on desktop' }))
    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(document.querySelectorAll('[aria-live]').length).toBe(0)
    await user.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(status()).toBe('125%')
    await user.keyboard('+')
    expect(status()).toBe('150%')
    // The wheel zooms without a word.
    fireEvent.wheel(region('Checkout — desktop.png'), { deltaY: -100, ctrlKey: true })
    expect(percent()).not.toBe('150%')
    expect(status()).toBe('150%')
    // Fit twice: the same words, read again in a new node.
    await user.keyboard('0')
    expect(status()).toBe('100%')
    const first = screen.getByRole('status').firstElementChild
    await user.keyboard('0')
    expect(status()).toBe('100%')
    expect(screen.getByRole('status').firstElementChild).not.toBe(first)
    // Another file is read out by name.
    await user.click(screen.getByRole('button', { name: 'Next file' }))
    expect(status()).toBe('2 of 4, Brief — Q1 launch.pdf')
  })

  it('focuses the preview without scrolling its container', async () => {
    const calls: [Element, FocusOptions | undefined][] = []
    const focus = HTMLElement.prototype.focus
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, options?: FocusOptions) {
      calls.push([this, options])
      focus.call(this, options)
    })
    const { user } = renderWithSatin(<Harness />)
    await user.click(screen.getByRole('button', { name: /Launch slide\.jpg/ }))
    const box = region('Launch slide.jpg')
    expect(document.activeElement).toBe(box)
    const onBox = calls.filter(([el]) => el === box)
    expect(onBox.length).toBeGreaterThan(0)
    expect(onBox.every(([, o]) => o?.preventScroll === true)).toBe(true)
    vi.restoreAllMocks()
  })

  it('covers the page with a solid scrim', () => {
    renderWithSatin(<Harness startOpen />)
    const overlay = document.querySelector('[data-slot="file-preview-overlay"]')!
    expect(overlay.className).toMatch(/(^|\s)bg-bg-canvas(\s|$)/)
  })

  describe('layout by width', () => {
    afterEach(() => vi.restoreAllMocks())
    const size = (w: number, h: number) => {
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(w)
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(h)
    }

    it('fits a picture clear of Previous and Next', () => {
      size(1000, 800)
      const { unmount } = renderWithSatin(<Harness startOpen />)
      load(screen.getByRole('img', { name: 'The checkout page on desktop' }), 1000, 600)
      // 64px a side with the side buttons: (1000 − 128) / 1000.
      expect(percent()).toBe('87%')
      unmount()
      renderWithSatin(<FilePreview files={[FILES[0]]} defaultOpen />)
      load(screen.getByRole('img', { name: 'The checkout page on desktop' }), 1000, 600)
      // Alone, 24px a side: (1000 − 48) / 1000.
      expect(percent()).toBe('95%')
    })

    it('moves Previous, Next and the counter to a row under the picture below 480px, so the fit needs no side room', () => {
      size(360, 600)
      renderWithSatin(<Harness startOpen />)
      const nav = document.querySelector<HTMLElement>('[data-slot="file-preview-nav"]')!
      expect(nav).toBeTruthy()
      expect(within(nav).getByRole('button', { name: 'Previous file' })).toBeTruthy()
      expect(within(nav).getByText('1 of 4')).toBeTruthy()
      expect(within(nav).getByRole('button', { name: 'Next file' })).toBeTruthy()
      // Only there: none left over the picture, and the meta line is the type and size alone.
      expect(screen.getAllByRole('button', { name: /^(Previous|Next) file$/ })).toHaveLength(2)
      expect(screen.getByText('PNG · 1.2 MB')).toBeTruthy()
      load(screen.getByRole('img', { name: 'The checkout page on desktop' }), 1000, 600)
      // 24px a side, as for one file: (360 − 48) / 1000.
      expect(percent()).toBe('31%')
    })

    it('fits a large picture below the 25% minimum, and − stops at that fit', async () => {
      size(261, 600)
      const { user } = renderWithSatin(<Harness startOpen />)
      load(screen.getByRole('img', { name: 'The checkout page on desktop' }), 1440, 900)
      // (261 − 48) / 1440 = 14.8%: the whole picture shows, not 25% and cropped.
      expect(percent()).toBe('15%')
      const fit = screen.getByRole('button', { name: 'Fit' })
      const zoomOut = screen.getByRole('button', { name: 'Zoom out' })
      expect(fit.getAttribute('aria-pressed')).toBe('true')
      expect(zoomOut.getAttribute('aria-disabled')).toBe('true')

      await user.keyboard('+')
      expect(percent()).toBe('25%')
      expect(zoomOut.getAttribute('aria-disabled')).toBeNull()
      await user.keyboard('+')
      expect(percent()).toBe('33%')
      // Back down: 25%, then the fit, and no lower by the keys, the button or the wheel.
      await user.keyboard('-')
      expect(percent()).toBe('25%')
      await user.click(zoomOut)
      expect(percent()).toBe('15%')
      expect(fit.getAttribute('aria-pressed')).toBe('true')
      await user.keyboard('-')
      await user.click(zoomOut)
      fireEvent.wheel(region('Checkout — desktop.png'), { deltaY: 400, ctrlKey: true })
      expect(percent()).toBe('15%')
    })
  })

  it('shows the card when a picture fails to load', () => {
    renderWithSatin(<Harness startOpen startIndex={2} />)
    fireEvent.error(screen.getByRole('img', { name: 'Launch slide.jpg' }))
    expect(screen.getByText('The preview didn’t load')).toBeTruthy()
  })

  it('says its words through labels', () => {
    renderWithSatin(<Harness startOpen startIndex={3} />, {
      labels: {
        filePreviewStatus: (i, n, name) => `${i} z ${n}, ${name}`,
        filePreviewCount: (i, n) => `${i} z ${n}`,
        filePreviewUnavailable: (type) => `Brak podglądu plików ${type}`,
        filePreviewNext: 'Następny plik',
        filePreviewDownload: 'Pobierz',
      },
    })
    expect(status()).toBe('4 z 4, export-2026-11.csv')
    expect(screen.getByText('4 z 4')).toBeTruthy()
    expect(screen.getByText('Brak podglądu plików CSV')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Następny plik' })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Pobierz' })).toHaveLength(2)
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<Harness startOpen startIndex={1} />, { theme })
    load(screen.getByRole('img', { name: 'Brief — Q1 launch.pdf, Page 1' }), 816, 1056)
    await expectNoAxeViolations()
  })

  it.each(['light', 'dark'] as const)('has no axe violations on the fallback card in %s', async (theme) => {
    renderWithSatin(<Harness startOpen startIndex={3} />, { theme })
    await expectNoAxeViolations()
  })
})
