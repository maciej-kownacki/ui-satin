'use client'

import * as React from 'react'
import { DropdownMenu as DropdownPrimitive } from 'radix-ui'
import { ArrowLeft, ArrowRight, HalfMoon, SunLight, Xmark } from 'iconoir-react'
import { Avatar } from '@uisatin/ui/avatar'
import { Button } from '@uisatin/ui/button'
import { DropdownMenu, menuItemClass, type DropdownMenuProps } from '@uisatin/ui/dropdown'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { useSlidingIndicator } from '@uisatin/ui/sliding-indicator'
import { useStepSlide } from '@uisatin/ui/step-slide'

/**
 * ProfileMenu, 1:1 with the uiKit profile menu (4436:11592): the Dropdown menu an account
 * button opens, in the Free menu's surface (255 wide, radius-xl, bg/popover), in sections split
 * by border/subtle rules that run from edge to edge (border/default in dark, where subtle is lost on
 * the popover).
 *
 * - The person: a 32px round picture (`user.avatar`, or an Avatar with their initials), their
 *   name (13/16 medium, text/default) and email (Body/xs 12/18, text/muted), 12 × 8 padding.
 * - Workspaces (`workspaces`): a 24px "Workspaces" header in Label/xs text/muted, then a 32px
 *   row per workspace, 8px in: a 16px logo, the name (13/16 medium) and its Badges on the right.
 *   Choosing one runs `onWorkspaceSelect`.
 * - Theme (`onThemeChange`): "Theme" across from a small segmented control (24 high, bg/muted,
 *   radius-sm, 2px in) with a sun and a moon; the selected one sits on
 *   component/segmented-selected with the shadcn xs shadow, which slides between them like
 *   Segmented control's pill. The two are `menuitemradio`s: the arrow keys reach them and
 *   choosing one keeps the menu open.
 * - The menu's own rows (`children`): `ProfileMenuItem`s, 32 high, 13px medium labels after a
 *   16px text/muted icon.
 * - Tips (`tips`): a banner across the menu's foot, 8 below the last row, over its edges (a 1px
 *   border/default, the shadcn md shadow, the bottom corners radius-xl) with Banner's mesh glow.
 *   "1/3 tips" (Label/xs, text/subtle) over the tip (13/18 medium), then previous and next
 *   (secondary xs icon buttons), a close (`onTipsDismiss`) in the corner, and along the bottom
 *   edge a 4px bg/muted track whose action/primary/bg fill runs while a tip shows.
 *
 * Tips change on their own every `tipInterval` ms (6000): the bar fills, then the next tip
 * comes in, after the last one the first. They change with Decision card's step slide
 * (step-slide.tsx: the old and new tip cross on one track a banner wide, fading, while the
 * banner eases to the new height, 360 ms on cubic-bezier(0.22, 1, 0.36, 1)). Previous and next
 * go back and forth the same way and start the bar again. While the pointer is over the banner,
 * or focus is in it, the bar stops where it is and nothing changes. Under reduced motion tips
 * change only from the buttons, at once, and the bar shows how far through the tips you are.
 * While they change on their own the tip isn't announced; with focus in the banner (the clock
 * stopped) a changed tip is read politely.
 *
 * Other props, `ref` included, go to the menu's panel, as on DropdownMenu.
 */

/** The words the Profile menu says on its own. They join SatinLabels, so the app translates them there. */
export const profileMenuLabels = {
  /** The workspaces' header. */
  profileWorkspaces: 'Workspaces',
  /** The theme row's label. */
  profileTheme: 'Theme',
  /** The theme segments' names. */
  profileThemeLight: 'Light',
  profileThemeDark: 'Dark',
  /** The tips banner's name. */
  profileTips: 'Tips',
  /** Over the tip: "1/3 tips". */
  profileTipCount: (index: number, count: number) => `${index}/${count} tips`,
  /** The banner's buttons. */
  profilePreviousTip: 'Previous tip',
  profileNextTip: 'Next tip',
  profileDismissTips: 'Hide tips',
}

type ProfileMenuLabels = typeof profileMenuLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends ProfileMenuLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...profileMenuLabels, ...labels }), [labels])
}

