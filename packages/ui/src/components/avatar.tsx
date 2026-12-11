'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../lib/utils'
import { useSatinLabels } from './labels'
import { Popover } from './popover'
import { Tooltip, TooltipBubble } from './tooltip'

export type AvatarTone = 'neutral' | 'brand' | 'sky' | 'green' | 'amber' | 'red' | 'fuchsia' | 'plum'
export type AvatarSize = 16 | 20 | 24 | 32 | 40 | 48

/**
 * Avatar, 1:1 with the uiKit `Avatar` set (992:20199): initials on a tone fill, the same eight
 * hue pairs as Badge (`tone/bg` fill, `tone/fg` text, no border), six px sizes and a Circle or
 * Rounded shape. Rounded steps the radius with the size: 4 / 4 / 6 / 8 / 10 / 12.
 *
 * Type per size, from Figma: 16 → SemiBold 7/8, 20 → SemiBold 9/10 (no kit token for either),
 * 24 → text/2xs SemiBold, 32 → Label/sm 13/16, 40 → Label/lg 14/14, 48 → text/lg Medium.
 * Groups (docs example 3889:7365) overlap with -8px at 32 and stack the first on top
 * (`AvatarGroup stack`).
 *
 * With `name` the avatar says who it is: it becomes an image named after the person, takes
 * keyboard focus, and shows the name in a Tooltip. On hover the tooltip waits 400 ms — the middle
 * of the 0.3–0.5 s NN/g recommends, so a pointer passing over a row of faces doesn't flash names —
 * and stays 150 ms after the pointer leaves. Keyboard focus shows it at once.
 *
 * Avatars side by side go in an `AvatarGroup`: the row shares one tooltip. The first name waits
 * the same 400 ms; after that, moving to the next person slides the tooltip over to them and
 * eases its width to the new name, instead of closing one tooltip and opening another.
 */
const avatarVariants = cva(
  'inline-flex shrink-0 items-center justify-center overflow-clip bg-tone-bg text-center whitespace-nowrap text-tone-fg select-none',
  {
    variants: {
      size: {
        16: 'size-4 text-[7px] leading-[8px] font-semibold tracking-normal',
        20: 'size-5 text-[9px] leading-[10px] font-semibold tracking-normal',
        24: 'size-6 text-2xs font-semibold',
        32: 'size-8 text-sm leading-4 font-medium tracking-normal',
        40: 'size-10 text-base leading-[14px] font-medium tracking-normal',
        48: 'size-12 text-lg font-medium',
      },
      shape: {
        circle: 'rounded-full',
        rounded: '',
      },
    },
    compoundVariants: [
      { shape: 'rounded', size: 16, className: 'rounded-xs' },
      { shape: 'rounded', size: 20, className: 'rounded-xs' },
      { shape: 'rounded', size: 24, className: 'rounded-sm' },
      { shape: 'rounded', size: 32, className: 'rounded-md' },
      { shape: 'rounded', size: 40, className: 'rounded-lg' },
      { shape: 'rounded', size: 48, className: 'rounded-xl' },
    ],
    defaultVariants: { size: 32, shape: 'circle' },
  },
)

export interface AvatarProps
  extends Omit<React.ComponentProps<'span'>, 'children'>,
    Omit<VariantProps<typeof avatarVariants>, 'size'> {
  /** One or two letters, or a count like "+3" at the end of a group. */
  initials: string
  tone?: AvatarTone
  size?: AvatarSize
  /** The person's name: shown in a tooltip on hover and focus, and read by screen readers. */
  name?: string
}

/** NN/g: wait 0.3–0.5 s before showing hidden content on hover; we take the middle. */
export const AVATAR_TOOLTIP_DELAY = 400
const AVATAR_TOOLTIP_CLOSE = 150

type AvatarGroupApi = {
  show: (el: HTMLElement, name: string, now?: boolean, inset?: number) => void
  hide: (now?: boolean) => void
}
const AvatarGroupContext = React.createContext<AvatarGroupApi | null>(null)

/** What a stacked avatar gets from its group: where it sits and how its fill is drawn. */
type AvatarPlace = {
  style: React.CSSProperties
  inset: number
  fill?: (content: React.ReactNode, hidden: boolean, className?: string) => React.ReactNode
}
type AvatarRow = Pick<AvatarProps, 'initials' | 'tone' | 'shape' | 'name' | 'className' | 'style'> & { props: object }

