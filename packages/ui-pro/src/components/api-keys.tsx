'use client'

import * as React from 'react'
import { Check, Copy, Plus } from 'iconoir-react'
import { Alert } from '@uisatin/ui/alert'
import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { Checkbox } from '@uisatin/ui/checkbox'
import { Dialog } from '@uisatin/ui/dialog'
import { FieldGroup } from '@uisatin/ui/field-group'
import { FormField } from '@uisatin/ui/form-field'
import { Input } from '@uisatin/ui/input'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { List } from '@uisatin/ui/list'
import { dateTimeFormat, daysBetween, relativeTimeFormat, useRelativeClock } from '@uisatin/ui/relative-time'
import { Select, type SelectOption } from '@uisatin/ui/select'
import { Table, type Column } from '@uisatin/ui/table'

/**
 * API keys: the keys a workspace gives scripts, CI and integrations, for a developer who creates
 * one, copies it once and revokes it safely.
 *
 * - The list is Free's Table in five columns: Name (the key's prefix, masked, and when it was
 *   created under it), Scopes (Badges that wrap), Last used ("2 hr ago", "Never"), Expires (the
 *   date; an amber "Expires in 5 days" Badge within 14 days, a red "Expired" one after) and
 *   Revoke. A revoked key stays muted with a "Revoked" Badge and no action. Under 680px of its
 *   own width (a ResizeObserver, one layout at a time) the rows stack in a card: the name with
 *   Revoke on its line, then the key, the Scopes and the last use and expiry, each line wrapping
 *   whole items. Under 400px Create key moves under the heading.
 * - Create key opens a Dialog: Name, Scopes (a fieldset of Checkboxes with descriptions) and
 *   Expiration, checked on submit. `onCreate` returns a promise; while it runs the button spins
 *   and the Dialog stays open (no close button, Cancel and Escape wait), since the secret shows
 *   only there; a rejection keeps what was typed and says so. Then the same Dialog
 *   shows the secret, once: a read-only mono box that wraps, so the whole key shows (focused,
 *   selected on focus), a note to store it, and Copy in the footer. A click outside doesn't close this step; Escape, the close button and
 *   Done do, and the secret is forgotten. Focus goes back to Create key (without scrolling) and
 *   the new row lights up once (opacity only).
 * - Revoke asks first in a destructive Dialog. `onRevoke` may return a promise (the button
 *   spins and the Dialog stays open until it settles; a rejection keeps it open and says so).
 *   Focus then goes to the next row's Revoke, or the one before, or Create key.
 *
 * Add the new key to `keys` (at the top) in `onCreate`, and mark it `revoked` or take it out in
 * `onRevoke`: the list shows `keys` as given. A request that settles after the component is gone
 * is dropped. Toasts are the app's: the component calls back and announces. Times are worked out
 * from `now` when it's given, else from the page's clock. Every word comes from SatinLabels.
 * Other props, `ref` included, go to the root `div`.
 */

