'use client'

import * as React from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { Download, MediaImage, Minus, NavArrowLeft, NavArrowRight, Plus } from 'iconoir-react'
import { AttachmentPreviewPager } from '@uisatin/ui/attachment'
import { Button } from '@uisatin/ui/button'
import { CloseIcon } from '@uisatin/ui/dialog'
import { fileIconFor, formatBytes } from '@uisatin/ui/file-upload'
import { KbdArrowLeft, KbdArrowRight } from '@uisatin/ui/kbd'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { Spinner } from '@uisatin/ui/spinner'
import { Tooltip } from '@uisatin/ui/tooltip'

/**
 * File preview: the attachment someone clicked, opened in place over the page, to look at it
 * closely, flip to the next one and download it, without leaving the ticket or the message.
 *
 * - A full-viewport modal Dialog on the dark canvas, solid, in Light too, so nothing of the page
 *   reads through (the previewer is a dark surface in both themes, so its words and icons use
 *   the dark tokens).
 * - Top bar: the type icon, the name (truncated; it names the dialog), "PNG · 1.2 MB", "2 of 4",
 *   for images and documents a zoom group (−, the zoom in percent, +, Fit), Download and Close.
 *   Each button has a Tooltip with its key. Under 480px wide the zoom group hides.
 * - Previous and Next stand at the sides; at the ends they stay focusable with `aria-disabled`.
 *   Under 480px wide they leave the picture for a row under it, with "2 of 4" between them, so a
 *   fitted page keeps its width.
 *   ← and → switch files (except while a zoomed preview can still scroll sideways, where they
 *   pan); the new file fades in, opacity only. Escape closes, and focus goes back to the element
 *   that had it when the preview opened (the Attachment).
 * - `kind: 'image'` opens fitted to the screen (never above 100%), clear of Previous and Next. `kind: 'document'` stacks
 *   `pages` (each page as an image) to scroll through, fitted to the width, with a "Page 2 of 6"
 *   pager that follows the scroll. Zoom runs from 25 to 400%, or down to the fit when a large
 *   picture fits only below 25%: the buttons, + (or =), − and 0 (fit), and Ctrl or ⌘ with the
 *   wheel or a trackpad pinch. The preview is a focusable native scroll box sized to the zoom, so the arrow keys, touch and the wheel pan it; with a mouse it
 *   also pans by dragging. A zoom from a button eases in with a transform; keys and the wheel
 *   are instant.
 * - `kind: 'other'` shows a card with the icon, name, size, "No preview for CSV files" and
 *   Download. So does an image that fails to load.
 * - While a picture loads a Spinner stands in its place (over `thumbnail`, if given); the next
 *   and previous files load in the background.
 * - One polite status reads "2 of 4, Brief — Q1 launch.pdf" as files change, and the zoom after
 *   a button or a key (not the wheel, which would flood it).
 *
 * Download calls `onDownload(file)`, or without it downloads `url` (or an image's `src`) through
 * a link in a new tab: a browser ignores `download` across origins, and the tab keeps the app
 * where it is. To save a file from another origin under its name, fetch it in `onDownload`. With
 * neither, there is no Download. Pass `container` to open it inside a positioned element (the
 * docs stage) rather than the viewport; there it is non-modal by default (`modal`), so the page
 * around keeps scrolling. Every word is in SatinLabels. Other props, `ref`
 * included, go to the Radix Dialog content: the full-size panel.
 */

/** The words File preview says on its own. They join SatinLabels, so the app translates them there. */
export const filePreviewLabels = {
  /** In the top bar: "2 of 4". */
  filePreviewCount: (index: number, total: number): string => `${index} of ${total}`,
  /** Read out as the file changes: "2 of 4, Brief — Q1 launch.pdf". */
  filePreviewStatus: (index: number, total: number, name: string): string => `${index} of ${total}, ${name}`,
  filePreviewPrevious: 'Previous file',
  filePreviewNext: 'Next file',
  /** The zoom group's name. */
  filePreviewZoom: 'Zoom',
  filePreviewZoomIn: 'Zoom in',
  filePreviewZoomOut: 'Zoom out',
  /** The zoom, shown between − and +. */
  filePreviewPercent: (percent: number): string => `${percent}%`,
  /** The Fit button. */
  filePreviewFit: 'Fit',
  /** The Fit button's tooltip. */
  filePreviewFitTooltip: 'Fit to screen',
  filePreviewDownload: 'Download',
  /** The fallback card, for a type with no preview: "No preview for CSV files". */
  filePreviewUnavailable: (type: string): string => (type ? `No preview for ${type} files` : 'No preview for this file'),
  /** The fallback card, when a picture fails to load. */
  filePreviewFailed: 'The preview didn’t load',
}

