'use client'

import * as React from 'react'
import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { Checkbox } from '@uisatin/ui/checkbox'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { Tooltip } from '@uisatin/ui/tooltip'

/**
 * Permissions matrix: what each role in a workspace may do, for the admin who sets it. Roles are
 * the columns (name and member count, a sticky header row), permissions the rows (name and
 * description, a sticky first column), gathered into groups that fold. Each cell is a Checkbox
 * named "Manager: Delete projects".
 *
 * - `value` / `defaultValue` is what is saved: `{ [permissionId]: roleId[] }`, implied grants
 *   included. Toggles change a draft; a changed cell carries a dot (and "Unsaved change" in its
 *   description), and the footer says "3 unsaved changes" with Reset and Save changes. `onSave`
 *   gets the whole draft; a promise shows Save busy, a rejection shows its message (or "Couldn't
 *   save the changes") and keeps the draft. Without `onSave` there is no footer: every toggle is
 *   saved at once and reported through `onChange`. A new `value` is the saved state from then on;
 *   edits not yet saved stay on top of it.
 * - `requires`: granting a permission grants the one it needs (and that one's, and so on), and that
 *   cell reads "Included with Manage payment methods" (Tooltip and description). Revoking the
 *   base revokes what needs it. Both mark every cell they change and are read out.
 * - `locked`: a reason per permission and role (or a function) for a cell the admin can't change,
 *   shown checked or not as `value` says. It stays focusable with `aria-disabled`, and its reason
 *   is its Tooltip and its description. A base needed by a locked grant, and a grant whose base is
 *   locked off, are locked the same way.
 * - Keys: one tab stop (APG grid); arrows move between cells, Home and End along the row (with
 *   Ctrl or ⌘, to the first and last cell), Page Up and Page Down by a screenful. Column headers,
 *   row headers, group toggles and summaries are stops of their own. Space toggles a checkbox,
 *   Enter or Space folds a group. Focus scrolls clear of the sticky header and column.
 * - A group that opens fades its rows in (`--duration-base`), nothing animates height; Satin's
 *   reduced-motion rule cuts it.
 *
 * Built on Data grid's rows and cells (data-grid.css). Other props, `ref` included, go to the root.
 */

/** The words Permissions matrix says on its own. They join SatinLabels, so the app translates them there. */
export const permissionsMatrixLabels = {
  /** The grid's name when the app gives no `label`. */
  permissionsMatrixLabel: 'Permissions',
  /** The first column's header. */
  permissionsMatrixPermission: 'Permission',
  /** After a role's member count, for screen readers: "5 members". */
  permissionsMatrixMembers: (count: number): string => `${count} ${count === 1 ? 'member' : 'members'}`,
  /** A cell's checkbox: "Manager: Delete projects". */
  permissionsMatrixCell: (role: string, permission: string): string => `${role}: ${permission}`,
  /** A group's summary per role, read to screen readers only: "3 of 5". */
  permissionsMatrixGroupSummary: (granted: number, total: number): string => `${granted} of ${total}`,
  /** Why a cell is on: another permission needs it. */
  permissionsMatrixIncludedWith: (permissions: string[]): string => `Included with ${listOf(permissions)}`,
  /** A changed cell's description, next to its dot. */
  permissionsMatrixChanged: 'Unsaved change',
  /** Read out when granting one permission grants the ones it needs. */
  permissionsMatrixAlsoGranted: (role: string, permission: string, added: string[]): string =>
    `${permission} needs ${listOf(added)}, so ${added.length === 1 ? 'it was' : 'they were'} granted to ${role} too.`,
  /** Read out when revoking a permission revokes the ones that need it. */
  permissionsMatrixAlsoRevoked: (role: string, permission: string, removed: string[]): string =>
    `${listOf(removed)} ${removed.length === 1 ? 'needs' : 'need'} ${permission}, so ${removed.length === 1 ? 'it was' : 'they were'} revoked for ${role} too.`,
  /** The footer, nothing changed. */
  permissionsMatrixNoChanges: 'No unsaved changes',
  /** The footer: "3 unsaved changes". */
  permissionsMatrixUnsaved: (count: number): string => `${count} unsaved ${count === 1 ? 'change' : 'changes'}`,
  /** The footer while saving. */
  permissionsMatrixSaving: (count: number): string => `Saving ${count} ${count === 1 ? 'change' : 'changes'}…`,
  /** The footer, and read out, after a save. */
  permissionsMatrixSaved: 'Changes saved',
  /** A failed save whose error has no message of its own. */
  permissionsMatrixSaveFailed: 'Couldn’t save the changes. Try again.',
  /** Read out after Reset. */
  permissionsMatrixDiscarded: 'Changes discarded',
  permissionsMatrixReset: 'Reset',
  permissionsMatrixSave: 'Save changes',
}