/** The words API keys say on their own. They join SatinLabels, so the app translates them there. */
export const apiKeysLabels = {
  /** The table's name when there is no `label`. */
  apiKeys: 'API keys',
  apiKeysCreate: 'Create key',
  apiKeysColumnName: 'Name',
  apiKeysColumnScopes: 'Scopes',
  apiKeysColumnLastUsed: 'Last used',
  apiKeysColumnExpires: 'Expires',
  /** The Revoke column's header, for screen readers only. */
  apiKeysColumnActions: 'Actions',
  /** Read in place of the masked key "sat_live_4f2a••••". */
  apiKeysKeyStartsWith: (prefix: string): string => `Key starts with ${prefix}`,
  /** After the masked key: "Created Mar 4, 2026". */
  apiKeysCreatedOn: (date: string): string => `Created ${date}`,
  /** Last used, for a key never used. */
  apiKeysNeverUsed: 'Never',
  /** A narrow row's last use: "Last used 2 hr ago". */
  apiKeysLastUsed: (when: string): string => `Last used ${when}`,
  apiKeysNeverUsedLong: 'Never used',
  /** Expires, for a key without an end. */
  apiKeysNoExpiry: 'Never',
  apiKeysNoExpiryLong: 'Never expires',
  /** A narrow row's expiry: "Expires Mar 13, 2027". */
  apiKeysExpiresOn: (date: string): string => `Expires ${date}`,
  /** The amber Badge within 14 days. `when` is relative, in `dateLocale`: "in 5 days", "tomorrow", "today". */
  apiKeysExpiresSoon: (when: string, days: number): string => (days >= 0 ? `Expires ${when}` : 'Expired'),
  apiKeysExpired: 'Expired',
  apiKeysRevokedBadge: 'Revoked',
  apiKeysRevoke: 'Revoke',
  /** Revoke's accessible name in a row. */
  apiKeysRevokeKey: (name: string): string => `Revoke ${name}`,
  apiKeysEmpty: 'No API keys yet.',
  /** The create Dialog. */
  apiKeysCreateTitle: 'Create API key',
  apiKeysNameLabel: 'Name',
  apiKeysNamePlaceholder: 'e.g. GitHub Actions',
  apiKeysNameRequired: 'Give the key a name.',
  apiKeysScopesLegend: 'Scopes',
  apiKeysScopesRequired: 'Pick at least one scope.',
  apiKeysExpirationLabel: 'Expiration',
  /** An expiration option: "30 days", "1 year". */
  apiKeysExpirationDays: (days: number): string =>
    days % 365 === 0 ? (days === 365 ? '1 year' : `${days / 365} years`) : days === 1 ? '1 day' : `${days} days`,
  apiKeysExpirationNever: 'Never',
  /** Under Expiration: the day the key stops working. */
  apiKeysExpirationHint: (date: string): string => `The key stops working on ${date}.`,
  apiKeysExpirationNeverHint: 'The key works until you revoke it.',
  apiKeysCreateFailed: 'Couldn’t create the key. Try again.',
  /** The same Dialog, once the key exists. */
  apiKeysRevealTitle: 'Copy your new key',
  apiKeysRevealDescription: (name: string): string => `“${name}” is ready to use.`,
  apiKeysSecretLabel: 'Secret key',
  apiKeysSecretNote: 'Store it somewhere safe. You won’t be able to see it again.',
  /** Shown and read out when the clipboard refuses; the key is selected in its field. */
  apiKeysCopyFailed: 'Couldn’t copy. The key is selected, so copy it with ⌘C or Ctrl+C.',
  /** Read out when the secret shows. */
  apiKeysKeyCreated: 'Key created',
  /** The revoke Dialog. */
  apiKeysRevokeTitle: (name: string): string => `Revoke “${name}”?`,
  apiKeysRevokeBody: 'Apps using this key stop working immediately. This can’t be undone.',
  apiKeysRevokeConfirm: 'Revoke key',
  apiKeysRevokeFailed: 'Couldn’t revoke the key. Try again.',
  /** Read out after a revoke. */
  apiKeysRevoked: (name: string): string => `${name} revoked`,
}

type ApiKeysLabels = typeof apiKeysLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends ApiKeysLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...apiKeysLabels, ...labels }), [labels])
}

type When = Date | string | number

export interface ApiKey {
  id: string
  name: string
  /** The part of the key that may be shown: "sat_live_4f2a". The rest shows as bullets. */
  prefix: string
  /** Scope ids, from `scopes`. */
  scopes: string[]
  createdAt: When
  /** Never used: leave it out or pass null. */
  lastUsedAt?: When | null
  /** No end: leave it out or pass null. */
  expiresAt?: When | null
  /** Muted with a "Revoked" Badge, no Revoke. */
  revoked?: boolean
}

export interface ApiKeyScope {
  id: string
  label: string
  /** One line under the scope's Checkbox: "Read projects, issues and comments". */
  description?: string
}

/** What the create Dialog sends: `expiresIn` is days, or null for never. */
export interface ApiKeyDraft {
  name: string
  scopes: string[]
  expiresIn: number | null
}

export interface ApiKeyCreated {
  /** The new key, as it is (or will be) in `keys`. */
  key: ApiKey
  /** The whole secret, shown once. */
  secret: string
}

export interface ApiKeysProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  keys: ApiKey[]
  /** The scopes a key can have, in the order the create Dialog lists them. */
  scopes: ApiKeyScope[]
  /** Creates a key. Without it there is no Create key. Add the key to `keys`, then resolve with it and its secret. */
  onCreate?: (draft: ApiKeyDraft) => Promise<ApiKeyCreated>
  /** Revokes a key: mark it `revoked` or take it out of `keys`. Without it there is no Revoke. */
  onRevoke?: (id: string) => void | Promise<void>
  /** Expiration choices in days, null for never. Default 30, 90, 365 and never. */
  expirationOptions?: (number | null)[]
  /** The choice picked when the Dialog opens. Default 90. */
  defaultExpiresIn?: number | null
  /** Scopes ticked when the Dialog opens. */
  defaultScopes?: string[]
  /** The time it is, for Last used and Expires. Default: the page's clock. */
  now?: Date
  /** A heading over the list, next to Create key. */
  title?: React.ReactNode
  description?: React.ReactNode
  /** The table's accessible name. Default "API keys". */
  label?: string
  /** Where the Dialogs portal to. Default `document.body`. */
  container?: HTMLElement | null
}

