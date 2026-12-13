'use client'

import * as React from 'react'
import { Checkbox } from '@uisatin/ui/checkbox'
import { cn } from '@uisatin/ui/lib/utils'

/**
 * Tree view: a file tree, a docs outline, folders to sync. Folders open and fold under a chevron,
 * one row (`selectionMode="single"`, the default) or any number (`"multiple"`, a checkbox per
 * row) is picked, and Enter or a double-click opens one (`onAction`).
 *
 * - Pointer: the chevron only opens and folds. A click on the row selects it (single) or checks
 *   it (multiple). A double-click calls `onAction(id)`, or without `onAction` opens or folds a
 *   folder; a double-click never checks twice.
 * - Multiple: checking a folder checks everything under it; a folder with some of its rows
 *   checked shows a dash (`aria-checked="mixed"`). `selected` lists every checked id, folders
 *   whose rows are all checked included; a folder id passed in checks its rows.
 * - Keys (WAI-ARIA tree, one tab stop): ↑ ↓ move, → opens a folder then goes to its first row,
 *   ← folds it then goes to its parent, Home / End, Enter acts (as a double-click), Space
 *   selects or checks, `*` opens every folder beside the focused one, and typing a name moves to it.
 * - Folders mount their rows the first time they open and fold with Free's `.satin-expand`
 *   (`inert` while folded). Folding a folder with focus inside moves focus onto the folder.
 * - Look: menu-row height, 16px indent per level, a guide line under each open folder's chevron
 *   (`guides`): border/strong at the deepest open level, border/subtle behind it, hover and selected fills as in menus, the focus ring inside the row.
 *
 * Name it with `aria-label` or `aria-labelledby`. Other props, `ref` included, go to the tree's `ul`.
 */

export interface TreeNode {
  id: string
  label: React.ReactNode
  /** What typeahead matches when `label` isn't a string. */
  textValue?: string
  /** A 16px glyph before the label: a folder, a file. */
  icon?: React.ReactNode
  /** A number after the label, in muted text: the files in a folder. */
  count?: number
  /** Anything at the row's end: a Badge, a status dot. Not interactive: the row is one target. */
  trailing?: React.ReactNode
  /** Rows under this one; an array (empty too) makes it a folder. */
  children?: TreeNode[]
  /** Can be reached and opened, not selected, checked or acted on. */
  disabled?: boolean
}

interface TreeViewBaseProps extends Omit<React.ComponentProps<'ul'>, 'children' | 'defaultValue' | 'onSelect'> {
  items: TreeNode[]
  /** Open folders' ids, controlled. */
  expanded?: string[]
  /** Folders open at first. Default: none. */
  defaultExpanded?: string[]
  onExpandedChange?: (expanded: string[]) => void
  /** Enter or a double-click on a row: open the file. Without it, those open or fold a folder. */
  onAction?: (id: string) => void
  /** Lines under each open folder's chevron, down to its last row. Default true. */
  guides?: boolean
}

export interface TreeViewSingleProps extends TreeViewBaseProps {
  /** One row selected at a time (default). */
  selectionMode?: 'single'
  selected?: string | null
  defaultSelected?: string | null
  onSelectedChange?: (selected: string | null) => void
}

export interface TreeViewMultipleProps extends TreeViewBaseProps {
  /** A checkbox per row; folders check everything under them. */
  selectionMode: 'multiple'
  /** Every checked id, folders whose rows are all checked included. */
  selected?: string[]
  defaultSelected?: string[]
  onSelectedChange?: (selected: string[]) => void
}

export type TreeViewProps = TreeViewSingleProps | TreeViewMultipleProps

/* ---------- the tree as data ---------- */

interface Entry {
  node: TreeNode
  /** Its place in the whole tree, top to bottom: element ids are built from it, never from the node's id. */
  n: number
  level: number
  parent: Entry | null
  pos: number
  size: number
}

const isFolder = (node: TreeNode) => node.children !== undefined
const textOf = (node: TreeNode) =>
  (node.textValue ?? (typeof node.label === 'string' || typeof node.label === 'number' ? String(node.label) : '')).toLowerCase()

/** Every node by id, with its level, parent and place among its siblings. */
function index(items: TreeNode[]) {
  const all = new Map<string, Entry>()
  const walk = (nodes: TreeNode[], level: number, parent: Entry | null) =>
    nodes.forEach((node, i) => {
      const entry = { node, n: all.size, level, parent, pos: i + 1, size: nodes.length }
      all.set(node.id, entry)
      if (node.children) walk(node.children, level + 1, entry)
    })
  walk(items, 1, null)
  return all
}