// The tips banner's glow (uiKit 4436:11633 / 4436:11635): a light one in Multiply, a dark one in
// Screen, so it follows the theme, like Banner's (@uisatin/ui/banner-mesh). Figma's export resized
// to a quarter of 2× (128px for the 255px banner, Lanczos), WebP quality 85, alpha 90.
const MESH = {
  light: 'data:image/webp;base64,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',
  dark: 'data:image/webp;base64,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',
}

/** How long a tip shows before the next, ms. */
const TIP_MS = 6000

const REDUCED = '(prefers-reduced-motion: reduce)'
const subscribeMotion = (onChange: () => void) => {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const list = window.matchMedia(REDUCED)
  list.addEventListener('change', onChange)
  return () => list.removeEventListener('change', onChange)
}
const useReducedMotion = () =>
  React.useSyncExternalStore(
    subscribeMotion,
    () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(REDUCED).matches,
    () => false,
  )

/* ---------- types ---------- */

export interface ProfileMenuUser {
  name: string
  email?: string
  /** A 32px picture: an `<img>`, or an `Avatar`. Left out, an Avatar with the name's initials. */
  avatar?: React.ReactNode
}

export interface ProfileMenuWorkspace {
  id: string
  name: string
  /** A 16px mark before the name. */
  logo?: React.ReactNode
  /** Small Badges after the name: the plan, the number of members. */
  badges?: React.ReactNode
}

export type ProfileMenuTheme = 'light' | 'dark'

export interface ProfileMenuProps extends Omit<DropdownMenuProps, 'children'> {
  /** Who is signed in, at the top. */
  user: ProfileMenuUser
  /** The workspaces to switch between, under a "Workspaces" header. */
  workspaces?: ProfileMenuWorkspace[]
  onWorkspaceSelect?: (id: string) => void
  /** The theme the segmented control shows. */
  theme?: ProfileMenuTheme
  /** Shows the theme row; runs with the theme picked there. The menu stays open. */
  onThemeChange?: (theme: ProfileMenuTheme) => void
  /** The menu's own rows: `ProfileMenuItem`s (Help, Settings, Sign out). */
  children?: React.ReactNode
  /** Tips for the banner at the foot, one at a time. Leave out for no banner. */
  tips?: React.ReactNode[]
  /** How long each tip shows before the next one comes in, ms. */
  tipInterval?: number
  /** Shows the banner's close button; runs when it's pressed. Stop passing `tips` to hide it. */
  onTipsDismiss?: () => void
}

/* ---------- the menu ---------- */

/**
 * A rule from edge to edge of the menu, over its 4px padding. It sits on the bottom edge of the
 * section above, taking no height of its own, as Figma's divider vectors do.
 */
function Rule() {
  return (
    <DropdownPrimitive.Separator
      data-slot="profile-menu-rule"
      className="-mx-1 -mt-(--border-width-default) shrink-0 border-t border-border-subtle dark:border-border-default"
    />
  )
}

/** The 24px section header (Figma `groupLabel`): Label/xs in text/muted, 8px in, nearer the rows below. */
const headerClass = 'flex h-6 shrink-0 items-start px-2 pt-2 text-xs leading-3 font-medium tracking-normal text-text-muted'