/**
 * Narrower than this, the rows stack. The Table keeps 120px a column (600 for five), but at 600
 * Expires can't hold "Expires in 5 days" nor the last column Revoke; at 680 both fit.
 */
const NARROW = 680
/** Narrower than this, Create key goes under the heading instead of beside it. */
const COMPACT = 400

const DAY_MS = 86_400_000
const toTime = (when: When) => (when instanceof Date ? when.getTime() : new Date(when).getTime())
const isEnglish = (locale: string) => /^en(?:-|$)/i.test(locale)

/** "now", "5 min ago", "2 hr ago", "yesterday", "12 days ago", then the date. */
function agoText(at: number, now: number, locale: string, date: (t: number) => string) {
  const rtf = relativeTimeFormat(locale, { style: 'short', numeric: 'auto' })
  const minutes = Math.floor(Math.max(0, now - at) / 60_000)
  let text: string
  if (minutes < 1) text = rtf.format(0, 'second')
  else if (minutes < 60) text = rtf.format(-minutes, 'minute')
  else if (minutes < 1440) text = rtf.format(-Math.floor(minutes / 60), 'hour')
  else {
    const days = daysBetween(new Date(at), new Date(now))
    if (days >= 30) return date(at)
    text = rtf.format(-days, 'day')
  }
  // English short units end in a dot ("2 hr. ago"); Satin writes them without, as RelativeTime does.
  return isEnglish(locale) ? text.replace(/\.(?=\s|$)/g, '') : text
}

type Expiry = { kind: 'never' } | { kind: 'expired' } | { kind: 'soon'; days: number; at: number } | { kind: 'later'; at: number }

function expiryOf(key: ApiKey, now: number): Expiry {
  if (key.expiresAt == null) return { kind: 'never' }
  const at = toTime(key.expiresAt)
  if (at <= now) return { kind: 'expired' }
  const days = daysBetween(new Date(now), new Date(at))
  return days <= 14 ? { kind: 'soon', days, at } : { kind: 'later', at }
}

type CopyState = 'idle' | 'copied' | 'failed'
type Surface = 'page' | 'create' | 'revoke'