type AvatarLook = { size: AvatarSize; shape: 'circle' | 'rounded' }

/**
 * Where an avatar sits in its group, read by Avatar so a component that wraps one works too:
 * `place` in a stacked row, `row` in the overflow popover's list, `report` on the first avatar,
 * which tells the group its size and shape for the "+N" button. All are the group's code,
 * handed down, so an app that imports Avatar alone doesn't bundle the stack or the list.
 */
const AvatarSlotContext = React.createContext<{
  place?: (size: AvatarSize, shape: 'circle' | 'rounded', focused: boolean) => AvatarPlace
  row?: (avatar: AvatarRow) => React.ReactNode
  report?: (look: AvatarLook) => void
} | null>(null)

const focusRing = 'outline-none focus-visible:[box-shadow:0_0_0_2px_var(--action-focus-ring)]'

export function Avatar({ className, initials, tone = 'neutral', size = 32, shape, name, style, ...props }: AvatarProps) {
  const group = React.useContext(AvatarGroupContext)
  const slot = React.useContext(AvatarSlotContext)
  // Raises a stacked avatar while it has focus, so its ring shows whole over the one on top.
  const [focused, setFocused] = React.useState(false)
  const report = slot?.report
  const look = shape ?? 'circle'
  React.useLayoutEffect(() => report?.({ size, shape: look }), [report, size, look])
  if (slot?.row) return slot.row({ initials, tone, shape, name, className, style, props })
  const place = slot?.place?.(size, shape ?? 'circle', focused)

  const grouped = group && name ? group : null
  const avatar = (
    <span
      data-slot="avatar"
      data-tone={tone}
      {...(name ? { role: 'img', 'aria-label': name, tabIndex: 0 } : {})}
      className={cn(avatarVariants({ size, shape }), name && focusRing, className)}
      style={place ? { ...place.style, ...style } : style}
      {...props}
      {...(grouped && {
        onPointerEnter: (e: React.PointerEvent<HTMLSpanElement>) => (props.onPointerEnter?.(e), grouped.show(e.currentTarget, name!, false, place?.inset)),
        onPointerLeave: (e: React.PointerEvent<HTMLSpanElement>) => (props.onPointerLeave?.(e), grouped.hide()),
        onFocus: (e: React.FocusEvent<HTMLSpanElement>) => (props.onFocus?.(e), setFocused(true), grouped.show(e.currentTarget, name!, true, place?.inset)),
        onBlur: (e: React.FocusEvent<HTMLSpanElement>) => (props.onBlur?.(e), setFocused(false), grouped.hide(true)),
        onKeyDown: (e: React.KeyboardEvent<HTMLSpanElement>) => (props.onKeyDown?.(e), e.key === 'Escape' && grouped.hide(true)),
      })}
    >
      {place?.fill ? place.fill(initials, !!name) : <span aria-hidden={name ? true : undefined}>{initials}</span>}
    </span>
  )
  if (!name || grouped) return avatar
  return (
    <Tooltip label={name} delay={AVATAR_TOOLTIP_DELAY} closeDelay={AVATAR_TOOLTIP_CLOSE}>
      {avatar}
    </Tooltip>
  )
}

export interface AvatarGroupProps extends React.ComponentProps<'div'> {
  /** Where the shared name tooltip sits. */
  side?: 'top' | 'bottom'
  /**
   * How many avatars to show; the rest go behind a "+N" button that lists them in a popover.
   * One left over is shown instead of a "+1". The button takes the first avatar's size and
   * shape, as rendered, so an avatar wrapped in your own component sets it too.
   */
  max?: number
  /** Overlap the avatars, the first on top, each cut out around the one before it. */
  stack?: boolean
}

/** Space the tooltip keeps from the avatar and from the viewport edge, as Tooltip does. */
const GAP = 8
/** The bubble's side padding (10 + 10), added to the measured name for its width. */
const BUBBLE_PADDING = 20