type PermissionsMatrixLabels = typeof permissionsMatrixLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends PermissionsMatrixLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...permissionsMatrixLabels, ...labels }), [labels])
}

/** "A", "A and B", "A, B and C". */
function listOf(items: string[]) {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

export interface PermissionRole {
  id: string
  /** "Manager". Names the column and starts every checkbox's name in it. */
  label: string
  /** Shown in a Tooltip on the column header. */
  description?: string
  /** How many people have the role, in a Badge after its name. */
  members?: number
}

export interface Permission {
  id: string
  /** "Delete projects". */
  label: string
  /** A line under the name. */
  description?: string
  /** The id of a permission this one needs: granting this grants it, revoking it revokes this. */
  requires?: string
}

export interface PermissionGroup {
  id: string
  /** "Billing". */
  label: string
  /** What the group is about, drawn 16px and muted before its label: a card for Billing. */
  icon?: React.ReactNode
  permissions: Permission[]
}

/** Who has what: `{ [permissionId]: roleId[] }`, implied grants included. */
export type PermissionGrants = Record<string, string[]>

/** Cells the admin can't change, with the reason: `{ 'change-plan': { manager: 'Only Admins can change the plan' } }`. */
export type PermissionLocks =
  | Record<string, Record<string, string>>
  | ((permissionId: string, roleId: string) => string | false | null | undefined)

export interface PermissionsMatrixProps extends Omit<React.ComponentProps<'div'>, 'defaultValue' | 'onChange'> {
  roles: PermissionRole[]
  groups: PermissionGroup[]
  /** The saved grants, controlled. Update it in `onSave`. */
  value?: PermissionGrants
  /** The saved grants at first, uncontrolled. */
  defaultValue?: PermissionGrants
  /** Cells that can't be changed, each with its reason. */
  locked?: PermissionLocks
  /** The draft after every toggle, Reset and save. */
  onChange?: (draft: PermissionGrants) => void
  /** Saves the draft. A promise keeps Save busy; a rejection shows its message. Without it, every toggle is saved at once. */
  onSave?: (value: PermissionGrants) => void | Promise<void>
  /** The grid's name for screen readers. Default "Permissions". */
  label?: string
  /** Groups folded at first. */
  defaultCollapsedGroups?: string[]
}

/* ---------- grants as a set of "permission\nrole" keys ---------- */

const keyOf = (permission: string, role: string) => `${permission}\n${role}`

function toSet(grants: PermissionGrants | undefined) {
  const set = new Set<string>()
  for (const p in grants) for (const r of grants[p] ?? []) set.add(keyOf(p, r))
  return set
}

const signature = (grants: PermissionGrants | undefined) => (grants ? [...toSet(grants)].sort().join('\t') : '')

const messageOf = (error: unknown) =>
  error instanceof Error && error.message ? error.message : typeof error === 'string' && error ? error : undefined

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

// The first column is 260px at least, 140px below `sm` (permissions-matrix.css), so a role
// column still shows next to it on a phone; its text then ellipses, read in full all the same.
const ROLE_COLUMN = 112

type Item = { kind: 'group'; group: PermissionGroup } | { kind: 'permission'; group: PermissionGroup; permission: Permission }
type Status = { state: 'idle' | 'saving' | 'saved' } | { state: 'error'; message?: string }
type Cell = {
  on: boolean
  locked?: boolean
  implied?: boolean
  reason?: string
}

export function PermissionsMatrix({
  roles,
  groups,
  value,
  defaultValue,
  locked,
  onChange,
  onSave,
  label,
  defaultCollapsedGroups,
  className,
  ref,
  ...props
}: PermissionsMatrixProps) {
  const labels = useLabels()
  const gridId = React.useId()

  /* what is saved, and the draft on top of it */
  const [saved, setSaved] = React.useState(() => toSet(value ?? defaultValue))
  const valueSig = value === undefined ? null : signature(value)
  const [seenSig, setSeenSig] = React.useState(valueSig)
  if (valueSig !== seenSig) {
    setSeenSig(valueSig)
    if (value !== undefined) setSaved(toSet(value))
  }
  // The cells toggled away from what was saved, and what they were set to.
  const [edits, setEdits] = React.useState<Map<string, boolean>>(() => new Map())
  const draft = React.useMemo(() => {
    const out = new Set(saved)
    edits.forEach((on, k) => (on ? out.add(k) : out.delete(k)))
    return out
  }, [saved, edits])
  const changed = React.useMemo(() => {
    const out = new Set<string>()
    edits.forEach((on, k) => on !== saved.has(k) && out.add(k))
    return out
  }, [saved, edits])
  const dirty = changed.size

  const [status, setStatus] = React.useState<Status>({ state: 'idle' })
  const saving = status.state === 'saving'
  const mounted = React.useRef(true)
  React.useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // One polite region for what the matrix says. A counter re-announces the same words.
  const [message, setMessage] = React.useState({ text: '', n: 0 })
  const announce = (text: string) => setMessage((m) => ({ text, n: m.n + 1 }))

  /* the permissions, their bases and dependents */
  const byId = React.useMemo(() => {
    const map = new Map<string, Permission>()
    for (const g of groups) for (const p of g.permissions) map.set(p.id, p)
    return map
  }, [groups])
  const dependents = React.useMemo(() => {
    const map = new Map<string, Permission[]>()
    byId.forEach((p) => {
      if (p.requires && byId.has(p.requires)) map.set(p.requires, [...(map.get(p.requires) ?? []), p])
    })
    return map
  }, [byId])
  /** The permissions `id` needs, nearest first (cycles cut). */
  const basesOf = (id: string) => {
    const out: Permission[] = []
    const seen = new Set([id])
    for (let b = byId.get(id)?.requires; b && byId.has(b) && !seen.has(b); b = byId.get(b)?.requires) {
      seen.add(b)
      out.push(byId.get(b)!)
    }
    return out
  }
  /** The granted permissions that need `id`, directly or through another (cycles cut). */
  const grantedAbove = (id: string, role: string, set: Set<string>, seen = new Set([id])): Permission[] =>
    (dependents.get(id) ?? []).flatMap((d) => {
      if (seen.has(d.id) || !set.has(keyOf(d.id, role))) return []
      seen.add(d.id)
      return [d, ...grantedAbove(d.id, role, set, seen)]
    })

  const ownLock = (permission: string, role: string) =>
    (typeof locked === 'function' ? locked(permission, role) : locked?.[permission]?.[role]) || undefined

  const cellOf = (permission: string, role: string): Cell => {
    const on = draft.has(keyOf(permission, role))
    const own = ownLock(permission, role)
    if (own) return { on, locked: true, reason: own }
    if (!on) {
      // A base that is locked off can't be granted, so neither can this.
      for (const b of basesOf(permission)) {
        const reason = ownLock(b.id, role)
        if (reason && !draft.has(keyOf(b.id, role))) return { on, locked: true, reason }
      }
      return { on }
    }
    const direct = (dependents.get(permission) ?? []).filter((d) => draft.has(keyOf(d.id, role)))
    if (!direct.length) return { on }
    const reason = labels.permissionsMatrixIncludedWith(direct.map((d) => d.label))
    // Revoking would take a locked grant with it.
    if (grantedAbove(permission, role, draft).some((d) => ownLock(d.id, role))) return { on, locked: true, reason }
    return { on, implied: true, reason }
  }

  const grantsOf = (set: Set<string>): PermissionGrants => {
    const out: PermissionGrants = {}
    byId.forEach((p) => {
      out[p.id] = roles.filter((r) => set.has(keyOf(p.id, r.id))).map((r) => r.id)
    })
    return out
  }

  /** Makes `next` the draft (or, without onSave, the saved state). */
  const apply = (next: Set<string>) => {
    if (!onSave) setSaved(next)
    else {
      const nextEdits = new Map<string, boolean>()
      for (const k of new Set([...next, ...saved])) if (next.has(k) !== saved.has(k)) nextEdits.set(k, next.has(k))
      setEdits(nextEdits)
      if (status.state === 'saved' || status.state === 'error') setStatus({ state: 'idle' })
    }
    onChange?.(grantsOf(next))
  }

  const toggle = (permission: Permission, role: PermissionRole) => {
    if (cellOf(permission.id, role.id).locked) return
    const next = new Set(draft)
    const k = keyOf(permission.id, role.id)
    if (!next.has(k)) {
      next.add(k)
      const added = basesOf(permission.id).filter((b) => !next.has(keyOf(b.id, role.id)))
      added.forEach((b) => next.add(keyOf(b.id, role.id)))
      apply(next)
      if (added.length)
        announce(labels.permissionsMatrixAlsoGranted(role.label, permission.label, added.map((b) => b.label)))
    } else {
      const removed = grantedAbove(permission.id, role.id, draft)
      next.delete(k)
      removed.forEach((d) => next.delete(keyOf(d.id, role.id)))
      apply(next)
      if (removed.length)
        announce(labels.permissionsMatrixAlsoRevoked(role.label, permission.label, removed.map((d) => d.label)))
    }
  }

  const reset = () => {
    if (!dirty || saving) return
    setEdits(new Map())
    setStatus({ state: 'idle' })
    onChange?.(grantsOf(saved))
    announce(labels.permissionsMatrixDiscarded)
  }

  const save = async () => {
    if (!dirty || saving || !onSave) return
    const snapshot = draft
    setStatus({ state: 'saving' })
    try {
      await onSave(grantsOf(snapshot))
    } catch (err) {
      if (!mounted.current) return
      const text = messageOf(err)
      setStatus({ state: 'error', message: text })
      announce(text ?? labels.permissionsMatrixSaveFailed)
      return
    }
    if (!mounted.current) return
    // What was sent is saved; a toggle made while it was on its way stays an edit.
    setSaved(snapshot)
    setEdits((all) => {
      const rest = new Map<string, boolean>()
      all.forEach((on, k) => on !== snapshot.has(k) && rest.set(k, on))
      return rest
    })
    setStatus({ state: 'saved' })
    announce(labels.permissionsMatrixSaved)
  }

  /* groups that fold; rows that come into view as a group opens fade in */
  const [collapsed, setCollapsed] = React.useState(() => new Set(defaultCollapsedGroups))
  const [entering, setEntering] = React.useState<string[]>([])
  const timers = React.useRef<number[]>([])
  React.useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  const items = React.useMemo(
    () =>
      groups.flatMap((group): Item[] => [
        { kind: 'group', group },
        ...(collapsed.has(group.id) ? [] : group.permissions.map((permission): Item => ({ kind: 'permission', group, permission }))),
      ]),
    [groups, collapsed],
  )
  const count = items.length
  const colCount = roles.length + 1

  /* focus: one cell at a time (APG Grid), as in Data grid. Row 0 is the header. */
  const [active, setActive] = React.useState({ row: 0, col: 0 })
  const act = {
    row: clamp(active.row, 0, count),
    col: clamp(active.col, 0, colCount - 1),
  }
  const focusRequest = React.useRef(false)
  const tabFor = (row: number, col: number) => (act.row === row && act.col === col ? 0 : -1)
  const moveTo = (row: number, col: number) => {
    setActive({ row: clamp(row, 0, count), col: clamp(col, 0, colCount - 1) })
    focusRequest.current = true
  }

  const toggleGroup = (id: string, row: number) => {
    const open = collapsed.has(id)
    const next = new Set(collapsed)
    if (open) next.delete(id)
    else next.add(id)
    setCollapsed(next)
    setActive({ row, col: 0 })
    if (open) {
      setEntering((ids) => [...ids, id])
      timers.current.push(window.setTimeout(() => setEntering((ids) => ids.filter((x) => x !== id)), 400))
    }
  }

  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const viewportRef = React.useRef<HTMLDivElement>(null)
  const gridRef = React.useRef<HTMLDivElement>(null)
  const headRef = React.useRef<HTMLDivElement>(null)
  const cornerRef = React.useRef<HTMLDivElement>(null)
  const [sticky, setSticky] = React.useState({ top: 0, start: 0 })

  const updateEdges = React.useCallback(() => {
    const el = viewportRef.current
    const root = rootRef.current
    if (!el || !root) return
    root.toggleAttribute('data-scrolled-start', Math.abs(el.scrollLeft) > 0)
  }, [])

  React.useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const measure = () => {
      const next = {
        top: headRef.current?.offsetHeight ?? 0,
        start: cornerRef.current?.offsetWidth ?? 0,
      }
      setSticky((s) => (s.top === next.top && s.start === next.start ? s : next))
      updateEdges()
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    if (headRef.current) ro.observe(headRef.current)
    return () => ro.disconnect()
  }, [updateEdges])

  // Scrolls a cell clear of the sticky header and first column. By rectangles, as in Data grid,
  // so it is the same left to right and right to left.
  const ensureVisible = (el: HTMLElement, row: number, col: number) => {
    const vp = viewportRef.current
    if (!vp) return
    const er = (el.closest('[role="gridcell"], [role="rowheader"], [role="columnheader"]') ?? el).getBoundingClientRect()
    const vr = vp.getBoundingClientRect()
    if (row > 0) {
      const top = vr.top + (headRef.current?.offsetHeight ?? 0)
      const bottom = vr.top + vp.clientHeight
      if (er.top < top) vp.scrollTop -= top - er.top
      else if (er.bottom > bottom) vp.scrollTop += er.bottom - bottom
    }
    if (col > 0) {
      const rtl = getComputedStyle(vp).direction === 'rtl'
      const pin = cornerRef.current?.offsetWidth ?? 0
      const left = vr.left + (rtl ? 0 : pin)
      const right = vr.left + vp.clientWidth - (rtl ? pin : 0)
      if (er.left < left) vp.scrollLeft -= left - er.left
      else if (er.right > right) vp.scrollLeft += er.right - right
    }
  }

  React.useLayoutEffect(() => {
    if (!focusRequest.current) return
    focusRequest.current = false
    const el = gridRef.current?.querySelector<HTMLElement>(`[data-pos="${act.row}:${act.col}"]`)
    if (!el) return
    el.focus({ preventScroll: true })
    ensureVisible(el, act.row, act.col)
  })

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement
    // Keys from a portaled Tooltip pass through React's tree; they aren't ours.
    if (e.defaultPrevented || !gridRef.current?.contains(target) || !target.closest('[data-pos]')) return
    const rtl = getComputedStyle(target).direction === 'rtl'
    const { row, col } = act
    const pageRows = Math.max(1, Math.floor(((viewportRef.current?.clientHeight || 480) - sticky.top) / 48))
    const ctrl = e.ctrlKey || e.metaKey
    let to: [number, number] | null = null
    switch (e.key) {
      case 'ArrowRight':
        to = [row, col + (rtl ? -1 : 1)]
        break
      case 'ArrowLeft':
        to = [row, col + (rtl ? 1 : -1)]
        break
      case 'ArrowDown':
        to = [row + 1, col]
        break
      case 'ArrowUp':
        to = [row - 1, col]
        break
      case 'Home':
        to = ctrl ? [0, 0] : [row, 0]
        break
      case 'End':
        to = ctrl ? [count, colCount - 1] : [row, colCount - 1]
        break
      case 'PageDown':
        to = [Math.min(count, row + pageRows), col]
        break
      case 'PageUp':
        to = [Math.max(row === 0 ? 0 : 1, row - pageRows), col]
        break
      case ' ':
        // A header or summary cell has nothing to toggle; don't scroll the page either.
        if (target.matches('[role="gridcell"], [role="rowheader"], [role="columnheader"]')) e.preventDefault()
        break
    }
    if (to) {
      e.preventDefault()
      moveTo(to[0], to[1])
    }
  }

  const onFocus = (e: React.FocusEvent<HTMLDivElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-pos]')
    if (!el || !gridRef.current?.contains(el)) return
    const [row, col] = (el.dataset.pos ?? '').split(':').map(Number)
    if (row !== act.row || col !== act.col) setActive({ row, col })
  }

  /* descriptions: one hidden note per distinct text, pointed at by aria-describedby */
  const notes = new Map<string, string>()
  const noteId = (text: string) => {
    let id = notes.get(text)
    if (!id) notes.set(text, (id = `${gridId}-note-${notes.size}`))
    return id
  }

  const pinned = {
    'data-pinned': 'start',
    'data-pinned-edge': 'start',
    style: { insetInlineStart: 0 },
  } as const
  const template = `minmax(var(--satin-permissions-matrix-first), var(--satin-permissions-matrix-first-max)) repeat(${roles.length}, ${ROLE_COLUMN}px)`

  const header = (
    <div role="row" aria-rowindex={1} className="satin-data-grid-row">
      <div
        ref={cornerRef}
        role="columnheader"
        aria-colindex={1}
        data-pos="0:0"
        tabIndex={tabFor(0, 0)}
        {...pinned}
        className="satin-data-grid-cell px-4 text-sm font-medium text-text-muted"
      >
        {labels.permissionsMatrixPermission}
      </div>
      {roles.map((role, j) => (
        <Tooltip key={role.id} label={role.description ?? ''} open={role.description ? undefined : false}>
          <div
            role="columnheader"
            aria-colindex={j + 2}
            data-pos={`0:${j + 1}`}
            tabIndex={tabFor(0, j + 1)}
            className="satin-data-grid-cell justify-center gap-1.5 px-2 text-sm font-medium text-text-default"
          >
            <span className="truncate">{role.label}</span>
            {/* A flex item ignores the space; the header's name keeps it: "Manager 5 members". */}{' '}
            {role.members !== undefined && (
              <Badge size="sm" variant="outline" shape="rounded">
                <span aria-hidden>{role.members}</span>
                <span className="sr-only">{labels.permissionsMatrixMembers(role.members)}</span>
              </Badge>
            )}
          </div>
        </Tooltip>
      ))}
    </div>
  )

  const groupRow = (group: PermissionGroup, r: number) => {
    const open = !collapsed.has(group.id)
    return (
      <div key={`g:${group.id}`} role="row" aria-rowindex={r + 1} data-kind="group" className="satin-data-grid-row satin-permissions-matrix-group">
        <div role="rowheader" aria-colindex={1} {...pinned} className="satin-data-grid-cell px-2">
          <button
            type="button"
            data-pos={`${r}:0`}
            tabIndex={tabFor(r, 0)}
            aria-expanded={open}
            onClick={() => toggleGroup(group.id, r)}
            className={cn(
              'inline-flex max-w-full min-w-0 items-center gap-1.5 overflow-hidden rounded-md px-1.5 py-[3px] text-sm leading-[18px] font-medium whitespace-nowrap text-text-default',
              'transition-colors duration-(--duration-fast) ease-(--ease-out) focus-visible:outline-none',
              'satin-hover:bg-bg-hover satin-focus:bg-bg-hover satin-focus:[box-shadow:0_0_0_2px_var(--action-focus-ring)]',
            )}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden
              className={cn('size-4 shrink-0 text-text-muted transition-transform duration-(--duration-fast) ease-(--ease-out)', open ? 'rotate-90' : 'rtl:rotate-180')}
            >
              <path d="M6 4L10 8L6 12" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {group.icon && (
              <span aria-hidden className="grid size-4 shrink-0 place-items-center text-text-muted [&_svg]:size-4 [&_svg]:[stroke-width:1.875]">
                {group.icon}
              </span>
            )}
            <span className="truncate">{group.label}</span>
          </button>
        </div>
        {roles.map((role, j) => (
          <div
            key={role.id}
            role="gridcell"
            aria-colindex={j + 2}
            data-pos={`${r}:${j + 1}`}
            tabIndex={tabFor(r, j + 1)}
            className="satin-data-grid-cell justify-center"
          >
            {/* Not shown: the rows say it. Screen readers still hear "3 of 5" on the cell. */}
            <span className="sr-only">
              {labels.permissionsMatrixGroupSummary(
                group.permissions.filter((p) => draft.has(keyOf(p.id, role.id))).length,
                group.permissions.length,
              )}
            </span>
          </div>
        ))}
      </div>
    )
  }

  /* A permission's name cut by the narrow first column shows whole in a Tooltip. */
  const [tip, setTip] = React.useState<string | null>(null)
  const isCut = (id: string) =>
    [...(gridRef.current?.querySelectorAll<HTMLElement>(`[data-permission="${CSS.escape(id)}"] [data-slot="permissions-matrix-label"] > *`) ?? [])].some(
      (el) => el.scrollWidth > el.clientWidth,
    )

  const permissionRow = (group: PermissionGroup, permission: Permission, r: number) => (
    <div
      key={`p:${permission.id}`}
      role="row"
      aria-rowindex={r + 1}
      data-enter={entering.includes(group.id) || undefined}
      className="satin-data-grid-row"
      // Rows are Data grid's 40px; one with a description grows to its two lines.
      style={permission.description ? ({ '--satin-data-grid-row': 'auto' } as React.CSSProperties) : undefined}
    >
      <Tooltip
        label={permission.description ? `${permission.label}. ${permission.description}` : permission.label}
        side="right"
        open={tip === permission.id}
        onOpenChange={(open) => setTip(open && isCut(permission.id) ? permission.id : null)}
      >
        <div
          role="rowheader"
          aria-colindex={1}
          data-pos={`${r}:0`}
          data-permission={permission.id}
          tabIndex={tabFor(r, 0)}
          {...pinned}
          className="satin-data-grid-cell py-2 ps-9 pe-4"
        >
          <div data-slot="permissions-matrix-label" className="grid min-w-0 gap-0.5 text-sm">
            <span className="font-medium text-text-default">{permission.label}</span>
            {permission.description && <span className="text-text-muted">{permission.description}</span>}
          </div>
        </div>
      </Tooltip>
      {roles.map((role, j) => {
        const k = keyOf(permission.id, role.id)
        const cell = cellOf(permission.id, role.id)
        const isChanged = changed.has(k)
        const describedBy = [cell.reason && noteId(cell.reason), isChanged && noteId(labels.permissionsMatrixChanged)].filter(Boolean).join(' ')
        return (
          <div
            key={role.id}
            role="gridcell"
            aria-colindex={j + 2}
            className="satin-data-grid-cell justify-center"
            onClick={(e) => {
              // The whole cell is the target; the box handles its own clicks.
              if (e.target !== e.currentTarget) return
              e.currentTarget.querySelector<HTMLElement>('[data-pos]')?.focus()
              toggle(permission, role)
            }}
          >
            {/* The Tooltip's trigger is a span around the box: as the trigger itself, the box would
                take the Tooltip's data-state ("closed") in place of its own ("checked"). */}
            <Tooltip label={cell.reason ?? ''} open={cell.reason ? undefined : false}>
              <span className="inline-flex">
                <Checkbox
                  data-pos={`${r}:${j + 1}`}
                  tabIndex={tabFor(r, j + 1)}
                  aria-label={labels.permissionsMatrixCell(role.label, permission.label)}
                  aria-disabled={cell.locked || undefined}
                  aria-describedby={describedBy || undefined}
                  data-implied={cell.implied || undefined}
                  checked={cell.on}
                  onCheckedChange={() => toggle(permission, role)}
                />
              </span>
            </Tooltip>
            {/* 8px clear of the box, so the focus ring never touches it. The focus ring's colour: 3:1 on every surface, Dark too. */}
            {isChanged && (
              <span aria-hidden data-slot="permissions-matrix-dot" className="absolute start-1/2 top-1/2 ms-4 size-1.5 -translate-y-1/2 rounded-full bg-text-muted" />
            )}
          </div>
        )
      })}
    </div>
  )

  const footerText =
    status.state === 'error'
      ? (status.message ?? labels.permissionsMatrixSaveFailed)
      : saving
        ? labels.permissionsMatrixSaving(dirty)
        : dirty
          ? labels.permissionsMatrixUnsaved(dirty)
          : status.state === 'saved'
            ? labels.permissionsMatrixSaved
            : labels.permissionsMatrixNoChanges

  const rows = items.map((item, i) => (item.kind === 'group' ? groupRow(item.group, i + 1) : permissionRow(item.group, item.permission, i + 1)))

  return (
    <div
      data-slot="permissions-matrix"
      className={cn('satin-data-grid satin-permissions-matrix flex min-h-0 flex-col', className)}
      {...props}
      ref={(node: HTMLDivElement | null) => {
        rootRef.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      }}
    >
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border-subtle bg-bg-card [--border-width-default:var(--border-width-strong)]">
        <div
          ref={viewportRef}
          data-slot="permissions-matrix-viewport"
          onScroll={updateEdges}
          className="min-h-0 flex-1 overflow-auto overscroll-contain"
          style={{
            scrollPaddingTop: sticky.top,
            scrollPaddingInlineStart: sticky.start,
          }}
        >
          <div
            ref={gridRef}
            role="grid"
            aria-label={label ?? labels.permissionsMatrixLabel}
            aria-rowcount={count + 1}
            aria-colcount={colCount}
            className="satin-data-grid-grid"
            style={{ '--satin-data-grid-columns': template } as React.CSSProperties}
            onKeyDown={onKeyDown}
            onFocus={onFocus}
          >
            <div ref={headRef} role="rowgroup" className="satin-data-grid-head">
              {header}
            </div>
            <div role="rowgroup" className="satin-data-grid-body">
              {rows}
            </div>
          </div>
        </div>
        {onSave && (
          // Too narrow for the text (12rem) and both buttons on one line, the buttons take the next
          // line, at the end, and the text keeps a line of its own.
          <div data-slot="permissions-matrix-footer" className="flex flex-wrap items-center gap-2 border-t border-border-subtle py-2 ps-4 pe-2">
            <p className={cn('min-w-0 flex-[1_1_12rem] text-sm', status.state === 'error' ? 'text-text-destructive' : 'text-text-muted')}>{footerText}</p>
            <Button variant="secondary" aria-disabled={!dirty || saving} onClick={reset} className="ms-auto">
              {labels.permissionsMatrixReset}
            </Button>
            <Button aria-disabled={!dirty} loading={saving} onClick={save}>
              {labels.permissionsMatrixSave}
            </Button>
          </div>
        )}
      </div>
      <div hidden>
        {[...notes].map(([text, id]) => (
          <span key={id} id={id}>
            {text}
          </span>
        ))}
      </div>
      <span role="status" className="sr-only">
        <span key={message.n}>{message.text}</span>
      </span>
    </div>
  )
}