type FilePreviewLabels = typeof filePreviewLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends FilePreviewLabels {}
}

export type FilePreviewKind = 'image' | 'document' | 'other'

export interface FilePreviewFile {
  id: string
  /** "Brief — Q1 launch.pdf". Names the dialog while it shows. */
  name: string
  kind: FilePreviewKind
  /** "image/png". */
  mimeType?: string
  /** The type shown in the top bar ("png" → "PNG"). Defaults to the name's extension. */
  extension?: string
  /** In bytes: "1.2 MB". */
  size?: number
  /** `image`: the picture. */
  src?: string
  /** `document`: each page as an image, in order. */
  pages?: string[]
  /** Shown under the Spinner while the picture loads. */
  thumbnail?: string
  /** What the picture shows, for screen readers. Defaults to the name; a document's pages read "Brief.pdf, Page 2". */
  alt?: string
  /** The original file, downloaded by Download when `onDownload` is left out. */
  url?: string
  /** The type icon. Defaults to an image mark for images, else the icon Free's FileUpload picks by name. */
  icon?: React.ReactNode
}

export interface FilePreviewProps
  extends Omit<React.ComponentProps<typeof DialogPrimitive.Content>, 'children' | 'asChild' | 'title' | 'onOpenAutoFocus' | 'onCloseAutoFocus'> {
  files: FilePreviewFile[]
  /** The file showing, from 0. */
  index?: number
  defaultIndex?: number
  onIndexChange?: (index: number) => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Download. Without it, Download fetches `url` (or an image's `src`). */
  onDownload?: (file: FilePreviewFile) => void
  /** Portal target. Defaults to `document.body`; inside it the preview fills that element. */
  container?: HTMLElement | null
  /**
   * Over the viewport the preview is modal: the page behind can't scroll or take focus. Inside a
   * `container` it defaults to non-modal, so the page around that element keeps scrolling and
   * clicking; X and Escape still close it.
   */
  modal?: boolean
}

const MIN = 0.25
const MAX = 4
const STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 3, 4]
/** Room around the picture, px a side. */
const PAD = 24
/** Room a side with Previous and Next: their 24px inset, 32px button and 8px clear. */
const SIDE = 64
/** Under this width (px) the zoom group hides, and Previous, Next and the counter move to a row under the picture. */
const NARROW = 480
const extOf = (file: FilePreviewFile) =>
  (file.extension ?? (file.name.includes('.') ? file.name.split('.').pop()! : '')).replace(/^\./, '').toUpperCase()
const firstSource = (file?: FilePreviewFile) => (file?.kind === 'image' ? file.src : file?.kind === 'document' ? file.pages?.[0] : undefined)
const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

type Size = { w: number; h: number }
type Zoom = number | 'fit'

function useControllable<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial)
  const current = value !== undefined ? value : inner
  const set = React.useCallback(
    (next: T) => {
      setInner(next)
      onChange?.(next)
    },
    [onChange],
  )
  return [current, set] as const
}