export function ProfileMenu({
  user,
  workspaces,
  onWorkspaceSelect,
  theme = 'light',
  onThemeChange,
  children,
  tips,
  tipInterval = TIP_MS,
  onTipsDismiss,
  className,
  ...props
}: ProfileMenuProps) {
  const labels = useLabels()
  const sections: React.ReactNode[] = []
  if (workspaces?.length) {
    sections.push(
      <Workspaces key="workspaces" workspaces={workspaces} label={labels.profileWorkspaces} onSelect={onWorkspaceSelect} />,
    )
  }
  if (onThemeChange) sections.push(<ThemeRow key="theme" theme={theme} onThemeChange={onThemeChange} labels={labels} />)
  if (React.Children.toArray(children).length) {
    sections.push(
      <DropdownPrimitive.Group key="items" data-slot="profile-menu-items" className="flex flex-col pt-2">
        {children}
      </DropdownPrimitive.Group>,
    )
  }
  const hasTips = !!tips?.length

  return (
    <DropdownMenu
      {...props}
      // DropdownMenu sets its own data-slot, so the profile menu marks itself with this.
      data-profile-menu=""
      // Rows sit flush, the rules and sections space them; the person's row starts at the top edge. The tips banner covers the menu's
      // edges, so nothing clips it; a profile menu is short enough to need no scroll.
      className={cn('gap-0 pt-0', hasTips ? 'overflow-visible pb-0' : 'pb-1', className)}
    >
      {/* With the banner over its edge the panel can't scroll itself, so everything above the
          banner scrolls here when the menu is capped at the space left on screen. It reaches over
          the panel's 4px padding, so the rules still run edge to edge. */}
      <div
        data-slot="profile-menu-body"
        className={cn('-mx-1 flex min-h-0 flex-col px-1', hasTips && 'flex-1 overflow-y-auto')}
      >
        <ProfileHeader user={user} />
        {sections.map((section, i) => (
          <React.Fragment key={i}>
            <Rule />
            {/* The first section stands 8px off the person's rule (Figma's group gap). */}
            {i === 0 ? <div aria-hidden className="h-2 shrink-0" /> : null}
            {section}
          </React.Fragment>
        ))}
      </div>
      {hasTips ? (
        <TipsBanner tips={tips!} interval={tipInterval} onDismiss={onTipsDismiss} labels={labels} />
      ) : null}
    </DropdownMenu>
  )
}

/* ---------- the person ---------- */

function initialsOf(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '')).toUpperCase()
}