/**
 * A row of avatars sharing one name tooltip. It opens after AVATAR_TOOLTIP_DELAY on the first
 * person; while it's open, the next person gets it at once: it slides along the row (transform,
 * 200 ms, ease-out) and its width eases to the new name, which fades in. It closes
 * AVATAR_TOOLTIP_CLOSE after the pointer leaves the row, so the gaps between faces don't
 * close it. Focus shows it at once, Escape and blur hide it. In a stack it centres on the part
 * of a covered avatar that shows.
 *
 * With `max`, the avatars past it are replaced by a "+N" button, drawn as a neutral avatar of
 * the same size and shape and named "+N more people" (`plusMorePeople` in SatinLabels). It
 * opens a Popover titled "N more people" (`morePeople`) that lists the hidden avatars themselves,
 * each as a 24px face and the person's name, so an avatar wrapped in your own component works
 * too. Focus order: the avatars, then the button.
 *
 * Other props, `ref` included, go to the row's `div`.
 */
export function AvatarGroup({ className, side = 'top', max, stack = false, children, ...props }: AvatarGroupProps) {
  const [target, setTarget] = React.useState<{ el: HTMLElement; name: string; inset: number } | null>(null)
  const [open, setOpen] = React.useState(false)
  const shown = React.useRef(false)
  const openTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const closeTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)

  const api = React.useMemo<AvatarGroupApi>(() => {
    const set = (next: boolean) => {
      shown.current = next
      setOpen(next)
    }
    return {
      show(el, name, now, inset = 0) {
        clearTimeout(closeTimer.current)
        clearTimeout(openTimer.current)
        setTarget({ el, name, inset })
        if (shown.current || now) set(true)
        else openTimer.current = setTimeout(() => set(true), AVATAR_TOOLTIP_DELAY)
      },
      hide(now) {
        clearTimeout(openTimer.current)
        clearTimeout(closeTimer.current)
        if (now) set(false)
        else closeTimer.current = setTimeout(() => set(false), AVATAR_TOOLTIP_CLOSE)
      },
    }
  }, [])
  React.useEffect(
    () => () => {
      clearTimeout(openTimer.current)
      clearTimeout(closeTimer.current)
    },
    [],
  )

  // The first avatar's size and shape, as it rendered: the "+N" button matches it.
  const [look, setLook] = React.useState<AvatarLook>()
  const report = React.useCallback(
    (next: AvatarLook) => setLook((prev) => (prev?.size === next.size && prev.shape === next.shape ? prev : next)),
    [],
  )

  const items = flatten(children)
  // One left over shows itself: a "+1" takes the same room and hides a face.
  const cut = max !== undefined && items.length > Math.max(0, max) + 1 ? Math.max(0, max) : items.length
  const visible = items.slice(0, cut)
  const hidden = items.slice(cut)
  const count = visible.length + (hidden.length ? 1 : 0)
  const slot = (index: number) => {
    const place = stack ? stackPlace(index, count) : undefined
    return index ? (place ? { place } : null) : { place, report }
  }

  return (
    <AvatarGroupContext.Provider value={api}>
      <div data-slot="avatar-group" role="group" className={cn('flex items-center gap-2', stack && 'gap-0', className)} {...props}>
        {visible.map((child, i) => (
          <AvatarSlotContext.Provider key={React.isValidElement(child) && child.key != null ? child.key : i} value={slot(i)}>
            {child}
          </AvatarSlotContext.Provider>
        ))}
        {hidden.length > 0 && (
          <AvatarSlotContext.Provider value={slot(visible.length)}>
            <AvatarGroupMore people={hidden} like={items[0]} look={look} onOpen={() => api.hide(true)} />
          </AvatarSlotContext.Provider>
        )}
      </div>
      {open && target && <GroupTooltip anchor={target.el} name={target.name} inset={target.inset} side={side} />}
    </AvatarGroupContext.Provider>
  )
}

/** The group's children with fragments opened, so `<>{a}{b}</>` counts as two people for `max`. */
function flatten(children: React.ReactNode, prefix = ''): React.ReactNode[] {
  return React.Children.toArray(children).flatMap((child) => {
    if (!React.isValidElement<{ children?: React.ReactNode }>(child)) return [child]
    const key = prefix + String(child.key)
    if (child.type === React.Fragment) return flatten(child.props.children, key + '/')
    return [prefix ? React.cloneElement(child, { key }) : child]
  })
}

