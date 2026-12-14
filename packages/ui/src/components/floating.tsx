'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { arrow, autoUpdate, flip, offset, shift, useFloating } from '@floating-ui/react-dom'

/**
 * Anchored positioning for anything that floats next to an element: tooltips, chart
 * tooltips, small hints. Built on Floating UI (the engine Radix uses for Tooltip, Popover and
 * DropdownMenu), so every floating layer in Satin keeps the same rules:
 *
 * - it renders in a portal on `body`, so a card's `overflow: hidden` never cuts it off;
 * - it flips to the other side when there's no room and slides along the edge to stay
 *   8px inside the viewport (or inside `collisionBoundary`, where that is on screen);
 * - its pointer follows the anchor when it slides;
 * - it follows the anchor on scroll and resize.
 */
export type FloatingSide = 'top' | 'right' | 'bottom' | 'left'

/**
 * Something to point at that isn't an element: a text selection, a caret. Pass a new object
 * when the rect moves (Floating repositions when `anchor` changes), and set `contextElement` to
 * the element the rect lives in, so scrolling its ancestors moves the layer with it.
 */
export interface FloatingVirtualElement {
  getBoundingClientRect(): DOMRect
  /** The rects of a range that wraps, for inline placement. */
  getClientRects?(): DOMRectList | DOMRect[]
  contextElement?: Element
}

export interface FloatingProps {
  /**
   * The element it points at, or a virtual one (a selection's rect, see FloatingVirtualElement).
   * Nothing renders while it's null.
   */
  anchor: Element | FloatingVirtualElement | null
  side?: FloatingSide
  /** Gap between the anchor and the layer, pointer included. */
  sideOffset?: number
  /** How close to the viewport edge (or the boundary's) it may go. */
  collisionPadding?: number
  /**
   * An element to stay inside as well as the viewport, such as the box a demo runs in. It flips
   * and slides to fit the part of it that's on screen. @default the anchor's clipping ancestors
   */
  collisionBoundary?: Element | null
  className?: string
  /**
   * Gets a function that measures the anchor again and moves the layer within the same frame.
   * For an anchor moved by a transform (a chart's gliding dot), which nothing else notices.
   */
  updateRef?: React.RefObject<(() => void) | null>
  /** Gets the side it ended up on and the pointer's props (ref and position). */
  children: (state: {
    side: FloatingSide
    arrowRef: React.RefObject<HTMLElement | null>
    arrowStyle: React.CSSProperties
  }) => React.ReactNode
}

export function Floating({
  anchor,
  side = 'top',
  sideOffset = 8,
  collisionPadding = 8,
  collisionBoundary,
  className,
  updateRef,
  children,
}: FloatingProps) {
  const arrowRef = React.useRef<HTMLElement | null>(null)
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])

  const boundary = collisionBoundary ?? 'clippingAncestors'
  const { refs, floatingStyles, placement, middlewareData, isPositioned, update } = useFloating({
    strategy: 'fixed',
    placement: side,
    elements: { reference: anchor },
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(sideOffset),
      flip({ padding: collisionPadding, boundary }),
      shift({ padding: collisionPadding, boundary }),
      arrow({ element: arrowRef, padding: 8 }),
    ],
  })

  React.useLayoutEffect(() => {
    if (!updateRef) return
    updateRef.current = update
    return () => {
      updateRef.current = null
    }
  }, [updateRef, update])

  if (!mounted || !anchor) return null
  const actual = placement.split('-')[0] as FloatingSide
  const { x, y } = middlewareData.arrow ?? {}
  const arrowStyle: React.CSSProperties = actual === 'top' || actual === 'bottom' ? { left: x ?? undefined } : { top: y ?? undefined }

  return createPortal(
    <div
      ref={refs.setFloating}
      data-side={actual}
      className={className}
      // Hidden until the first position lands, so it never flashes in the corner.
      style={{ ...floatingStyles, zIndex: 60, visibility: isPositioned ? undefined : 'hidden' }}
    >
      {children({ side: actual, arrowRef, arrowStyle })}
    </div>,
    document.body,
  )
}