/** Rows a check reaches: the node and everything under it, minus disabled ones and what they hold. */
function leaves(node: TreeNode, out: string[] = []) {
  if (node.disabled) return out
  if (!node.children?.length) out.push(node.id)
  else node.children.forEach((c) => leaves(c, out))
  return out
}

type Check = boolean | 'indeterminate'

/** Each node's box from the checked ids: a row is checked when it or a folder above it is listed. */
function checks(items: TreeNode[], selected: string[]) {
  const listed = new Set(selected)
  const state = new Map<string, Check>()
  const walk = (node: TreeNode, inherited: boolean): Check => {
    const on = inherited || listed.has(node.id)
    let s: Check = on
    if (node.children?.length) {
      const kids = node.children.map((c) => walk(c, on))
      // As TablePro's group box: all, some (a dash) or none.
      s = kids.every((k) => k === true) ? true : kids.some((k) => k !== false) ? 'indeterminate' : false
    }
    state.set(node.id, s)
    return s
  }
  items.forEach((n) => walk(n, false))
  return state
}

/** A value that is controlled when `prop` is defined, and the component's own otherwise. */
function useControllable<T>(prop: T | undefined, initial: T, onChange?: (value: T) => void) {
  const [own, setOwn] = React.useState(initial)
  const controlled = prop !== undefined
  const latest = React.useRef(controlled ? prop : own)
  latest.current = controlled ? prop : own
  const change = React.useRef(onChange)
  change.current = onChange
  const set = React.useCallback(
    (next: T) => {
      latest.current = next
      if (!controlled) setOwn(next)
      change.current?.(next)
    },
    [controlled],
  )
  return [latest.current, set, latest] as const
}

/* ---------- glyph ---------- */