export function FilePreview({
  files,
  index: indexProp,
  defaultIndex = 0,
  onIndexChange,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  onDownload,
  container,
  modal = !container,
  className,
  onKeyDown,
  onInteractOutside,
  ref,
  ...props
}: FilePreviewProps) {
  const satinLabels = useSatinLabels()
  const labels = React.useMemo(() => ({ ...filePreviewLabels, ...satinLabels }), [satinLabels])
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange)
  const [rawIndex, setRawIndex] = useControllable(indexProp, defaultIndex, onIndexChange)
  const total = files.length
  const index = Math.min(Math.max(0, rawIndex), Math.max(0, total - 1))
  const file = files[index] as FilePreviewFile | undefined
  const zoomable = file?.kind === 'image' || file?.kind === 'document'

  const [content, setContent] = React.useState<HTMLDivElement | null>(null)
  const setRefs = React.useCallback(
    (el: HTMLDivElement | null) => {
      setContent(el)
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [ref],
  )
  const scrollerRef = React.useRef<HTMLDivElement>(null)
  const targetRef = React.useRef<HTMLDivElement>(null)

  // The element that had focus when the preview opened; it gets it back on close. Radix only
  // returns focus to its own Trigger, and an Attachment opens this from outside.
  const opener = React.useRef<HTMLElement | null>(null)
  const wasOpen = React.useRef(false)
  // One polite region: the file at first, then what changed. The counter key reads the same words again.
  const [message, setMessage] = React.useState({ text: '', n: 0 })
  const announce = (text: string) => setMessage((m) => ({ text, n: m.n + 1 }))
  React.useLayoutEffect(() => {
    if (open && !wasOpen.current) {
      opener.current = document.activeElement as HTMLElement | null
      setMessage({ text: '', n: 0 })
    }
    wasOpen.current = open
  }, [open])

  const [rtl, setRtl] = React.useState(false)
  React.useLayoutEffect(() => {
    if (content) setRtl(getComputedStyle(content).direction === 'rtl')
  }, [content])

  // Natural sizes by source, from the pictures on screen and the ones loaded ahead.
  const [natural, setNatural] = React.useState<Record<string, Size>>({})
  const [failed, setFailed] = React.useState<Record<string, true>>({})
  const remember = React.useCallback((src: string, w: number, h: number) => {
    if (w > 0 && h > 0) setNatural((n) => (n[src]?.w === w && n[src]?.h === h ? n : { ...n, [src]: { w, h } }))
  }, [])

  // Load the files either side.
  React.useEffect(() => {
    if (!open) return
    for (const i of [index - 1, index + 1]) {
      const src = firstSource(files[i])
      if (!src || natural[src]) continue
      const img = new Image()
      img.onload = () => remember(src, img.naturalWidth, img.naturalHeight)
      img.src = src
    }
    // `natural` left out on purpose: a picture loading must not start the neighbours again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, index, files, remember])

  // The viewport the picture fits into.
  const [viewport, setViewport] = React.useState<Size>({ w: 0, h: 0 })
  React.useLayoutEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    const measure = () => setViewport((v) => (v.w === el.clientWidth && v.h === el.clientHeight ? v : { w: el.clientWidth, h: el.clientHeight }))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [content, zoomable])

  // Zoom belongs to one file: another file opens fitted again.
  const [zoomState, setZoomState] = React.useState<{ id?: string; zoom: Zoom }>({ zoom: 'fit' })
  const zoom: Zoom = zoomState.id === file?.id ? zoomState.zoom : 'fit'
  const base = firstSource(file)
  const nat = base ? natural[base] : undefined
  const narrow = viewport.w > 0 && viewport.w < NARROW
  const fit = (() => {
    if (!nat || viewport.w <= 0) return 1
    // With Previous and Next at the sides, the fitted picture keeps clear of them (narrow, they sit below).
    const w = (viewport.w - (total > 1 && !narrow ? SIDE : PAD) * 2) / nat.w
    const h = file?.kind === 'image' ? (viewport.h - PAD * 2) / nat.h : Infinity
    // Fit always fits, below the 25% minimum too; a 1% floor keeps a tiny viewport from a zero scale.
    return Math.max(0.01, Math.min(1, w, h))
  })()
  // Zooming out stops at 25%, or at the fit when that is smaller.
  const low = Math.min(MIN, fit)
  const clamp = (n: number) => Math.min(MAX, Math.max(low, n))
  const scale = zoom === 'fit' ? fit : zoom
  const percent = Math.round(scale * 100)
  const canZoomIn = scale < MAX - 0.001
  const canZoomOut = scale > low + 0.001
  const pannableX = !!nat && nat.w * scale + PAD * 2 > viewport.w + 1

  // A zoom keeps the point under the pointer (or the middle of the view) where it was; the
  // scroll is set after the new size is laid out, and a zoom from a button eases in.
  const pending = React.useRef<{ x: number; y: number; px: number; py: number; ratio: number; animate: boolean } | null>(null)
  // `announce`: buttons and keys read the new zoom out; the wheel doesn't (it would flood the region).
  const applyZoom = (next: Zoom, opts: { at?: { x: number; y: number }; animate?: boolean; announce?: boolean } = {}) => {
    if (!file) return
    const nextScale = next === 'fit' ? fit : clamp(next)
    if (opts.announce) announce(labels.filePreviewPercent(Math.round(nextScale * 100)))
    const scroller = scrollerRef.current
    const target = targetRef.current
    if (scroller && target && nextScale !== scale) {
      const box = scroller.getBoundingClientRect()
      const r = target.getBoundingClientRect()
      const x = opts.at?.x ?? box.left + box.width / 2
      const y = opts.at?.y ?? box.top + box.height / 2
      pending.current = {
        x,
        y,
        px: r.width ? Math.min(1, Math.max(0, (x - r.left) / r.width)) : 0.5,
        py: r.height ? Math.min(1, Math.max(0, (y - r.top) / r.height)) : 0.5,
        ratio: scale / nextScale,
        animate: !!opts.animate && !reducedMotion(),
      }
    }
    // Zooming out to a fit under 25% lands on Fit itself, so the Fit button shows pressed.
    setZoomState({ id: file.id, zoom: next === 'fit' || (fit < MIN && nextScale <= fit + 0.001) ? 'fit' : nextScale })
  }
  React.useLayoutEffect(() => {
    const p = pending.current
    const scroller = scrollerRef.current
    const target = targetRef.current
    pending.current = null
    if (!p || !scroller || !target) return
    const r = target.getBoundingClientRect()
    scroller.scrollLeft += r.left + p.px * r.width - p.x
    scroller.scrollTop += r.top + p.py * r.height - p.y
    if (p.animate) {
      const origin = `${p.px * 100}% ${p.py * 100}%`
      target.animate([{ transform: `scale(${p.ratio})`, transformOrigin: origin }, { transform: 'none', transformOrigin: origin }], {
        duration: 200,
        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
      })
    }
  })
  const step = (dir: 1 | -1, opts?: { animate?: boolean; announce?: boolean }) => {
    const next = dir > 0 ? (STEPS.find((s) => s > scale + 0.001) ?? MAX) : ([...STEPS].reverse().find((s) => s < scale - 0.001 && s >= low) ?? low)
    applyZoom(next, opts)
  }

  // Ctrl or ⌘ with the wheel (and a trackpad pinch, which arrives as one) zooms at the pointer.
  // A non-passive listener, so the page zoom can be stopped; a plain wheel scrolls as usual.
  const wheel = React.useRef<(e: WheelEvent) => void>(() => {})
  wheel.current = (e) => {
    if (!(e.ctrlKey || e.metaKey) || !zoomable) return
    e.preventDefault()
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1)
    applyZoom(clamp(scale * Math.exp(-delta * 0.002)), { at: { x: e.clientX, y: e.clientY } })
  }
  // On the whole preview, top bar included, so the page never zooms behind it.
  React.useEffect(() => {
    if (!content) return
    const listener = (e: WheelEvent) => wheel.current(e)
    content.addEventListener('wheel', listener, { passive: false })
    return () => content.removeEventListener('wheel', listener)
  }, [content])

  // Dragging with the mouse pans a picture larger than the view; touch scrolls natively.
  const drag = React.useRef<{ x: number; y: number; left: number; top: number } | null>(null)

  // The document page in view, from the scroll position.
  const [pageState, setPageState] = React.useState<{ id?: string; page: number }>({ page: 1 })
  const page = pageState.id === file?.id ? pageState.page : 1
  const pageCount = file?.kind === 'document' ? (file.pages?.length ?? 0) : 0
  const onScroll = () => {
    const scroller = scrollerRef.current
    if (!scroller || !file || pageCount < 2) return
    const line = scroller.getBoundingClientRect().top + scroller.clientHeight * 0.4
    const pages = scroller.querySelectorAll<HTMLElement>('[data-file-preview-page]')
    let current = 1
    pages.forEach((el, i) => {
      if (el.getBoundingClientRect().top <= line) current = i + 1
    })
    if (current !== page) setPageState({ id: file.id, page: current })
  }
  const goToPage = (n: number) => {
    const scroller = scrollerRef.current
    const el = scroller?.querySelectorAll<HTMLElement>('[data-file-preview-page]')[n - 1]
    if (!scroller || !el || !file) return
    scroller.scrollTop += el.getBoundingClientRect().top - scroller.getBoundingClientRect().top - PAD
    setPageState({ id: file.id, page: n })
  }

  // A new file starts at the top-left, and focus that was on something now gone comes back in.
  React.useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (scroller) {
      scroller.scrollTop = 0
      scroller.scrollLeft = 0
    }
    if (content && (!document.activeElement || document.activeElement === document.body)) (scrollerRef.current ?? content).focus({ preventScroll: true })
  }, [file?.id, content])

  // Another file is read out; the first one is in the region from the start.
  const shownFile = React.useRef<string | undefined>(undefined)
  React.useEffect(() => {
    const id = open ? file?.id : undefined
    if (id && file && shownFile.current && shownFile.current !== id) announce(labels.filePreviewStatus(index + 1, total, file.name))
    shownFile.current = id
    // Only a new file (or opening) reads out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, file?.id])

  const go = (to: number) => {
    if (to < 0 || to >= total || to === index) return
    setRawIndex(to)
  }
  const prev = () => go(index - 1)
  const next = () => go(index + 1)

  const download = () => {
    if (!file) return
    if (onDownload) return onDownload(file)
    const href = file.url ?? file.src
    if (!href) return
    // `download` only holds on the same origin; elsewhere the link opens a new tab, not this one.
    const a = document.createElement('a')
    a.href = href
    a.download = file.name
    a.target = '_blank'
    a.rel = 'noopener'
    a.click()
  }
  const canDownload = !!file && (!!onDownload || !!file.url || !!file.src)

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e)
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      // A zoomed picture that can still scroll sideways takes the arrows to pan.
      if (pannableX && scrollerRef.current?.contains(e.target as Node)) return
      e.preventDefault()
      const forward = (e.key === 'ArrowRight') !== rtl
      if (forward) next()
      else prev()
      return
    }
    if (!zoomable) return
    if (e.key === '+' || e.key === '=') {
      e.preventDefault()
      step(1, { announce: true })
    } else if (e.key === '-' || e.key === '−') {
      e.preventDefault()
      step(-1, { announce: true })
    } else if (e.key === '0') {
      e.preventDefault()
      applyZoom('fit', { announce: true })
    }
  }

  const type = file ? extOf(file) : ''
  const count = total > 1 ? labels.filePreviewCount(index + 1, total) : ''
  const meta = file ? [type, file.size != null ? formatBytes(file.size) : ''].filter(Boolean).join(' · ') : ''
  const icon = file
    ? (file.icon ??
      (file.kind === 'image' ? <MediaImage aria-hidden className="size-icon-size text-text-muted [stroke-width:1.875]" /> : fileIconFor(file.name)))
    : null
  const position = container ? 'absolute' : 'fixed'
  const tip = { container: content, side: 'bottom' as const }
  // Previous or Next: at the picture's sides, or (narrow) in the row under it.
  const pager = (onClick: () => void, forward: boolean, className?: string) => {
    const label = forward ? labels.filePreviewNext : labels.filePreviewPrevious
    const end = forward !== rtl
    return (
      <Tooltip
        label={label}
        shortcut={[end ? <KbdArrowRight key="k" /> : <KbdArrowLeft key="k" />]}
        side={narrow ? 'top' : end ? 'left' : 'right'}
        container={content}
      >
        <Button
          variant="secondary"
          size="lg"
          shape="rounded"
          iconOnly
          aria-label={label}
          aria-disabled={forward ? index === total - 1 : index === 0}
          onClick={onClick}
          className={className}
        >
          {forward ? <NavArrowRight aria-hidden className="rtl:-scale-x-100" /> : <NavArrowLeft aria-hidden className="rtl:-scale-x-100" />}
        </Button>
      </Tooltip>
    )
  }

  const fallback = (failedToLoad: boolean) =>
    file && (
      <div className="flex w-[320px] max-w-full flex-col items-center gap-3 rounded-2xl border border-border-subtle bg-bg-card p-6 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl bg-component-file-icon-bg [&_svg]:size-5">{icon}</span>
        <div className="flex max-w-full min-w-0 flex-col">
          <p className="truncate text-sm font-medium text-text-default">{file.name}</p>
          {meta && <p className="text-xs text-text-muted">{meta}</p>}
        </div>
        <p className="text-body text-text-muted">{failedToLoad ? labels.filePreviewFailed : labels.filePreviewUnavailable(type)}</p>
        {canDownload && (
          <Button variant="secondary" onClick={download}>
            <Download aria-hidden />
            {labels.filePreviewDownload}
          </Button>
        )}
      </div>
    )

  let body: React.ReactNode = null
  if (file?.kind === 'image' && file.src && !failed[file.src]) {
    const src = file.src
    body = (
      <div className="p-6">
        <div ref={targetRef} className="relative">
          <img
            src={src}
            alt={file.alt ?? file.name}
            draggable={false}
            onLoad={(e) => remember(src, e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
            onError={() => setFailed((f) => ({ ...f, [src]: true }))}
            className={cn('block max-w-none select-none', !nat && 'absolute size-0 opacity-0')}
            style={nat ? { width: nat.w * scale, height: nat.h * scale } : undefined}
          />
        </div>
      </div>
    )
  } else if (file?.kind === 'document' && file.pages?.length && !failed[file.pages[0]]) {
    const width = nat ? nat.w * scale : undefined
    body = (
      <div className="p-6">
        <div ref={targetRef} className={cn('flex flex-col gap-4', !nat && 'absolute size-0 overflow-hidden opacity-0')}>
          {file.pages.map((src, i) => (
            <img
              key={src + i}
              data-file-preview-page=""
              src={src}
              alt={`${file.alt ?? file.name}, ${labels.page(i + 1)}`}
              draggable={false}
              onLoad={(e) => remember(src, e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
              onError={() => i === 0 && setFailed((f) => ({ ...f, [src]: true }))}
              className="block max-w-none rounded-md select-none"
              style={width && nat ? { width, height: (natural[src] ?? nat).h * (width / (natural[src] ?? nat).w) } : undefined}
            />
          ))}
        </div>
      </div>
    )
  } else if (file) {
    body = <div className="p-6">{fallback(file.kind !== 'other')}</div>
  }
  const loading = zoomable && !!base && !nat && !failed[base]

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen} modal={modal}>
      <DialogPrimitive.Portal container={container}>
        <DialogPrimitive.Overlay
          data-slot="file-preview-overlay"
          data-theme="dark"
          className={cn(
            position,
            'inset-0 z-50 bg-bg-canvas',
            'data-[state=open]:animate-[satin-fade-in_var(--duration-slower)_var(--ease-out)]',
            'data-[state=closed]:animate-[satin-fade-out_var(--duration-base)_var(--ease-out)_forwards]',
          )}
        />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          {...props}
          ref={setRefs}
          data-slot="file-preview"
          data-theme="dark"
          data-kind={file?.kind}
          onKeyDown={handleKeyDown}
          onInteractOutside={(e) => {
            onInteractOutside?.(e)
            // Non-modal, the page around stays in use: a click or focus there doesn't close it.
            if (!modal) e.preventDefault()
          }}
          onOpenAutoFocus={(e) => {
            // Into the preview itself, so the arrows and scrolling work at once and no tooltip opens.
            // Without scrolling: a scrollable `container` would move the overlay with it.
            e.preventDefault()
            scrollerRef.current?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(e) => {
            const el = opener.current
            if (el?.isConnected) {
              e.preventDefault()
              el.focus()
            }
          }}
          className={cn(
            position,
            '@container inset-0 z-50 flex flex-col text-text-default outline-none',
            // Radix draws no overlay for a non-modal dialog: the panel carries the canvas itself.
            !modal && 'bg-bg-canvas',
            'data-[state=open]:animate-[satin-fade-in_var(--duration-slower)_var(--ease-out)]',
            'data-[state=closed]:animate-[satin-fade-out_var(--duration-base)_var(--ease-out)_forwards]',
            className,
          )}
        >
          <div data-slot="file-preview-bar" className="flex h-14 shrink-0 items-center gap-2 ps-3 pe-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-component-file-icon-bg [&_svg]:size-icon-size">
              {icon}
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <DialogPrimitive.Title className="truncate text-sm font-medium text-text-default">{file?.name}</DialogPrimitive.Title>
              {meta && <span className="truncate text-xs text-text-muted">{meta}</span>}
            </div>
            {!!count && !narrow && <span className="shrink-0 px-2 text-sm text-text-muted tabular-nums">{count}</span>}
            {zoomable && (
              <div role="group" aria-label={labels.filePreviewZoom} className="flex shrink-0 items-center gap-0.5 @max-[479px]:hidden">
                <Tooltip label={labels.filePreviewZoomOut} shortcut="−" {...tip}>
                  <Button variant="tertiary" iconOnly aria-label={labels.filePreviewZoomOut} aria-disabled={!canZoomOut} onClick={() => step(-1, { animate: true, announce: true })}>
                    <Minus aria-hidden />
                  </Button>
                </Tooltip>
                <span className="w-12 text-center text-sm text-text-muted tabular-nums">
                  {labels.filePreviewPercent(percent)}
                </span>
                <Tooltip label={labels.filePreviewZoomIn} shortcut="+" {...tip}>
                  <Button variant="tertiary" iconOnly aria-label={labels.filePreviewZoomIn} aria-disabled={!canZoomIn} onClick={() => step(1, { animate: true, announce: true })}>
                    <Plus aria-hidden />
                  </Button>
                </Tooltip>
                <Tooltip label={labels.filePreviewFitTooltip} shortcut="0" {...tip}>
                  <Button variant="tertiary" aria-pressed={zoom === 'fit'} onClick={() => applyZoom('fit', { animate: true, announce: true })}>
                    {labels.filePreviewFit}
                  </Button>
                </Tooltip>
              </div>
            )}
            {canDownload && (
              <Tooltip label={labels.filePreviewDownload} {...tip}>
                <Button variant="tertiary" iconOnly aria-label={labels.filePreviewDownload} onClick={download}>
                  <Download aria-hidden />
                </Button>
              </Tooltip>
            )}
            <Tooltip label={labels.close} shortcut="Esc" {...tip}>
              <DialogPrimitive.Close asChild>
                <Button variant="tertiary" iconOnly aria-label={labels.close}>
                  <CloseIcon />
                </Button>
              </DialogPrimitive.Close>
            </Tooltip>
          </div>

          <div className="relative min-h-0 flex-1">
            <div
              ref={scrollerRef}
              role="region"
              aria-label={file ? labels.previewOf(file.name) : undefined}
              aria-busy={loading || undefined}
              tabIndex={zoomable ? 0 : -1}
              onScroll={onScroll}
              onPointerDown={(e) => {
                const el = e.currentTarget
                if (e.pointerType !== 'mouse' || e.button !== 0 || !zoomable) return
                if (el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight) return
                drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop }
                el.setPointerCapture?.(e.pointerId)
              }}
              onPointerMove={(e) => {
                const d = drag.current
                if (!d) return
                e.currentTarget.scrollLeft = d.left - (e.clientX - d.x)
                e.currentTarget.scrollTop = d.top - (e.clientY - d.y)
              }}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              className={cn(
                // Flex with auto margins: a small picture sits in the middle, a large one scrolls from its edge.
                'absolute inset-0 flex overflow-auto outline-none',
                'focus-visible:[box-shadow:inset_0_0_0_2px_var(--action-focus-ring)]',
                '[scrollbar-color:var(--border-strong)_transparent] [scrollbar-width:thin]',
                zoomable && nat && (pannableX || (file?.kind === 'image' && nat.h * scale + PAD * 2 > viewport.h + 1)) && 'cursor-grab active:cursor-grabbing',
              )}
            >
              {/* Keyed by file: the next one fades in (opacity only, so the arrow keys stay calm). */}
              <div key={file?.id} className="mx-auto my-auto shrink-0 animate-[satin-fade-in_var(--duration-base)_var(--ease-out)]">
                {body}
              </div>
            </div>

            {loading && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center p-6">
                {file?.thumbnail && <img src={file.thumbnail} alt="" className="col-start-1 row-start-1 max-h-full max-w-full opacity-50" />}
                <Spinner size="lg" label={null} className="col-start-1 row-start-1 text-text-muted" />
              </div>
            )}

            {total > 1 && !narrow && (
              <>
                {pager(prev, false, 'absolute start-6 top-1/2 -translate-y-1/2')}
                {pager(next, true, 'absolute end-6 top-1/2 -translate-y-1/2')}
              </>
            )}

            {pageCount > 1 && nat && (
              <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-pill border border-border-subtle bg-bg-popover py-1 ps-1 pe-3">
                <AttachmentPreviewPager page={page} total={pageCount} onPrevious={() => goToPage(page - 1)} onNext={() => goToPage(page + 1)} />
              </div>
            )}
          </div>

          {/* Narrow, Previous and Next leave the picture for a row under it, with the counter between. */}
          {total > 1 && narrow && (
            <div data-slot="file-preview-nav" className="flex h-14 shrink-0 items-center justify-between px-3">
              {pager(prev, false)}
              <span className="text-sm text-text-muted tabular-nums">{count}</span>
              {pager(next, true)}
            </div>
          )}

          <span role="status" className="sr-only">
            <span key={message.n}>{message.n ? message.text : file ? labels.filePreviewStatus(index + 1, total, file.name) : ''}</span>
          </span>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