/** How far each avatar slides under the one before it in a stack, per size (Figma: -8 at 32). */
const OVERLAP: Record<AvatarSize, number> = { 16: 4, 20: 5, 24: 6, 32: 8, 40: 10, 48: 12 }
/** The rounded shape's corner per size, as avatarVariants sets it. */
const CORNER: Record<AvatarSize, string> = {
  16: 'var(--radius-xs)',
  20: 'var(--radius-xs)',
  24: 'var(--radius-sm)',
  32: 'var(--radius-md)',
  40: 'var(--radius-lg)',
  48: 'var(--radius-xl)',
}
/** The see-through gap a cutout leaves around the avatar on top. */
const CUT = 2

/**
 * The mask that cuts the avatar before this one out of this one, plus a 2px gap: real
 * transparency, so the stack sits on any surface (a card, a hovered table row) in both themes.
 * Drawn for the start side; in right-to-left the fill is mirrored (and its text mirrored back).
 * Circle: one radial hole. Rounded: a linear edge and the two corners as radials, each in its
 * own box, since a mask has no rounded-rectangle gradient.
 */
function cutout(size: AvatarSize, shape: 'circle' | 'rounded'): string {
  const o = OVERLAP[size]
  if (shape === 'circle') {
    const r = size / 2 + CUT
    return `radial-gradient(circle at ${o - size / 2}px 50%, #0000 ${r - 0.5}px, #000 ${r + 0.5}px)`
  }
  const corner = `min(${CORNER[size]}, ${size / 2}px)`
  const hole = (at: string, y: string) =>
    `radial-gradient(circle at ${at}, #0000 calc(${corner} + ${CUT - 0.5}px), #000 calc(${corner} + ${CUT + 0.5}px)) calc(${o}px - ${corner}) ${y} / calc(${corner} + ${CUT}px) ${corner} no-repeat`
  return `linear-gradient(to right, #0000 ${o + CUT - 0.5}px, #000 ${o + CUT + 0.5}px), ${hole('0 100%', '0')}, ${hole('0 0', '100%')}`
}

/**
 * A stacked avatar's place: its overlap, the first on top. A covered one draws its fill on an
 * inner layer and masks that, not itself: a mask on the avatar would cut its focus ring too.
 */
function stackPlace(index: number, count: number) {
  return (size: AvatarSize, shape: 'circle' | 'rounded', focused: boolean): AvatarPlace => {
    const style: React.CSSProperties = { position: 'relative', zIndex: focused ? count + 1 : count - index }
    if (!index) return { style, inset: 0 }
    const mask = cutout(size, shape)
    return {
      style: { ...style, marginInlineStart: -OVERLAP[size], background: 'transparent' },
      inset: OVERLAP[size],
      fill: (content, hidden, className) => (
        <span
          aria-hidden={hidden || undefined}
          className={cn('absolute inset-0 grid place-items-center bg-tone-bg rtl:-scale-x-100', className)}
          style={{ mask }}
        >
          <span className="rtl:-scale-x-100">{content}</span>
        </span>
      ),
    }
  }
}

/** An avatar in the overflow list: a 24px face (hidden, the name says who) and the name. */
function rowAvatar({ initials, tone = 'neutral', shape, name, className, style, props }: AvatarRow) {
  return (
    <>
      <span data-slot="avatar" data-tone={tone} aria-hidden className={cn(avatarVariants({ size: 24, shape }), className)} style={style} {...props}>
        {initials}
      </span>
      <span className="min-w-0 truncate">{name ?? initials}</span>
    </>
  )
}

const ROW_MODE = { row: rowAvatar }
/** Rows in the overflow list before it scrolls: 32px each. */
const MORE_ROWS = 8

/** Hover on the "+N" button: the next step of its own tone, a quiet sign that it's a button. */
const moreHover = 'satin-hover:bg-tone-border'

/**
 * The "+N" button and its popover. Its size and shape are the ones the first avatar reported;
 * before that (the server's paint) they're read from the first child's props.
 */