export function ApiKeys({
  keys,
  scopes,
  onCreate,
  onRevoke,
  expirationOptions = [30, 90, 365, null],
  defaultExpiresIn = 90,
  defaultScopes = [],
  now: nowProp,
  title,
  description,
  label,
  container,
  className,
  ref,
  ...props
}: ApiKeysProps) {
  const labels = useLabels()
  const locale = labels.dateLocale
  // The page's clock, unless `now` is given; then nothing ticks.
  const fixedNow = nowProp?.getTime()
  const clock = Number(useRelativeClock((n) => (fixedNow == null ? String(n) : '0')))
  const now = fixedNow ?? clock
  const formatDate = (t: number) => dateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' }).format(t)
  const scopeLabel = (id: string) => scopes.find((s) => s.id === id)?.label ?? id

  /* One status region speaks at a time: the page's, or the open Dialog's (a modal Dialog hides
     the page from screen readers). A counter re-announces the same words. */
  const [message, setMessage] = React.useState<{ text: string; n: number; at: Surface }>({ text: '', n: 0, at: 'page' })
  const announce = (text: string, at: Surface) => setMessage((m) => ({ text, n: m.n + 1, at }))
  const status = (here: Surface) => (
    <span role="status" className="sr-only">
      <span key={message.n}>{message.at === here ? message.text : ''}</span>
    </span>
  )

  /* Width: one layout at a time. */
  const rootRef = React.useRef<HTMLDivElement>(null)
  const [layout, setLayout] = React.useState<'wide' | 'narrow' | 'compact'>('wide')
  const narrow = layout !== 'wide'
  const compact = layout === 'compact'
  React.useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth
      setLayout(w <= 0 || w >= NARROW ? 'wide' : w < COMPACT ? 'compact' : 'narrow')
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const setRoot = React.useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )

  const createRef = React.useRef<HTMLButtonElement>(null)
  /** Focus without scrolling the page to it. */
  const focusEl = (el: HTMLElement | null | undefined) => el?.focus({ preventScroll: true })

  /* ---------- the new row's highlight ---------- */
  const [flash, setFlash] = React.useState<{ id: string; n: number } | null>(null)
  const flashOf = (id: string) =>
    flash?.id === id ? (
      <span
        key={flash.n}
        aria-hidden
        data-slot="api-keys-flash"
        className="satin-kanban-card-flash pointer-events-none absolute inset-0 -z-10 rounded-xl bg-status-brand-bg"
      />
    ) : null

  /* ---------- create ---------- */
  const [createOpen, setCreateOpen] = React.useState(false)
  const [step, setStep] = React.useState<'form' | 'reveal'>('form')
  const [name, setName] = React.useState('')
  const [picked, setPicked] = React.useState<string[]>(defaultScopes)
  const [expiresIn, setExpiresIn] = React.useState<number | null>(defaultExpiresIn)
  const [errors, setErrors] = React.useState<{ name?: string; scopes?: string }>({})
  const [creating, setCreating] = React.useState(false)
  const [createError, setCreateError] = React.useState(false)
  const [created, setCreated] = React.useState<ApiKeyCreated | null>(null)
  const [copy, setCopy] = React.useState<CopyState>('idle')
  // Each open and close starts a new generation: a request from an older one is dropped.
  const createGen = React.useRef(0)
  const creatingRef = React.useRef(false)
  const nameRef = React.useRef<HTMLInputElement>(null)
  const scopesRef = React.useRef<HTMLFieldSetElement>(null)
  const secretRef = React.useRef<HTMLDivElement>(null)
  const copyTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  React.useEffect(() => () => clearTimeout(copyTimer.current), [])
  const formId = React.useId()
  const noteId = React.useId()
  const secretLabelId = React.useId()
  /** The whole key selected, so the system's copy takes it. */
  const selectSecret = () => {
    const text = secretRef.current?.firstElementChild
    if (text) window.getSelection()?.selectAllChildren(text)
  }

  /** A fresh form, the secret gone. */
  const resetCreate = () => {
    creatingRef.current = false
    clearTimeout(copyTimer.current)
    setStep('form')
    setName('')
    setPicked(defaultScopes)
    setExpiresIn(defaultExpiresIn)
    setErrors({})
    setCreating(false)
    setCreateError(false)
    setCreated(null)
    setCopy('idle')
  }
  const openCreate = (open: boolean) => {
    // While the key is on its way the Dialog stays: the secret shows only there, once.
    if (!open && creatingRef.current) return
    createGen.current += 1
    creatingRef.current = false
    if (open) resetCreate()
    // Closing leaves the content as it was while the Dialog fades out; it's reset once it's gone
    // (onCloseAutoFocus). The new row lights up as the Dialog leaves.
    else if (created) setFlash((f) => ({ id: created.key.id, n: (f?.n ?? 0) + 1 }))
    setCreateOpen(open)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (creatingRef.current || !onCreate) return
    const trimmed = name.trim()
    const next = {
      name: trimmed ? undefined : labels.apiKeysNameRequired,
      scopes: picked.length ? undefined : labels.apiKeysScopesRequired,
    }
    setErrors(next)
    if (next.name) return focusEl(nameRef.current)
    if (next.scopes) return focusEl(scopesRef.current?.querySelector<HTMLElement>('[data-slot="checkbox"]'))
    const gen = createGen.current
    creatingRef.current = true
    setCreating(true)
    setCreateError(false)
    const draft: ApiKeyDraft = { name: trimmed, scopes: scopes.filter((s) => picked.includes(s.id)).map((s) => s.id), expiresIn }
    let request: Promise<ApiKeyCreated>
    try {
      request = Promise.resolve(onCreate(draft))
    } catch (error) {
      request = Promise.reject(error)
    }
    request.then(
      (result) => {
        if (gen !== createGen.current) return
        creatingRef.current = false
        setCreating(false)
        setCreated(result)
        setStep('reveal')
        announce(labels.apiKeysKeyCreated, 'create')
      },
      () => {
        if (gen !== createGen.current) return
        creatingRef.current = false
        setCreating(false)
        setCreateError(true)
        announce(labels.apiKeysCreateFailed, 'create')
      },
    )
  }

  // The secret's field takes focus as it shows (and selects itself on focus).
  React.useEffect(() => {
    if (step === 'reveal') focusEl(secretRef.current)
  }, [step])

  const copySecret = async () => {
    if (!created) return
    const gen = createGen.current
    clearTimeout(copyTimer.current)
    try {
      await navigator.clipboard.writeText(created.secret)
      if (gen !== createGen.current) return
      setCopy('copied')
      copyTimer.current = setTimeout(() => setCopy('idle'), 2000)
    } catch {
      if (gen !== createGen.current) return
      // The clipboard refused: select the key, so the system's copy works.
      setCopy('failed')
      focusEl(secretRef.current)
      selectSecret()
      announce(labels.apiKeysCopyFailed, 'create')
    }
  }

  const expirationChoices: SelectOption[] = expirationOptions.map((days) => ({
    value: days == null ? 'never' : String(days),
    label: days == null ? labels.apiKeysExpirationNever : labels.apiKeysExpirationDays(days),
  }))
  const expirationHint =
    expiresIn == null ? labels.apiKeysExpirationNeverHint : labels.apiKeysExpirationHint(formatDate(now + expiresIn * DAY_MS))

  /* ---------- revoke ---------- */
  const [revokeTarget, setRevokeTarget] = React.useState<ApiKey | null>(null)
  const [revoking, setRevoking] = React.useState<ReadonlySet<string>>(() => new Set())
  const [revokeError, setRevokeError] = React.useState(false)
  const revokeGen = React.useRef(0)
  const busyRows = React.useRef(new Set<string>())
  const focusAfterRevoke = React.useRef<{ next?: string; previous?: string; name: string } | null>(null)
  const rootFind = (selector: string) => rootRef.current?.querySelector<HTMLElement>(selector)
  const revokeButtonOf = (id?: string) => (id ? rootFind(`[data-key-id="${CSS.escape(id)}"] [data-slot="api-keys-revoke"]`) : null)

  const openRevoke = (key: ApiKey | null) => {
    if (key && busyRows.current.has(key.id)) return
    // While the revoke runs the Dialog stays: its outcome (and where focus goes) belongs to it.
    if (!key && revokeTarget && busyRows.current.has(revokeTarget.id)) return
    revokeGen.current += 1
    setRevokeError(false)
    setRevokeTarget(key)
  }
  const setRowBusy = (id: string, busy: boolean) => {
    if (busy) busyRows.current.add(id)
    else busyRows.current.delete(id)
    setRevoking(new Set(busyRows.current))
  }

  const revoke = () => {
    const key = revokeTarget
    if (!key || !onRevoke || busyRows.current.has(key.id)) return
    const gen = revokeGen.current
    setRowBusy(key.id, true)
    setRevokeError(false)
    // Where focus goes once the row has no Revoke: the next live row's, or the one before.
    const live = keys.filter((k) => !k.revoked)
    const at = live.findIndex((k) => k.id === key.id)
    const target = { next: live[at + 1]?.id, previous: live[at - 1]?.id, name: key.name }
    let request: Promise<void>
    try {
      request = Promise.resolve(onRevoke(key.id))
    } catch (error) {
      request = Promise.reject(error)
    }
    request.then(
      () => {
        setRowBusy(key.id, false)
        if (gen !== revokeGen.current) return
        focusAfterRevoke.current = target
        revokeGen.current += 1
        setRevokeTarget(null)
      },
      () => {
        setRowBusy(key.id, false)
        if (gen !== revokeGen.current) return
        setRevokeError(true)
        announce(labels.apiKeysRevokeFailed, 'revoke')
      },
    )
  }
  const pendingRevoke = revokeTarget != null && revoking.has(revokeTarget.id)
  // The Dialog keeps its words while it fades out.
  const lastRevoke = React.useRef<ApiKey | null>(null)
  if (revokeTarget) lastRevoke.current = revokeTarget
  const shownRevoke = revokeTarget ?? lastRevoke.current

  /* ---------- cells ---------- */
  const nameCell = (key: ApiKey) => (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className={cn('truncate text-base leading-5 font-medium', key.revoked ? 'text-text-muted' : 'text-text-default')}>{key.name}</span>
      <span className="truncate text-sm leading-[18px] text-text-muted">
        <MaskedKey prefix={key.prefix} labels={labels} /> · {labels.apiKeysCreatedOn(formatDate(toTime(key.createdAt)))}
      </span>
    </span>
  )
  const scopeBadges = (key: ApiKey) =>
    key.scopes.map((id) => (
      <Badge key={id} size="sm">
        {scopeLabel(id)}
      </Badge>
    ))
  /** Muted items on a line that wraps whole items: the dot ends the item before it, so no line starts with one. */
  const metaLine = (items: React.ReactNode[]) => (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm leading-5 text-text-muted">
      {items.map((item, i) => (
        <span key={i} className="inline-flex max-w-full min-w-0 items-center gap-2">
          <span className="min-w-0 truncate">{item}</span>
          {i < items.length - 1 && <span aria-hidden>·</span>}
        </span>
      ))}
    </span>
  )
  const scopesCell = (key: ApiKey) => <span className="flex min-w-0 flex-1 flex-wrap gap-1">{scopeBadges(key)}</span>
  const lastUsedText = (key: ApiKey) => (key.lastUsedAt == null ? null : agoText(toTime(key.lastUsedAt), now, locale, formatDate))
  const lastUsedCell = (key: ApiKey) => {
    const text = lastUsedText(key)
    return text == null ? (
      <span className="min-w-0 truncate text-text-muted">{labels.apiKeysNeverUsed}</span>
    ) : (
      <time dateTime={new Date(toTime(key.lastUsedAt!)).toISOString()} className="min-w-0 truncate tabular-nums">
        {text}
      </time>
    )
  }
  const expiryBadge = (key: ApiKey) => {
    if (key.revoked) return <Badge size="sm">{labels.apiKeysRevokedBadge}</Badge>
    const e = expiryOf(key, now)
    if (e.kind === 'expired')
      return (
        <Badge size="sm" tone="red">
          {labels.apiKeysExpired}
        </Badge>
      )
    if (e.kind === 'soon')
      return (
        <Badge size="sm" tone="amber">
          {labels.apiKeysExpiresSoon(relativeTimeFormat(locale, { numeric: 'auto' }).format(e.days, 'day'), e.days)}
        </Badge>
      )
    return null
  }
  const expiresCell = (key: ApiKey) => {
    const badge = expiryBadge(key)
    if (badge) return badge
    const e = expiryOf(key, now)
    return e.kind === 'later' ? (
      <time dateTime={new Date(e.at).toISOString()} className="min-w-0 truncate tabular-nums">
        {formatDate(e.at)}
      </time>
    ) : (
      <span className="min-w-0 truncate text-text-muted">{labels.apiKeysNoExpiry}</span>
    )
  }
  const revokeButton = (key: ApiKey) =>
    key.revoked ? null : (
      <Button
        variant="tertiary"
        data-slot="api-keys-revoke"
        loading={revoking.has(key.id)}
        aria-label={labels.apiKeysRevokeKey(key.name)}
        onClick={() => openRevoke(key)}
      >
        {labels.apiKeysRevoke}
      </Button>
    )

  const columns: Column<ApiKey>[] = [
    { key: 'name', header: labels.apiKeysColumnName, width: 2.75, cell: nameCell },
    { key: 'scopes', header: labels.apiKeysColumnScopes, width: 2.25, cell: scopesCell },
    { key: 'lastUsed', header: labels.apiKeysColumnLastUsed, width: 1.5, cell: lastUsedCell },
    { key: 'expires', header: labels.apiKeysColumnExpires, width: 2, cell: expiresCell },
    ...(onRevoke
      ? [{ key: 'actions', header: <span className="sr-only">{labels.apiKeysColumnActions}</span>, width: 1.5, align: 'right' as const, cell: revokeButton }]
      : []),
  ]

  const titleId = React.useId()
  const tableName = label ?? (typeof title === 'string' ? title : labels.apiKeys)
  const empty = <p className="text-sm text-text-muted">{labels.apiKeysEmpty}</p>

  return (
    <div {...props} ref={setRoot} data-slot="api-keys" data-layout={layout} className={cn('flex min-w-0 flex-col gap-4', className)}>
      {(title != null || description != null || onCreate) && (
        // Narrow, Create key goes under the heading, so the description keeps the width.
        <div className={cn('flex gap-3', compact ? 'flex-col items-start' : 'flex-wrap items-center')}>
          {(title != null || description != null) && (
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              {title != null && (
                <h3 id={titleId} className="m-0 text-base leading-5 font-medium text-text-default">
                  {title}
                </h3>
              )}
              {description != null && <p className="m-0 text-sm leading-5 text-text-muted">{description}</p>}
            </div>
          )}
          {onCreate && (
            <Dialog
              open={createOpen}
              onOpenChange={openCreate}
              container={container}
              trigger={
                <Button ref={createRef} data-slot="api-keys-create" variant="secondary" className={compact ? undefined : 'ms-auto'}>
                  <Plus aria-hidden />
                  {labels.apiKeysCreate}
                </Button>
              }
              title={step === 'reveal' ? labels.apiKeysRevealTitle : labels.apiKeysCreateTitle}
              description={step === 'reveal' && created ? labels.apiKeysRevealDescription(created.key.name) : undefined}
              data-slot="api-keys-create-dialog"
              data-step={step}
              // While the key is on its way Escape stays put; once the secret shows, so does a click outside.
              onEscapeKeyDown={(e) => creating && e.preventDefault()}
              onInteractOutside={(e) => (creating || step === 'reveal') && e.preventDefault()}
              // Escape, the close button, Cancel and Done all land on Create key, without scrolling to it.
              // No close button while the key is on its way (Cancel waits too).
              closeButton={!creating}
              onCloseAutoFocus={(e) => {
                e.preventDefault()
                focusEl(createRef.current)
                resetCreate()
              }}
              footerStart={
                step === 'reveal' && created ? (
                  <Button variant="secondary" onClick={copySecret} data-slot="api-keys-copy" data-status={copy}>
                    {copy === 'copied' ? <Check aria-hidden /> : <Copy aria-hidden />}
                    {/* Both words share one cell, so the button keeps the longer one's width. */}
                    <span className="grid">
                      <span aria-live="polite" className="col-start-1 row-start-1">
                        {copy === 'copied' ? labels.copied : labels.copy}
                      </span>
                      <span aria-hidden className="invisible col-start-1 row-start-1">
                        {labels.copy}
                      </span>
                      <span aria-hidden className="invisible col-start-1 row-start-1">
                        {labels.copied}
                      </span>
                    </span>
                  </Button>
                ) : undefined
              }
              footer={
                step === 'reveal' ? (
                  <Button onClick={() => openCreate(false)}>{labels.done}</Button>
                ) : (
                  <>
                    <Button variant="secondary" onClick={() => openCreate(false)} aria-disabled={creating || undefined}>
                      {labels.cancel}
                    </Button>
                    <Button type="submit" form={formId} loading={creating}>
                      {labels.apiKeysCreate}
                    </Button>
                  </>
                )
              }
            >
              {/* The steps swap with a fade, opacity only. */}
              <div key={step} className="flex flex-col gap-4 animate-[satin-fade-in_var(--duration-base)_var(--ease-out)]">
                {step === 'reveal' && created ? (
                  <>
                    <div className="grid gap-2">
                      <span id={secretLabelId} className="text-sm leading-[18px] font-medium text-text-default">
                        {labels.apiKeysSecretLabel}
                      </span>
                      {/* The Input skin on a box that wraps, so the whole key shows (an input scrolls it
                          out of sight). 5px + 20px lines + 5px, inside a 1px edge: 32px a line, as an Input. */}
                      <div
                        ref={secretRef}
                        role="textbox"
                        aria-readonly
                        aria-multiline
                        tabIndex={0}
                        aria-labelledby={secretLabelId}
                        aria-describedby={noteId}
                        data-slot="api-keys-secret"
                        data-filled
                        onFocus={selectSecret}
                        className="satin-field"
                      >
                        <span className="min-w-0 flex-1 font-mono text-sm leading-5 tracking-normal" style={{ paddingBlock: 5, overflowWrap: 'anywhere' }}>
                          {created.secret}
                        </span>
                      </div>
                    </div>
                    {copy === 'failed' && <p className="m-0 text-sm text-text-muted">{labels.apiKeysCopyFailed}</p>}
                    <Alert id={noteId} role="note" title={labels.apiKeysSecretNote} />
                  </>
                ) : (
                  <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
                    {/* In a FormField, so its error carries the warning glyph the Scopes error has. */}
                    <FormField label={labels.apiKeysNameLabel} error={errors.name}>
                      <Input
                        ref={nameRef}
                        size="sm"
                        placeholder={labels.apiKeysNamePlaceholder}
                        value={name}
                        required
                        autoComplete="off"
                        onChange={(e) => {
                          setName(e.target.value)
                          if (errors.name && e.target.value.trim()) setErrors((x) => ({ ...x, name: undefined }))
                        }}
                      />
                    </FormField>
                    <FieldGroup ref={scopesRef} variant="choices" legend={labels.apiKeysScopesLegend} error={errors.scopes}>
                      {scopes.map((scope) => (
                        <Checkbox
                          key={scope.id}
                          label={scope.label}
                          description={scope.description}
                          checked={picked.includes(scope.id)}
                          onCheckedChange={(v) => {
                            const next = v === true ? [...picked, scope.id] : picked.filter((id) => id !== scope.id)
                            setPicked(next)
                            if (errors.scopes && next.length) setErrors((x) => ({ ...x, scopes: undefined }))
                          }}
                        />
                      ))}
                    </FieldGroup>
                    <Select
                      size="sm"
                      label={labels.apiKeysExpirationLabel}
                      options={expirationChoices}
                      value={expiresIn == null ? 'never' : String(expiresIn)}
                      onValueChange={(v) => setExpiresIn(v === 'never' ? null : Number(v))}
                      hint={expirationHint}
                      container={container}
                    />
                    {createError && <p className="m-0 text-sm text-text-destructive">{labels.apiKeysCreateFailed}</p>}
                  </form>
                )}
              </div>
              {status('create')}
            </Dialog>
          )}
        </div>
      )}

      {narrow ? (
        keys.length ? (
          <List variant="card" aria-label={tableName} data-slot="api-keys-list">
            {keys.map((key, i) => {
              const badge = expiryBadge(key)
              const e = expiryOf(key, now)
              const used = lastUsedText(key)
              const revokeAction = onRevoke ? revokeButton(key) : null
              return (
                // 12px in, 20px lines and 8px between the groups: every row lands on the 4px scale.
                <li key={key.id} data-key-id={key.id} data-status={key.revoked ? 'revoked' : undefined} className="relative isolate px-4 py-3"
                  // The card List's divider takes its width out of the row below it; give it back so rows stay on the 4px scale.
                  style={i > 0 ? { paddingTop: 'calc(12px - var(--border-width-default))' } : undefined}
                >
                  {flashOf(key.id)}
                  {/* Revoke sits on the name's line only (28px, centred on the 20px line), so the key's line
                      below runs the full width. */}
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={cn('min-w-0 flex-1 truncate text-sm leading-5 font-medium', key.revoked ? 'text-text-muted' : 'text-text-default')}>
                      {key.name}
                    </span>
                    {revokeAction && <span className="-my-1 flex shrink-0">{revokeAction}</span>}
                  </div>
                  {metaLine([
                    <MaskedKey key="key" prefix={key.prefix} labels={labels} />,
                    labels.apiKeysCreatedOn(formatDate(toTime(key.createdAt))),
                  ])}
                  {key.scopes.length > 0 && <span className="mt-2 flex flex-wrap gap-1">{scopeBadges(key)}</span>}
                  <span className="mt-2 block">
                    {metaLine([
                      used == null ? labels.apiKeysNeverUsedLong : labels.apiKeysLastUsed(used),
                      badge ?? (e.kind === 'later' ? labels.apiKeysExpiresOn(formatDate(e.at)) : labels.apiKeysNoExpiryLong),
                    ])}
                  </span>
                </li>
              )
            })}
          </List>
        ) : (
          <div data-slot="api-keys-list" className="rounded-xl border border-border-subtle bg-bg-card px-4 py-8 text-center">
            {empty}
          </div>
        )
      ) : (
        <Table
          columns={columns}
          rows={keys}
          label={tableName}
          empty={empty}
          renderCell={({ row, column, content }) =>
            column.key === 'name' ? (
              <>
                {flashOf(row.id)}
                {content}
              </>
            ) : (
              content
            )
          }
          // Positioned and its own stacking layer, so the highlight sits under the row's text.
          renderRow={({ row, rowProps, children }) => (
            <tr {...rowProps} data-key-id={row.id} data-status={row.revoked ? 'revoked' : undefined} className={cn(rowProps.className, 'relative isolate')}>
              {children}
            </tr>
          )}
        />
      )}

      {onRevoke && (
        <Dialog
          variant="destructive"
          open={revokeTarget != null}
          onOpenChange={(open) => !open && openRevoke(null)}
          // While the revoke runs: no close button, Cancel and Escape wait.
          closeButton={!pendingRevoke}
          container={container}
          title={shownRevoke ? labels.apiKeysRevokeTitle(shownRevoke.name) : ''}
          data-slot="api-keys-revoke-dialog"
          onEscapeKeyDown={(e) => pendingRevoke && e.preventDefault()}
          onInteractOutside={(e) => pendingRevoke && e.preventDefault()}
          onCloseAutoFocus={(e) => {
            const target = focusAfterRevoke.current
            if (!target) return
            focusAfterRevoke.current = null
            e.preventDefault()
            focusEl(revokeButtonOf(target.next) ?? revokeButtonOf(target.previous) ?? createRef.current ?? rootRef.current)
            // Said once the Dialog is gone, from the page's region (the Dialog hid the page).
            announce(labels.apiKeysRevoked(target.name), 'page')
          }}
          footer={
            <>
              <Button variant="secondary" onClick={() => openRevoke(null)} aria-disabled={pendingRevoke || undefined}>
                {labels.cancel}
              </Button>
              <Button variant="destructive" loading={pendingRevoke} onClick={revoke}>
                {labels.apiKeysRevokeConfirm}
              </Button>
            </>
          }
        >
          <p className="text-body text-text-default">{labels.apiKeysRevokeBody}</p>
          {revokeError && <p className="m-0 text-sm text-text-destructive">{labels.apiKeysRevokeFailed}</p>}
          {status('revoke')}
        </Dialog>
      )}

      {status('page')}
    </div>
  )
}

/** "sat_live_4f2a••••" in mono, read as "Key starts with sat_live_4f2a". */
function MaskedKey({ prefix, labels }: { prefix: string; labels: ApiKeysLabels }) {
  return (
    <>
      <span aria-hidden className="font-mono tracking-normal">
        {prefix}••••
      </span>
      <span className="sr-only">{labels.apiKeysKeyStartsWith(prefix)}</span>
    </>
  )
}