function ProfileHeader({ user }: { user: ProfileMenuUser }) {
  return (
    <DropdownPrimitive.Label asChild>
      <div data-slot="profile-menu-user" className="flex shrink-0 items-center gap-2 px-2 py-3">
        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center overflow-clip rounded-full [&>img]:size-full [&>img]:object-cover"
        >
          {user.avatar ?? <Avatar initials={initialsOf(user.name)} size={32} />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm leading-4 font-medium text-text-default">{user.name}</span>
          {user.email ? <span className="truncate text-xs text-text-muted">{user.email}</span> : null}
        </span>
      </div>
    </DropdownPrimitive.Label>
  )
}

/* ---------- workspaces ---------- */

function Workspaces({
  workspaces,
  label,
  onSelect,
}: {
  workspaces: ProfileMenuWorkspace[]
  label: string
  onSelect?: (id: string) => void
}) {
  const labelId = React.useId()
  return (
    <DropdownPrimitive.Group data-slot="profile-menu-workspaces" aria-labelledby={labelId} className="flex flex-col pb-2">
      <DropdownPrimitive.Label id={labelId} className={headerClass}>
        {label}
      </DropdownPrimitive.Label>
      {workspaces.map((w) => (
        <DropdownPrimitive.Item
          key={w.id}
          data-slot="profile-menu-workspace"
          textValue={w.name}
          onSelect={() => onSelect?.(w.id)}
          // 32 high, 8px in: the 20px Badges fit inside the row's height.
          className={cn(menuItemClass, 'h-8 min-h-8 px-2 py-0')}
        >
          {w.logo ? (
            <span aria-hidden className="grid size-4 shrink-0 place-items-center [&>*]:max-h-4 [&>*]:max-w-4">
              {w.logo}
            </span>
          ) : null}
          <span className="min-w-0 flex-1 truncate text-sm leading-4 font-medium text-text-default">{w.name}</span>
          {w.badges ? <span className="flex shrink-0 items-center gap-1">{w.badges}</span> : null}
        </DropdownPrimitive.Item>
      ))}
    </DropdownPrimitive.Group>
  )
}

/* ---------- theme ---------- */

function ThemeRow({
  theme,
  onThemeChange,
  labels,
}: {
  theme: ProfileMenuTheme
  onThemeChange: (theme: ProfileMenuTheme) => void
  labels: ProfileMenuLabels
}) {
  const labelId = React.useId()
  const trackRef = React.useRef<HTMLDivElement>(null)
  // The selected segment's card slides between them, as in Segmented control.
  const pill = useSlidingIndicator(trackRef, '[data-state="checked"]', theme)
  const segments: { value: ProfileMenuTheme; label: string; icon: React.ReactNode }[] = [
    { value: 'light', label: labels.profileThemeLight, icon: <SunLight /> },
    { value: 'dark', label: labels.profileThemeDark, icon: <HalfMoon /> },
  ]
  return (
    <div data-slot="profile-menu-theme" className="flex shrink-0 items-center py-2">
      <span id={labelId} className="min-w-0 flex-1 px-2 py-1 text-xs leading-3 font-medium tracking-normal text-text-muted">
        {labels.profileTheme}
      </span>
      <div className="shrink-0 px-2">
        <DropdownPrimitive.RadioGroup
          ref={trackRef}
          aria-labelledby={labelId}
          value={theme}
          onValueChange={(v) => onThemeChange(v as ProfileMenuTheme)}
          className="relative isolate flex h-6 items-center gap-0.5 rounded-sm bg-bg-muted px-0.5"
        >
          <span
            ref={pill.ref}
            aria-hidden
            className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 z-0 rounded-xs bg-component-segmented-selected opacity-0 [box-shadow:0_1px_2px_0_var(--effect-shadow-xs)]"
          />
          {segments.map((s) => (
            <DropdownPrimitive.RadioItem
              key={s.value}
              value={s.value}
              aria-label={s.label}
              // Picking a theme keeps the menu open, so the change shows around it.
              onSelect={(e) => e.preventDefault()}
              className={cn(
                'relative z-10 grid h-5 cursor-pointer place-items-center rounded-xs px-2.5 text-text-muted outline-none select-none',
                // The icon's colour only: the stand-in fill below goes the moment the card is
                // measured (before the menu first paints), so it never fades out over the card.
                'transition-[color] duration-(--duration-fast) ease-(--ease-out)',
                'data-[highlighted]:text-text-default data-[state=checked]:text-text-default',
                'focus-visible:[box-shadow:0_0_0_2px_var(--action-focus-ring)]',
                '[&_svg]:pointer-events-none [&_svg]:size-icon-size-sm [&_svg]:[stroke-width:1.5]',
                // Before the card is measured (server render), the selected segment paints its own.
                !pill.ready &&
                  'data-[state=checked]:bg-component-segmented-selected data-[state=checked]:[box-shadow:0_1px_2px_0_var(--effect-shadow-xs)]',
              )}
            >
              {s.icon}
            </DropdownPrimitive.RadioItem>
          ))}
        </DropdownPrimitive.RadioGroup>
      </div>
    </div>
  )
}

/* ---------- rows ---------- */

export interface ProfileMenuItemProps extends Omit<React.ComponentProps<typeof DropdownPrimitive.Item>, 'children'> {
  label: string
  /** A 16px icon before the label. */
  icon?: React.ReactNode
}

/** One of the menu's own rows (Figma `DropdownMenu/Item`): 32 high, a 16px icon, a 13px medium label. */
export function ProfileMenuItem({ label, icon, className, ...props }: ProfileMenuItemProps) {
  return (
    <DropdownPrimitive.Item data-slot="profile-menu-item" textValue={label} className={cn(menuItemClass, className)} {...props}>
      {icon ? (
        <span aria-hidden className="grid size-4 shrink-0 place-items-center text-text-muted [&_svg]:size-4 [&_svg]:[stroke-width:1.875]">
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 truncate text-sm leading-4 font-medium text-text-default">{label}</span>
    </DropdownPrimitive.Item>
  )
}

/* ---------- tips ---------- */

/** The shadcn md shadow, as on Banner. */
const SHADOW = '[box-shadow:0_2px_4px_-2px_var(--effect-shadow-sm),0_4px_6px_-1px_var(--effect-shadow-sm)]'

function TipsBanner({
  tips,
  interval,
  onDismiss,
  labels,
}: {
  tips: React.ReactNode[]
  interval: number
  onDismiss?: () => void
  labels: ProfileMenuLabels
}) {
  const count = tips.length
  const reduced = useReducedMotion()
  // `step` only counts up or down, so going past the last tip to the first still slides forward.
  const [step, setStep] = React.useState(0)
  const index = ((step % count) + count) % count
  const [hovered, setHovered] = React.useState(false)
  const [focused, setFocused] = React.useState(false)
  const paused = hovered || focused
  const auto = count > 1 && !reduced

  const bannerRef = React.useRef<HTMLDivElement>(null)
  const tipRef = React.useRef<HTMLDivElement>(null)
  useStepSlide(String(step), step, bannerRef, () => [tipRef.current])

  const go = (by: number) => setStep((s) => s + by)
  const keepOpen = (by: number) => (e: Event) => {
    e.preventDefault()
    go(by)
  }

  return (
    <div
      ref={bannerRef}
      role="group"
      aria-label={labels.profileTips}
      data-slot="profile-menu-tips"
      data-paused={paused || undefined}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
      className={cn(
        // Over the menu's 4px padding and its edge, so the banner's own edge is the menu's.
        'relative isolate mx-[calc(-1*(var(--spacing)+var(--border-width-default)))] mt-2 -mb-(--border-width-default)',
        'flex shrink-0 flex-col items-start gap-3 rounded-b-xl border border-border-default bg-bg-popover px-3 pt-3 pb-4',
        SHADOW,
      )}
    >
      {/* The glow and the bar paint over the banner's edge, clipped to its outer corners. */}
      <span aria-hidden className="pointer-events-none absolute -inset-px -z-10 overflow-clip rounded-b-xl">
        <img src={MESH.light} alt="" className="absolute inset-0 size-full max-w-none object-cover mix-blend-multiply" />
        <img src={MESH.dark} alt="" className="absolute inset-0 size-full max-w-none object-cover mix-blend-screen" />
        {count > 1 ? (
          <span data-slot="profile-menu-tips-track" className="absolute inset-x-0 bottom-0 h-1 bg-bg-muted">
            <span
              key={auto ? step : 'still'}
              data-slot="profile-menu-tips-progress"
              data-state={auto ? (paused ? 'paused' : 'running') : 'still'}
              className={cn('absolute inset-0 origin-left bg-action-primary-bg rtl:origin-right', auto && 'satin-profile-tip')}
              style={
                auto
                  ? { animationDuration: `${interval}ms`, animationPlayState: paused ? 'paused' : 'running' }
                  : { transform: `scaleX(${(index + 1) / count})` }
              }
              onAnimationEnd={(e) => {
                if (e.target === e.currentTarget) go(1)
              }}
            />
          </span>
        ) : null}
      </span>

      {/* The step slide's box: the tip is its only child (step-slide.tsx). */}
      {/* A changed tip is read, count and tip together, only while the clock is stopped (focus or
          the pointer in the banner), never as it changes on its own. The leaving copy is hidden. A
          `group`, since inside a menu only groups, items and separators may carry ARIA. */}
      <div role="group" className="relative w-full" aria-live={auto && !paused ? 'off' : 'polite'} aria-atomic="true">
        <div
          ref={tipRef}
          data-slot="profile-menu-tip"
          className="flex w-full flex-col gap-1"
        >
          {count > 1 ? (
            <span className="text-xs leading-3 font-medium tracking-normal text-text-subtle">
              {labels.profileTipCount(index + 1, count)}
            </span>
          ) : null}
          <div className="text-sm leading-[18px] font-medium text-text-default [&_kbd]:align-top">{tips[index]}</div>
        </div>
      </div>

      {count > 1 ? (
        <div className="flex items-center gap-1">
          <DropdownPrimitive.Item asChild onSelect={keepOpen(-1)}>
            <Button variant="secondary" size="xs" iconOnly aria-label={labels.profilePreviousTip} className="rtl:[&_svg]:-scale-x-100">
              <ArrowLeft aria-hidden />
            </Button>
          </DropdownPrimitive.Item>
          <DropdownPrimitive.Item asChild onSelect={keepOpen(1)}>
            <Button variant="secondary" size="xs" iconOnly aria-label={labels.profileNextTip} className="rtl:[&_svg]:-scale-x-100">
              <ArrowRight aria-hidden />
            </Button>
          </DropdownPrimitive.Item>
        </div>
      ) : null}

      {onDismiss ? (
        <DropdownPrimitive.Item
          asChild
          onSelect={(e) => {
            e.preventDefault()
            // The banner goes; focus stays in the menu instead of falling to the page.
            const menu = bannerRef.current?.closest<HTMLElement>('[role="menu"]')
            onDismiss()
            menu?.focus()
          }}
        >
          <Button
            variant="tertiary"
            size="xs"
            iconOnly
            aria-label={labels.profileDismissTips}
            className="absolute end-0.5 top-0.5"
          >
            <Xmark aria-hidden />
          </Button>
        </DropdownPrimitive.Item>
      ) : null}
    </div>
  )
}