function AvatarGroupMore({
  people,
  like,
  look,
  onOpen,
}: {
  people: React.ReactNode[]
  like: React.ReactNode
  look?: AvatarLook
  onOpen: () => void
}) {
  const labels = useSatinLabels()
  const own = (React.isValidElement(like) ? like.props : {}) as Partial<AvatarProps>
  const size = look?.size ?? own.size ?? 32
  const shape = look?.shape ?? own.shape ?? 'circle'
  const [focused, setFocused] = React.useState(false)
  const place = React.useContext(AvatarSlotContext)?.place?.(size, shape, focused)
  const scrolls = people.length > MORE_ROWS
  // Left to right always, so right-to-left reads "+3", not "3+".
  const text = <span dir="ltr">+{people.length}</span>
  return (
    <Popover
      title={labels.morePeople(people.length)}
      style={{ width: 240 }}
      // The list is the answer now: the name tooltip from the avatar before goes at once.
      onOpenChange={(next) => next && onOpen()}
      body={
        <ul
          className="-mx-2.5 flex flex-col overflow-y-auto px-2.5 text-sm text-text-default"
          style={{ maxHeight: MORE_ROWS * 32 }}
          // A list that scrolls takes focus, so the keyboard can scroll it.
          tabIndex={scrolls ? 0 : undefined}
        >
          <AvatarSlotContext.Provider value={ROW_MODE}>
            {people.map((person, i) => (
              <li key={React.isValidElement(person) && person.key != null ? person.key : i} className="flex min-h-8 items-center gap-2">
                {person}
              </li>
            ))}
          </AvatarSlotContext.Provider>
        </ul>
      }
    >
      <button
        type="button"
        data-slot="avatar-group-more"
        data-tone="neutral"
        aria-label={labels.plusMorePeople(people.length)}
        className={cn(avatarVariants({ size, shape }), 'cursor-pointer', !place?.fill && moreHover, focusRing)}
        style={place?.style}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      >
        {place?.fill ? place.fill(text, true, moreHover) : <span aria-hidden>{text}</span>}
      </button>
    </Popover>
  )
}

function GroupTooltip({ anchor, name, inset, side }: { anchor: HTMLElement; name: string; inset: number; side: 'top' | 'bottom' }) {
  const label = React.useRef<HTMLSpanElement>(null)
  const [width, setWidth] = React.useState<number>()
  const [point, setPoint] = React.useState<{ x: number; y: number }>()

  React.useLayoutEffect(() => {
    // Unrounded: offsetWidth rounds, which left the name up to half a pixel off centre.
    if (label.current) setWidth(label.current.getBoundingClientRect().width + BUBBLE_PADDING)
  }, [name])

  React.useLayoutEffect(() => {
    const place = () => {
      const r = anchor.getBoundingClientRect()
      const half = (width ?? 0) / 2
      // A covered avatar in a stack: centre on the part that shows, past the one on top.
      const start = inset && getComputedStyle(anchor).direction !== 'rtl' ? inset : 0
      const centre = r.left + start + (r.width - inset) / 2
      const x = Math.min(Math.max(centre, half + GAP), window.innerWidth - half - GAP)
      setPoint({ x, y: side === 'top' ? r.top - GAP : r.bottom + GAP })
    }
    place()
    addEventListener('scroll', place, true)
    addEventListener('resize', place)
    return () => {
      removeEventListener('scroll', place, true)
      removeEventListener('resize', place)
    }
  }, [anchor, inset, side, width])

  if (!point) return null
  return createPortal(
    // A point at the avatar's edge, moved with transform so a change of person slides; the
    // bubble hangs off it, centred, so a width change grows evenly on both sides.
    <div
      aria-hidden
      data-side={side}
      className="pointer-events-none fixed top-0 left-0 z-50 transition-transform duration-(--duration-base) ease-(--ease-out) motion-reduce:transition-none"
      style={{ transform: `translate(${point.x}px, ${point.y}px)` }}
    >
      <div
        className={cn(
          '-translate-x-1/2 transition-[opacity,translate] duration-(--duration-fast) ease-(--ease-out) starting:opacity-0',
          side === 'top' ? '-translate-y-full starting:-translate-y-[calc(100%-4px)]' : 'starting:translate-y-[-4px]',
        )}
      >
        <TooltipBubble
          // motion-allow: the bubble's width follows the name, unscaled so its corners don't stretch (MOTION.md rule 1)
          className="overflow-hidden transition-[width] duration-(--duration-base) ease-(--ease-out) motion-reduce:transition-none"
          style={{ width }}
          label={
            <span key={name} ref={label} className="inline-block shrink-0 transition-opacity duration-(--duration-fast) ease-(--ease-out) starting:opacity-0">
              {name}
            </span>
          }
        />
      </div>
    </div>,
    document.body,
  )
}

export { avatarVariants }
