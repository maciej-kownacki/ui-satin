'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

/**
 * GlassLens: the magnifying glass circle the Satin Pro Heatmap (`lens`) and Color picker (the
 * saturation and brightness area) show over the point being read. A 72px circle in a fixed layer
 * on body, so no scroll box or popover clips it, showing its children scaled 2× and shifted by
 * `tx`/`ty`, so the owner can centre any point by arithmetic: `tx = LENS / 2 - ZOOM * x` for a
 * point `x` px from the content's left edge.
 *
 * It is decoration: hidden from screen readers and it ignores the pointer, so a drag carries on
 * through it. It and its content glide on one 120ms transform transition, so it follows a move
 * like a magnet and the magnified point stays on its centre. It fades up 4px when it appears;
 * under reduced motion it doesn't, and the glide is cut by the reduced-motion rule on data-slot.
 * Its edge is a border/strong ring inside and a faint shadow ring outside, so it reads on the
 * light surfaces too.
 */
export interface GlassLensProps {
  /** Its data-slot: "heatmap-lens", "color-picker-lens". */
  slot: string
  /** The circle's left edge in the window, px. */
  x: number
  /** The circle's top edge in the window, px. */
  y: number
  /** How far the magnified content is moved right, px, after scaling. */
  tx: number
  /** How far the magnified content is moved down, px, after scaling. */
  ty: number
  /** The content to magnify, at its own size; laid out from the lens's top left. */
  children: React.ReactNode
  /** Drawn over the content at the lens's own size, unscaled: a marker at the centre. */
  overlay?: React.ReactNode
}

/** The lens's diameter, px. */
export const LENS = 72
/** How much the lens magnifies. */
export const ZOOM = 2

// --ease-out, for the one animation run from script (WAAPI takes no variables).
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
const GLIDE: React.CSSProperties = { transitionProperty: 'transform', transitionDuration: '120ms', transitionTimingFunction: 'var(--ease-out)' }

export function GlassLens({ slot, x, y, tx, ty, children, overlay }: GlassLensProps) {
  const glass = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const el = glass.current
    if (!el?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    el.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 150, easing: EASE_OUT })
  }, [])
  return createPortal(
    <div
      aria-hidden
      data-slot={slot}
      style={{ ...GLIDE, position: 'fixed', left: 0, top: 0, zIndex: 59, pointerEvents: 'none', transform: `translate(${x}px, ${y}px)` }}
    >
      <div
        ref={glass}
        style={{
          position: 'relative',
          width: LENS,
          height: LENS,
          borderRadius: '50%',
          overflow: 'hidden',
          background: 'color-mix(in oklab, var(--bg-popover) 70%, transparent)',
          backdropFilter: 'blur(6px) saturate(1.4)',
          // A faint 1px ring outside, so the edge holds on a light surface, then --shadow-lg's two
          // drops, spelled out: the build only prefixes Satin's own variables.
          boxShadow: '0 0 0 1px var(--effect-shadow-md), 0 1px 3px 0 var(--effect-shadow-ambient), 0 16px 40px -12px var(--effect-shadow-lg)',
        }}
      >
        <div style={{ ...GLIDE, position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${ZOOM})` }}>
          {children}
        </div>
        {overlay}
        {/* The glass: a border/strong edge, a light rim at the top, a soft shade at the bottom and a sheen. */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            boxShadow:
              'inset 0 0 0 1px var(--border-strong), inset 0 1px 0 1px color-mix(in oklab, var(--text-on-solid) 45%, transparent), inset 0 -10px 14px -10px var(--effect-shadow-md)',
            background: 'radial-gradient(circle at 30% 22%, color-mix(in oklab, var(--text-on-solid) 22%, transparent), transparent 55%)',
          }}
        />
      </div>
    </div>,
    document.body,
  )
}
