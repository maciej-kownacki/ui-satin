'use client'

import * as React from 'react'
import { cn } from '../lib/utils'

/**
 * Tile, from the uiKit `card` frames (4397:15651, Light 4397:15652, Dark 4397:15675): one thing
 * in a grid of its kind (a source, an integration, a template) as its icon, a Badge, a title and a
 * line or two of description. 252 wide by default, bg/card, a border/default edge, radius-xl, 12px
 * padding on every side.
 *
 * - The top row is 24 high: the icon on the left, `badge` (a Badge, usually Large) on the right.
 * - The icon is 14px in a 24px box, radius-sm, its own edge and shadow: bg/card, border/subtle and
 *   shadow/xs in Light; bg/popover, border/default and shadow/sm in Dark (the
 *   `component/tile/icon-*` tokens). Its strokes and currentColor fills run from text/subtle
 *   at the top left to text/default at the bottom right, as drawn in Figma.
 * - Title 13/18 medium in text/default, 2px over the description, 13/20 in text/muted.
 * - 36px between the top row and the title. Stretched taller (a grid row), the title and
 *   description stay at the foot of the card.
 *
 * With `href` the card is a link, with `onClick` (and no `href`) a button. Either way its name is
 * the title, the badge and the description describe it, and it has the states of an Attachment:
 *
 * - Hover: border/strong, and the card turns `component/tile/bg-hover` (bg/canvas in Light, a step
 *   lighter than bg/card in Dark).
 * - Pressed: bg/muted inside border/strong, and the card squeezes to 98%.
 * - Focus: the 2px focus ring around the whole card, 2px off it.
 *
 * Background, border and the squeeze ease over duration/fast; all three answer to `data-force` as well. A Tile
 * with neither stays a plain `div` with no states.
 */
export interface TileProps extends Omit<React.ComponentProps<'div'>, 'title' | 'ref'> {
  /** The root: a `div`, an `a` with `href`, or a `button` with `onClick`. */
  ref?: React.Ref<HTMLElement>
  /**
   * A glyph drawn at 14px in the box; its strokes and currentColor fills take the box's gradient.
   * The gradient is laid out for a 24-unit viewBox (Iconoir, Lucide, Tabler); glyphs drawn on
   * another grid get a flatter ramp.
   */
  icon: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  /** Shown on the right of the top row, usually a Badge. */
  badge?: React.ReactNode
  /** Makes the whole card a link. */
  href?: string
  target?: React.AnchorHTMLAttributes<HTMLAnchorElement>['target']
  rel?: string
}

export function Tile({
  className,
  icon,
  title,
  description,
  badge,
  href,
  target,
  rel,
  style,
  ref,
  ...props
}: TileProps) {
  const id = React.useId()
  // useId's characters aren't all safe inside url(#…); the gradient's id keeps the safe ones.
  const gradientId = `tile-${id.replace(/[^a-zA-Z0-9_-]/g, '')}-stroke`
  const isLink = href != null
  const isButton = !isLink && props.onClick != null
  const describedBy = [badge != null && `${id}-badge`, description != null && `${id}-description`].filter(Boolean).join(' ')

  const content = (
    <>
      <span className="flex h-6 items-center justify-between gap-2">
        <span
          data-slot="tile-icon"
          aria-hidden
          className={cn(
            'relative grid size-6 shrink-0 place-items-center rounded-sm border border-component-tile-icon-border bg-component-tile-icon-bg text-text-default',
            // shadow/xs in Light, shadow/sm in Dark: each theme clears the other's layers through the tokens.
            'shadow-[0_1px_2px_0_var(--component-tile-icon-shadow-xs),0_1px_3px_0_var(--component-tile-icon-shadow-sm),0_1px_2px_-1px_var(--component-tile-icon-shadow-sm)]',
            '[&>svg:not([data-gradient])]:pointer-events-none [&>svg:not([data-gradient])]:size-icon-size-sm [&>svg:not([data-gradient])]:shrink-0 [&>svg:not([data-gradient])]:[stroke-width:1.875]',
            // The gradient is drawn in a 24-unit viewBox (Iconoir's): Figma's 14px stops, scaled up.
            // Strokes and currentColor fills take it; `stroke="none"` (Tabler's bounding box) stays none.
            '[&>svg:not([data-gradient])]:[stroke:var(--tile-stroke)] [&>svg:not([data-gradient])_[stroke]:not([stroke=none])]:[stroke:var(--tile-stroke)] [&>svg:not([data-gradient])_[fill=currentColor]]:[fill:var(--tile-stroke)]',
          )}
          style={{ '--tile-stroke': `url(#${gradientId})` } as React.CSSProperties}
        >
          <svg data-gradient width="0" height="0" className="absolute">
            <defs>
              <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="3.096" y1="3.541" x2="15.94" y2="24.483">
                <stop offset="0" stopColor="var(--text-subtle)" />
                <stop offset="1" stopColor="var(--text-default)" />
              </linearGradient>
            </defs>
          </svg>
          {icon}
        </span>
        {badge != null && (
          <span data-slot="tile-badge" id={`${id}-badge`} className="flex min-w-0 justify-end">
            {badge}
          </span>
        )}
      </span>
      <span className="mt-auto flex flex-col gap-0.5 pt-9 text-sm">
        <span data-slot="tile-title" id={`${id}-title`} className="leading-[18px] font-medium text-text-default">
          {title}
        </span>
        {description != null && (
          <span data-slot="tile-description" id={`${id}-description`} className="text-text-muted">
            {description}
          </span>
        )}
      </span>
    </>
  )

  const classes = cn(
    'relative flex w-[252px] max-w-full flex-col overflow-clip rounded-xl border border-border-default bg-bg-card p-3 text-start',
    (isLink || isButton) && [
      'cursor-pointer no-underline outline-none transition-[background-color,border-color,scale] duration-(--duration-fast) ease-(--ease-out)',
      // Hover, then pressed (declared later, wins while pressed), then the focus ring.
      'satin-hover:border-border-strong satin-hover:bg-component-tile-bg-hover',
      // Pressed squeezes the card like a Button (0.97 there; 0.98 here, as the card is far larger).
      'satin-pressed:border-border-strong satin-pressed:bg-bg-muted satin-pressed:scale-[0.98]',
      'satin-focus:outline-2 satin-focus:outline-offset-2 satin-focus:outline-action-focus-ring satin-focus:outline-solid',
    ],
    className,
  )

  if (isLink) {
    return (
      <a
        data-slot="tile"
        href={href}
        target={target}
        rel={rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined)}
        aria-labelledby={`${id}-title`}
        aria-describedby={describedBy || undefined}
        className={classes}
        style={style}
        ref={ref as React.Ref<HTMLAnchorElement>}
        {...(props as React.HTMLAttributes<HTMLAnchorElement>)}
      >
        {content}
      </a>
    )
  }

  if (isButton) {
    return (
      <button
        type="button"
        data-slot="tile"
        aria-labelledby={`${id}-title`}
        aria-describedby={describedBy || undefined}
        className={classes}
        style={style}
        ref={ref as React.Ref<HTMLButtonElement>}
        {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      >
        {content}
      </button>
    )
  }

  return (
    <div ref={ref as React.Ref<HTMLDivElement>} data-slot="tile" className={classes} style={style} {...props}>
      {content}
    </div>
  )
}