/** On the 24 grid at 1.875, as the iconoir icons beside it: 1.25px drawn at 16px. */
const Chevron = ({ className }: { className?: string }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
    <path d="M6 9L12 15L18 9" stroke="currentColor" strokeWidth={1.875} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/* ---------- the tree ---------- */

export function TreeView(props: TreeViewProps) {
  const {
    items,
    expanded: expandedProp,
    defaultExpanded = [],
    onExpandedChange,
    onAction,
    guides = true,
    selectionMode = 'single',
    selected: selectedProp,
    defaultSelected,
    onSelectedChange,
    className,
    onKeyDown,
    ...rest
  } = props
  const multiple = selectionMode === 'multiple'
  const baseId = React.useId()

  const entries = React.useMemo(() => index(items), [items])
  const [expandedList, setExpanded, expandedRef] = useControllable(expandedProp, defaultExpanded, onExpandedChange)
  const expanded = React.useMemo(() => new Set(expandedList), [expandedList])
  const [selected, setSelected, selectedRef] = useControllable<string | null | string[]>(
    selectedProp,
    defaultSelected ?? (multiple ? [] : null),
    onSelectedChange as ((value: string | null | string[]) => void) | undefined,
  )
  const checked = React.useMemo(
    () => (multiple ? checks(items, Array.isArray(selected) ? selected : []) : null),
    [multiple, items, selected],
  )

  // Folders that have been open: their rows stay mounted so folding can animate.
  const mounted = React.useRef(new Set<string>())
  expandedList.forEach((id) => mounted.current.add(id))

  // The rows on screen, top to bottom: what the arrow keys walk.
  const visible = React.useMemo(() => {
    const out: Entry[] = []
    const walk = (nodes: TreeNode[]) =>
      nodes.forEach((node) => {
        out.push(entries.get(node.id)!)
        if (node.children && expanded.has(node.id)) walk(node.children)
      })
    walk(items)
    return out
  }, [items, entries, expanded])

  // One tab stop: the row last focused, or the open folder it hides in, else the selected row, else the first.
  const [focusedId, setFocusedId] = React.useState<string | null>(null)
  const shown = (id: string | null | undefined) => (id ? visible.find((e) => e.node.id === id) : undefined)
  const nearestShown = (id: string | null) => {
    for (let e = id ? entries.get(id) : undefined; e; e = e.parent ?? undefined) if (shown(e.node.id)) return e.node.id
    return undefined
  }
  const tabStop =
    nearestShown(focusedId) ?? (!multiple && typeof selected === 'string' ? nearestShown(selected) : undefined) ?? visible[0]?.node.id

  const rows = React.useRef(new Map<string, HTMLLIElement>())
  const focus = (id: string | undefined) => {
    if (!id) return
    setFocusedId(id)
    rows.current.get(id)?.focus()
  }

  const toggle = (id: string, open = !expandedRef.current.includes(id)) => {
    const now = expandedRef.current
    if (open === now.includes(id)) return
    if (!open) {
      // Folding over the focused row: focus moves onto the folder before its rows go inert.
      const li = rows.current.get(id)
      if (li && li !== document.activeElement && li.contains(document.activeElement)) focus(id)
    }
    setExpanded(open ? [...now, id] : now.filter((x) => x !== id))
  }

  const select = (id: string) => {
    const entry = entries.get(id)
    if (!entry || entry.node.disabled) return
    if (!multiple) {
      if (selectedRef.current !== id) setSelected(id)
      return
    }
    // As TablePro's group box: all of its rows on → all off, else all on.
    const current = checks(items, (selectedRef.current as string[]) ?? [])
    const reach = leaves(entry.node)
    const on = new Set([...current].filter(([, s]) => s === true).map(([k]) => k))
    const leafOn = new Set([...on].filter((k) => !entries.get(k)!.node.children?.length))
    const all = reach.every((k) => leafOn.has(k))
    reach.forEach((k) => (all ? leafOn.delete(k) : leafOn.add(k)))
    const next = checks(items, [...leafOn])
    // In tree order, top to bottom.
    setSelected([...entries.keys()].filter((k) => next.get(k) === true))
  }

  const act = (id: string) => {
    const node = entries.get(id)?.node
    if (!node) return
    if (onAction && !node.disabled) onAction(id)
    else if (isFolder(node)) toggle(id)
    else select(id)
  }

  // Typeahead: letters typed within half a second build one prefix.
  const typed = React.useRef({ text: '', at: 0 })
  const typeahead = (key: string, from: string) => {
    const now = Date.now()
    const text = (now - typed.current.at < 500 ? typed.current.text : '') + key.toLowerCase()
    typed.current = { text, at: now }
    const start = visible.findIndex((e) => e.node.id === from)
    // A fresh letter looks after the focused row; a longer prefix may still match it.
    const order = [...visible.slice(start + (text.length === 1 ? 1 : 0)), ...visible.slice(0, start + (text.length === 1 ? 1 : 0))]
    const hit = order.find((e) => textOf(e.node).startsWith(text))
    if (hit) focus(hit.node.id)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLUListElement>) => {
    onKeyDown?.(e)
    if (e.defaultPrevented || !tabStop) return
    const at = visible.findIndex((v) => v.node.id === tabStop)
    const entry = visible[at]
    const { node } = entry
    const open = expanded.has(node.id)
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
    const key = rtl && e.key === 'ArrowRight' ? 'ArrowLeft' : rtl && e.key === 'ArrowLeft' ? 'ArrowRight' : e.key
    let handled = true
    if (key === 'ArrowDown') focus(visible[at + 1]?.node.id)
    else if (key === 'ArrowUp') focus(visible[at - 1]?.node.id)
    else if (key === 'Home') focus(visible[0]?.node.id)
    else if (key === 'End') focus(visible[visible.length - 1]?.node.id)
    else if (key === 'ArrowRight') {
      if (isFolder(node) && !open) toggle(node.id, true)
      else if (open) focus(node.children?.[0]?.id)
    } else if (key === 'ArrowLeft') {
      if (open) toggle(node.id, false)
      else focus(entry.parent?.node.id)
    } else if (key === 'Enter') act(node.id)
    else if (key === ' ' && !(typed.current.text && Date.now() - typed.current.at < 500)) select(node.id)
    else if (key === '*') {
      const siblings = entry.parent ? entry.parent.node.children! : items
      const add = siblings.filter((s) => isFolder(s) && !expanded.has(s.id)).map((s) => s.id)
      if (add.length) setExpanded([...expandedRef.current, ...add])
    } else if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) typeahead(key, node.id)
    else handled = false
    if (handled) e.preventDefault()
  }

  const renderNodes = (nodes: TreeNode[]): React.ReactNode =>
    nodes.map((node) => {
      const { n, level, pos, size } = entries.get(node.id)!
      const folder = isFolder(node)
      const open = folder && expanded.has(node.id)
      const state = checked?.get(node.id)
      // From its place, not its id: ids like "a b" and "a_b" would meet once made safe for HTML.
      const labelId = `${baseId}-${n}`
      return (
        <li
          key={node.id}
          ref={(el) => {
            if (el) rows.current.set(node.id, el)
            else rows.current.delete(node.id)
          }}
          role="treeitem"
          data-slot="tree-view-item"
          aria-level={level}
          aria-setsize={size}
          aria-posinset={pos}
          aria-expanded={folder ? open : undefined}
          aria-selected={multiple ? undefined : selected === node.id}
          aria-checked={state === undefined ? undefined : state === 'indeterminate' ? 'mixed' : state}
          aria-disabled={node.disabled || undefined}
          aria-labelledby={labelId}
          tabIndex={node.id === tabStop ? 0 : -1}
          onFocus={(e) => {
            if (e.target === e.currentTarget) setFocusedId(node.id)
          }}
          className="outline-none"
        >
          <div
            data-slot="tree-view-row"
            data-selected={!multiple && selected === node.id ? '' : undefined}
            data-disabled={node.disabled ? '' : undefined}
            // 8px in, then 16px a level: a chevron's centre sits at 16px × its level.
            style={{ paddingInlineStart: (level - 1) * 16 + 8 }}
            className={cn(
              'flex min-h-menu-row cursor-pointer items-center gap-1.5 rounded-lg pe-2 text-sm text-text-default select-none',
              'transition-colors duration-(--duration-fast) ease-(--ease-out) satin-hover:bg-bg-hover data-[selected]:bg-bg-selected',
              'data-[disabled]:cursor-default data-[disabled]:opacity-50',
            )}
            onClick={(e) => {
              // The second click of a double-click is the double-click's, not another toggle.
              if (e.detail < 2) select(node.id)
            }}
            onDoubleClick={() => act(node.id)}
          >
            <span
              aria-hidden
              data-slot="tree-view-chevron"
              className="flex size-4 shrink-0 items-center justify-center"
              onClick={(e) => {
                if (!folder) return
                e.stopPropagation()
                if (e.detail < 2) toggle(node.id)
              }}
              onDoubleClick={(e) => folder && e.stopPropagation()}
            >
              {folder && (
                <Chevron className={cn('shrink-0 text-text-muted transition-transform duration-(--duration-base) ease-(--ease-out)', !open && '-rotate-90 rtl:rotate-90')} />
              )}
            </span>
            {multiple && (
              // Drawn only: the row is the checkbox (aria-checked), so the box takes no focus or clicks.
              <Checkbox checked={state ?? false} tabIndex={-1} aria-hidden className="pointer-events-none" />
            )}
            {node.icon && (
              <span className="flex size-5 shrink-0 items-center justify-center text-text-muted [&_svg]:size-4 [&_svg]:[stroke-width:1.875]">
                {node.icon}
              </span>
            )}
            <span id={labelId} className="min-w-0 flex-1 truncate">
              {node.label}
              {node.count !== undefined && <span className="ms-1.5 text-text-muted">{node.count}</span>}
            </span>
            {node.trailing}
          </div>
          {folder && mounted.current.has(node.id) && (
            // Free's expander: the rows open down from under the folder; folded, they leave tab order at once.
            <div data-state={open ? 'open' : 'closed'} inert={!open || undefined} className="satin-expand">
              <div>
                <div className="relative">
                  {guides && (
                    // Under this folder's chevron, centred on it: 16px wide at its 16px × level.
                    <span aria-hidden className="pointer-events-none absolute inset-y-0 flex w-4 justify-center" style={{ insetInlineStart: (level - 1) * 16 + 8 }}>
                      {/* The deepest open level's line leads (border/strong); a folder with an open
                          folder inside steps back to border/subtle, so the eye follows the innermost one. */}
                      <span
                        data-slot="tree-view-guide"
                        data-deepest={node.children!.some((c) => isFolder(c) && expanded.has(c.id)) ? undefined : ''}
                        className="w-(--border-width-default) bg-border-subtle transition-colors duration-(--duration-fast) ease-(--ease-out) data-[deepest]:bg-border-strong"
                      />
                    </span>
                  )}
                  <ul role="group" className="m-0 list-none p-0">
                    {renderNodes(node.children!)}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </li>
      )
    })

  return (
    <ul
      role="tree"
      data-slot="tree-view"
      className={cn('m-0 flex list-none flex-col p-0', className)}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      {renderNodes(items)}
    </ul>
  )
}
