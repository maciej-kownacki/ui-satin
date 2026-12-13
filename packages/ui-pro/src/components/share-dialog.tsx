'use client'

import * as React from 'react'
import { Building, Check, Copy, Globe, Lock, NavArrowDown, WarningCircle } from 'iconoir-react'
import { Avatar } from '@uisatin/ui/avatar'
import { Badge } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { Dialog, type DialogProps } from '@uisatin/ui/dialog'
import { DropdownMenu, DropdownMenuGroup, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@uisatin/ui/dropdown'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { Select, type SelectOption } from '@uisatin/ui/select'
import { Textarea } from '@uisatin/ui/textarea'
import { PeoplePicker, initialsOf, personTone, type PeoplePickerProps, type Person } from './people-picker'

/**
 * Share dialog: shares a board or a report with teammates or an outside client. On Free's Dialog
 * (520px wide), top to bottom:
 *
 * - Invite: a People picker you type into (its `input` variant), taking names and email addresses
 *   (typed or a pasted list), and the role they get. Anyone whose address isn't at
 *   `workspace.domain` gets an "External" badge on their chip and a one-line note under the field;
 *   an invalid address blocks sending and says why. A message field shows once someone is picked.
 * - People with access (scrolls past six): avatar, name ("(you)" for `currentUserId`, "External"
 *   off the workspace's domain), email ("· Invited" while `pending`), and a role menu: the roles
 *   as radio items, then "Remove access" under a rule. The owner's row says "Owner" and has no menu.
 *   `onRoleChange` and `onRemove` may return promises (the trigger spins; a rejection says so under
 *   the row). A removed person leaves a "Dana Lee removed · Undo" row in their place (with
 *   `onRestore`) until the dialog closes, and focus moves to the next row's menu (or the one before).
 *   A Toast can't carry the Undo here: a modal dialog traps focus and makes the page around it inert.
 * - General access: Restricted, Anyone at the workspace, or Anyone with the link, with the role
 *   those people get. The icon's tile turns amber for the link, and a sentence under it says exactly
 *   who can open it; it is read out (politely) when it changes.
 * - Footer: Copy link (Copied with a check for 2s; a clipboard that refuses says so) and Done,
 *   which reads Send once someone is picked. Send calls `onInvite(people, role, message)` and keeps
 *   the dialog open; a promise makes it spin, a rejection keeps the picks and says so, success
 *   clears them, puts focus back in the picker and Done comes back. It's one button, so it doesn't move.
 *
 * Every control is 28px tall: the buttons at Button's `md`, the fields at their `sm`.
 *
 * Every word comes from SatinLabels, the default roles (Viewer, Commenter, Editor) too. Other
 * props (`open`, `onOpenChange`, `trigger`, `container`, `modal`, …), `ref` included, go to the Dialog.
 */

/** The words the Share dialog says on its own. They join SatinLabels, so the app translates them there. */
export const shareDialogLabels = {
  /** The default roles and what each one can do. */
  shareDialogRoleViewer: 'Viewer',
  shareDialogRoleViewerHint: 'Can view',
  shareDialogRoleCommenter: 'Commenter',
  shareDialogRoleCommenterHint: 'Can view and comment',
  shareDialogRoleEditor: 'Editor',
  shareDialogRoleEditorHint: 'Can view, comment and edit',
  /** The People picker's name and placeholder. */
  shareDialogInviteLabel: 'People to invite',
  shareDialogInvitePlaceholder: 'Add people or emails',
  /** Names the role menu next to the picker. */
  shareDialogInviteRole: 'Role for the people you invite',
  /** The footer button once someone is picked: sends the invites. */
  shareDialogSend: 'Send',
  /** The optional message sent with the invite. */
  shareDialogMessage: 'Message',
  shareDialogMessagePlaceholder: 'Add a message (optional)',
  /** The badge on someone outside the workspace's domain. */
  shareDialogExternal: 'External',
  /** Under the picker when someone picked is outside the workspace. */
  shareDialogExternalNote: (names: string[], workspace: string): string =>
    names.length === 1 ? `${names[0]} is outside ${workspace}.` : `${names.length} people are outside ${workspace}.`,
  /** Under the picker while an address isn't valid; Send waits until it's fixed or removed. */
  shareDialogInvalidEmails: (addresses: string[]): string =>
    addresses.length === 1
      ? `“${addresses[0]}” isn’t a valid email address. Remove it to send.`
      : `${addresses.length} addresses aren’t valid. Remove them to send.`,
  /** Read out once invites are sent. */
  shareDialogInvited: (count: number, role: string): string => `Invited ${count === 1 ? '1 person' : `${count} people`} as ${role}`,
  shareDialogInviteFailed: 'Couldn’t send the invites. Try again.',
  /** The members list's heading and name. */
  shareDialogMembers: 'People with access',
  /** After the current user's name, in brackets. */
  shareDialogYou: 'you',
  shareDialogOwner: 'Owner',
  /** After a pending invite's email. */
  shareDialogPending: 'Invited',
  /** A member's role menu button. */
  shareDialogRoleOf: (name: string, role: string): string => `Role for ${name}: ${role}`,
  shareDialogRemoveAccess: 'Remove access',
  shareDialogRoleChanged: (name: string, role: string): string => `${name} is now ${role}`,
  shareDialogRoleChangeFailed: (name: string): string => `Couldn’t change ${name}’s role. Try again.`,
  /** The row left in a removed person's place. */
  shareDialogRemoved: (name: string): string => `${name} removed`,
  /** Read out after a removal. */
  shareDialogRemovedAnnouncement: (name: string, canUndo: boolean): string =>
    `${name} no longer has access.${canUndo ? ' Undo is in their place in the list.' : ''}`,
  shareDialogRemoveFailed: (name: string): string => `Couldn’t remove ${name}. Try again.`,
  undo: 'Undo',
  /** Names Undo on a removed person's row. */
  shareDialogUndoRemove: (name: string): string => `Undo removing ${name}`,
  shareDialogRestored: (name: string): string => `${name} has access again`,
  shareDialogRestoreFailed: (name: string): string => `Couldn’t give ${name} access again.`,
  /** The general access heading. */
  shareDialogGeneralAccess: 'General access',
  shareDialogAccessRestricted: 'Restricted',
  shareDialogAccessRestrictedHint: 'Only people with access can open',
  shareDialogAccessWorkspace: (workspace: string): string => `Anyone at ${workspace}`,
  shareDialogAccessWorkspaceHint: (workspace: string): string => `Anyone at ${workspace} with the link can open`,
  shareDialogAccessLink: 'Anyone with the link',
  shareDialogAccessLinkHint: 'Anyone on the internet with the link can open',
  /** Names the menu of the role people get through general access. */
  shareDialogLinkRole: 'Role for anyone with the link',
  /** The sentence that says exactly who can open it. `count` is how many people have access. */
  shareDialogSummary: (access: ShareAccess, details: { count: number; role: string; workspace?: string; domain?: string }): string =>
    access === 'link'
      ? `Anyone on the internet with the link can open it with ${details.role} access, no sign-in needed.`
      : access === 'workspace'
        ? `Anyone signed in with a${/^[aeiou]/i.test(details.domain ?? '') ? 'n' : ''} ${details.domain} account can open it with ${details.role} access, and so can the ${details.count === 1 ? 'person' : `${details.count} people`} above.`
        : details.count === 1
          ? 'Only the person above can open it.'
          : `Only the ${details.count} people above can open it.`,
  shareDialogCopyLink: 'Copy link',
  /** Shown and read out when the clipboard refuses the link. */
  shareDialogCopyFailed: 'Couldn’t copy. Try again.',
  shareDialogDone: 'Done',
}

type ShareDialogLabels = typeof shareDialogLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends ShareDialogLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...shareDialogLabels, ...labels }), [labels])
}

/** Who can open it besides the members: only them, anyone in the workspace, or anyone with the link. */
export type ShareAccess = 'restricted' | 'workspace' | 'link'

export interface ShareRole {
  id: string
  label: string
  /** One line on what the role can do: "Can view and comment". */
  description?: string
}

export interface ShareMember {
  id: string
  name: string
  email: string
  /** An image URL; without one the initials show. */
  avatar?: string
  tone?: Person['tone']
  /** A role's `id`. */
  role: string
  /** The owner: "Owner", no role menu. */
  owner?: boolean
  /** Invited and not joined yet: "· Invited" after the email. */
  pending?: boolean
}

export interface ShareWorkspace {
  /** "Acme". */
  name: string
  /** "acme.com": addresses elsewhere are external. */
  domain: string
}

export interface ShareDialogProps extends Omit<DialogProps, 'title' | 'children' | 'footer' | 'footerStart' | 'alert'> {
  /** "Share “Q4 pipeline review”". */
  title: React.ReactNode
  /** Everyone the picker can find. */
  people?: Person[]
  /** Searches the directory on the app's side, in place of `people` (as in People picker). */
  search?: PeoplePickerProps['search']
  /** Who has access, in order: the owner first. */
  members: ShareMember[]
  /** Marks "(you)". */
  currentUserId?: string
  /** The roles, least first. Default: Viewer, Commenter, Editor (words from SatinLabels). */
  roles?: ShareRole[]
  /** The role picked for invites at first. Default: the first role. */
  defaultInviteRole?: string
  /** Invite people (picked, or made from addresses: `isEmailPerson`), from Send. A promise shows Send busy; a rejection keeps them. */
  onInvite?: (people: Person[], role: string, message?: string) => void | Promise<void>
  /** A promise spins the member's menu button; a rejection says so under the row. */
  onRoleChange?: (id: string, role: string) => void | Promise<void>
  /** Take the member out of `members` here. A promise spins the menu button; a rejection says so. */
  onRemove?: (id: string) => void | Promise<void>
  /** Put a removed member back. With it, a removed person leaves an Undo row in their place. */
  onRestore?: (member: ShareMember) => void | Promise<void>
  /** Show a message field once someone is picked. */
  message?: boolean
  access?: ShareAccess
  /** Default "restricted". */
  defaultAccess?: ShareAccess
  /** The role general access gives. */
  linkRole?: string
  /** Default: the first role. */
  defaultLinkRole?: string
  onAccessChange?: (access: ShareAccess, linkRole: string) => void
  /** The link Copy link copies. Without it there is no Copy link. */
  link?: string
  /** Without it, "Anyone at …" isn't offered and no one is marked external. */
  workspace?: ShareWorkspace
}

const isPromise = (x: unknown): x is Promise<unknown> => typeof (x as Promise<unknown> | null)?.then === 'function'

/** Runs a callback that may return a promise: `done` after it, `failed` if it throws or rejects. */
function settle(run: () => void | Promise<void>, done: () => void, failed: () => void) {
  let result: void | Promise<void>
  try {
    result = run()
  } catch {
    return failed()
  }
  if (isPromise(result)) result.then(done, failed)
  else done()
}

const domainOf = (email?: string) => email?.split('@')[1]?.trim().toLowerCase()

/** A 32px face, hidden: the name is next to it. */
function MemberAvatar({ member }: { member: ShareMember }) {
  const [broken, setBroken] = React.useState<string>()
  if (member.avatar && broken !== member.avatar) {
    return <img src={member.avatar} alt="" onError={() => setBroken(member.avatar)} className="size-8 shrink-0 rounded-full object-cover" />
  }
  return <Avatar aria-hidden initials={initialsOf(member.name)} tone={personTone(member)} size={32} />
}

type Removal = { member: ShareMember; index: number; state: 'idle' | 'restoring' | 'failed' }
type CopyState = 'idle' | 'copied' | 'failed'

export function ShareDialog({
  title,
  people,
  search,
  members,
  currentUserId,
  roles: rolesProp,
  defaultInviteRole,
  onInvite,
  onRoleChange,
  onRemove,
  onRestore,
  message: withMessage = true,
  access: accessProp,
  defaultAccess = 'restricted',
  linkRole: linkRoleProp,
  defaultLinkRole,
  onAccessChange,
  link,
  workspace,
  open: openProp,
  defaultOpen,
  onOpenChange,
  className,
  ...props
}: ShareDialogProps) {
  const labels = useLabels()
  const roles = React.useMemo<ShareRole[]>(
    () =>
      rolesProp ?? [
        { id: 'viewer', label: labels.shareDialogRoleViewer, description: labels.shareDialogRoleViewerHint },
        { id: 'commenter', label: labels.shareDialogRoleCommenter, description: labels.shareDialogRoleCommenterHint },
        { id: 'editor', label: labels.shareDialogRoleEditor, description: labels.shareDialogRoleEditorHint },
      ],
    [rolesProp, labels],
  )
  const roleLabel = (id: string) => roles.find((r) => r.id === id)?.label ?? id
  const roleOptions: SelectOption[] = roles.map((r) => ({ value: r.id, label: r.label, description: r.description }))
  const isExternal = (email?: string) => workspace != null && email != null && domainOf(email) !== workspace.domain.toLowerCase()

  /* What a screen reader hears after an action: one status region. A counter re-announces the same words. */
  const [message, setMessage] = React.useState({ text: '', n: 0 })
  const announce = (text: string) => setMessage((m) => ({ text, n: m.n + 1 }))

  /* Open state: closing forgets the removed rows, the errors and the picks. */
  const [ownOpen, setOwnOpen] = React.useState(defaultOpen ?? false)
  const open = openProp ?? ownOpen
  const [removals, setRemovals] = React.useState<Removal[]>([])
  const [rowErrors, setRowErrors] = React.useState<Record<string, string>>({})
  const setOpen = (next: boolean) => {
    if (openProp == null) setOwnOpen(next)
    onOpenChange?.(next)
  }
  // Each time the dialog closes a new generation starts: a request that settles after it was
  // closed (an invite, a role change, a removal) leaves the reopened dialog alone.
  const generation = React.useRef(0)
  // Members with a role change or a removal on its way; their menu stays shut until it settles.
  const busyMembers = React.useRef(new Set<string>())
  /** `settle`, its outcome dropped if the dialog closed meanwhile. */
  const track = (run: () => void | Promise<void>, done: () => void, failed: () => void) => {
    const mine = generation.current
    settle(
      run,
      () => mine === generation.current && done(),
      () => mine === generation.current && failed(),
    )
  }

  /* Invite. */
  const [invitees, setInvitees] = React.useState<Person[]>([])
  const [inviteRole, setInviteRole] = React.useState(defaultInviteRole ?? roles[0]?.id ?? '')
  const [note, setNote] = React.useState('')
  const [inviting, setInviting] = React.useState(false)
  const [inviteError, setInviteError] = React.useState(false)
  const pickerRef = React.useRef<HTMLButtonElement & HTMLInputElement>(null)
  const memberIds = new Set(members.map((m) => m.id))
  const memberEmails = new Set(members.map((m) => m.email.toLowerCase()))
  // Members are already in: the picker doesn't offer them again.
  const directory = people?.filter((p) => !memberIds.has(p.id) && !(p.email && memberEmails.has(p.email.toLowerCase())))
  const invalid = invitees.filter((p) => p.invalid)
  const externals = invitees.filter((p) => !p.invalid && isExternal(p.email))
  // Someone is picked: the footer's Done reads Send.
  const sending = invitees.length > 0
  const canInvite = sending && invalid.length === 0 && !inviting
  const invite = () => {
    if (!canInvite) return
    const sent = invitees
    setInviting(true)
    setInviteError(false)
    track(
      () => onInvite?.(sent, inviteRole, withMessage && note.trim() ? note.trim() : undefined),
      () => {
        setInviting(false)
        setInvitees([])
        setNote('')
        announce(labels.shareDialogInvited(sent.length, roleLabel(inviteRole)))
        pickerRef.current?.focus()
      },
      () => {
        setInviting(false)
        setInviteError(true)
        announce(labels.shareDialogInviteFailed)
      },
    )
  }

  /* Members: a role change shows its new role while it's on its way. */
  const [pendingRoles, setPendingRoles] = React.useState<Record<string, string>>({})
  const [removing, setRemoving] = React.useState<Record<string, true>>({})

  React.useEffect(() => {
    if (open) return
    generation.current += 1
    busyMembers.current.clear()
    setRemovals([])
    setRowErrors({})
    setMessage((m) => ({ text: '', n: m.n }))
    setInvitees([])
    setNote('')
    setInviting(false)
    setInviteError(false)
    setPendingRoles({})
    setRemoving({})
  }, [open])

  const setRowError = (id: string, text?: string) =>
    setRowErrors((e) => {
      const next = { ...e }
      if (text) next[id] = text
      else delete next[id]
      return next
    })
  const changeRole = (member: ShareMember, role: string) => {
    if (role === member.role || busyMembers.current.has(member.id)) return
    busyMembers.current.add(member.id)
    setRowError(member.id)
    setPendingRoles((p) => ({ ...p, [member.id]: role }))
    const clear = () => {
      busyMembers.current.delete(member.id)
      setPendingRoles((p) => {
        const { [member.id]: _, ...rest } = p
        return rest
      })
    }
    track(
      () => onRoleChange?.(member.id, role),
      () => {
        clear()
        announce(labels.shareDialogRoleChanged(member.name, roleLabel(role)))
      },
      () => {
        clear()
        setRowError(member.id, labels.shareDialogRoleChangeFailed(member.name))
        announce(labels.shareDialogRoleChangeFailed(member.name))
      },
    )
  }

  // Rows in order: members not removed, with each removal's row back in its place.
  const hidden = new Set(removals.map((r) => r.member.id))
  const shown = members.filter((m) => !hidden.has(m.id))
  type Row = { kind: 'member'; member: ShareMember } | { kind: 'removed'; removal: Removal }
  const rows: Row[] = shown.map((member) => ({ kind: 'member', member }))
  if (onRestore) {
    for (const removal of [...removals].sort((a, b) => a.index - b.index)) {
      rows.splice(Math.min(removal.index, rows.length), 0, { kind: 'removed', removal })
    }
  }

  // After a removal, focus goes to the next row's menu (or the one before, or Undo, or Done).
  const listRef = React.useRef<HTMLUListElement>(null)
  const focusAfter = React.useRef<{ next?: string; previous?: string; removed: string } | null>(null)
  const doneRef = React.useRef<HTMLButtonElement>(null)
  React.useLayoutEffect(() => {
    const target = focusAfter.current
    if (!target) return
    focusAfter.current = null
    const list = listRef.current
    const menuOf = (id?: string) => (id ? list?.querySelector<HTMLElement>(`[data-member-id="${CSS.escape(id)}"] [data-slot="share-role-trigger"]`) : null)
    const undo = list?.querySelector<HTMLElement>(`[data-removed-id="${CSS.escape(target.removed)}"] button`)
    ;(menuOf(target.next) ?? menuOf(target.previous) ?? undo ?? doneRef.current)?.focus()
  })

  const remove = (member: ShareMember) => {
    if (busyMembers.current.has(member.id)) return
    busyMembers.current.add(member.id)
    setRowError(member.id)
    setRemoving((r) => ({ ...r, [member.id]: true }))
    const editable = shown.filter((m) => !m.owner)
    const at = editable.findIndex((m) => m.id === member.id)
    const index = shown.findIndex((m) => m.id === member.id)
    const stop = () => {
      busyMembers.current.delete(member.id)
      setRemoving((r) => {
        const { [member.id]: _, ...rest } = r
        return rest
      })
    }
    track(
      () => onRemove?.(member.id),
      () => {
        stop()
        focusAfter.current = { next: editable[at + 1]?.id, previous: editable[at - 1]?.id, removed: member.id }
        setRemovals((list) => [...list.filter((r) => r.member.id !== member.id), { member, index, state: 'idle' }])
        announce(labels.shareDialogRemovedAnnouncement(member.name, onRestore != null))
      },
      () => {
        stop()
        setRowError(member.id, labels.shareDialogRemoveFailed(member.name))
        announce(labels.shareDialogRemoveFailed(member.name))
      },
    )
  }
  const focusMember = React.useRef<string | null>(null)
  React.useEffect(() => {
    const id = focusMember.current
    if (!id) return
    focusMember.current = null
    listRef.current?.querySelector<HTMLElement>(`[data-member-id="${CSS.escape(id)}"] [data-slot="share-role-trigger"]`)?.focus()
  })
  const restore = (removal: Removal) => {
    if (!onRestore || removal.state === 'restoring') return
    const { member } = removal
    const mark = (state: Removal['state']) => setRemovals((list) => list.map((r) => (r.member.id === member.id ? { ...r, state } : r)))
    mark('restoring')
    track(
      () => onRestore(member),
      () => {
        focusMember.current = member.id
        setRemovals((list) => list.filter((r) => r.member.id !== member.id))
        announce(labels.shareDialogRestored(member.name))
      },
      () => {
        mark('failed')
        announce(labels.shareDialogRestoreFailed(member.name))
      },
    )
  }

  /* General access. */
  const [ownAccess, setOwnAccess] = React.useState<ShareAccess>(defaultAccess)
  const access = accessProp ?? ownAccess
  const [ownLinkRole, setOwnLinkRole] = React.useState(defaultLinkRole ?? roles[0]?.id ?? '')
  const linkRole = linkRoleProp ?? ownLinkRole
  const summaryOf = (to: ShareAccess, role: string) =>
    labels.shareDialogSummary(to, { count: shown.length, role: roleLabel(role), workspace: workspace?.name, domain: workspace?.domain })
  const changeAccess = (nextAccess: ShareAccess, nextRole: string) => {
    if (accessProp == null) setOwnAccess(nextAccess)
    if (linkRoleProp == null) setOwnLinkRole(nextRole)
    onAccessChange?.(nextAccess, nextRole)
    // The summary under the menu isn't a live region (a removal would be read twice); the
    // status region says the new sentence instead.
    announce(summaryOf(nextAccess, nextRole))
  }
  const accessOptions: SelectOption[] = [
    { value: 'restricted', label: labels.shareDialogAccessRestricted, description: labels.shareDialogAccessRestrictedHint },
    ...(workspace ? [{ value: 'workspace', label: labels.shareDialogAccessWorkspace(workspace.name), description: labels.shareDialogAccessWorkspaceHint(workspace.name) }] : []),
    { value: 'link', label: labels.shareDialogAccessLink, description: labels.shareDialogAccessLinkHint },
  ]
  const shownAccess: ShareAccess = access === 'workspace' && !workspace ? 'restricted' : access
  const AccessIcon = shownAccess === 'link' ? Globe : shownAccess === 'workspace' ? Building : Lock
  const summary = summaryOf(shownAccess, linkRole)

  /* Copy link: CodeBlock's way, plus a clipboard that refuses. */
  const [copy, setCopy] = React.useState<CopyState>('idle')
  const copyTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  React.useEffect(() => () => clearTimeout(copyTimer.current), [])
  const copyLink = async () => {
    if (!link) return
    clearTimeout(copyTimer.current)
    try {
      await navigator.clipboard.writeText(link)
      setCopy('copied')
      copyTimer.current = setTimeout(() => setCopy('idle'), 2000)
    } catch {
      setCopy('failed')
      copyTimer.current = setTimeout(() => setCopy('idle'), 4000)
    }
  }

  // The picker's note: why Send waits (an invalid address), else who is outside the workspace.
  const pickerNote = invalid.length
    ? labels.shareDialogInvalidEmails(invalid.map((p) => p.name))
    : externals.length && workspace
      ? labels.shareDialogExternalNote(externals.map((p) => p.name), workspace.name)
      : undefined
  const pickerNoteId = React.useId()
  const membersId = React.useId()
  const accessId = React.useId()
  const summaryId = React.useId()

  return (
    <Dialog
      {...props}
      open={open}
      onOpenChange={setOpen}
      title={title}
      className={cn('w-[520px]', className)}
      data-slot="share-dialog"
      footerStart={
        link ? (
          <Button variant="secondary" onClick={copyLink} data-slot="share-copy-link" data-state={copy}>
            {copy === 'copied' ? <Check /> : copy === 'failed' ? <WarningCircle className="text-text-destructive" /> : <Copy />}
            <span aria-live="polite">{copy === 'copied' ? labels.copied : copy === 'failed' ? labels.shareDialogCopyFailed : labels.shareDialogCopyLink}</span>
          </Button>
        ) : undefined
      }
      footer={
        // One button, Done or Send, so it stays put when the picks come and go; only its word changes.
        <Button
          ref={doneRef}
          data-slot="share-done"
          loading={inviting}
          aria-disabled={sending && invalid.length > 0 ? true : undefined}
          aria-describedby={sending && pickerNote ? pickerNoteId : undefined}
          onClick={sending ? invite : () => setOpen(false)}
        >
          {sending ? labels.shareDialogSend : labels.shareDialogDone}
        </Button>
      }
    >
      {/* Invite: one row; in a narrow dialog the picker takes a row of its own, the role the next.
          The picker's note sits under the whole row, so it isn't squeezed to the picker. */}
      <div className="@container flex flex-col gap-2">
        <div className="flex flex-wrap items-start gap-2">
          <PeoplePicker
            ref={pickerRef}
            variant="input"
            size="sm"
            aria-label={labels.shareDialogInviteLabel}
            aria-describedby={pickerNote ? pickerNoteId : undefined}
            placeholder={labels.shareDialogInvitePlaceholder}
            multiple
            allowEmails
            people={directory}
            search={search}
            value={invitees}
            onValueChange={(next) => {
              setInvitees(next)
              setInviteError(false)
            }}
            chipAdornment={(person) =>
              !person.invalid && isExternal(person.email) ? (
                <Badge tone="amber" size="sm">
                  {labels.shareDialogExternal}
                </Badge>
              ) : null
            }
            error={invalid.length > 0}
            wrapperClassName="min-w-0 flex-1 @max-[400px]:basis-full"
          />
          <Select
            aria-label={labels.shareDialogInviteRole}
            options={roleOptions}
            value={inviteRole}
            onValueChange={setInviteRole}
            menuAlign="end"
            size="sm"
            wrapperClassName="w-34 shrink-0 @max-[400px]:flex-1"
          />
        </div>
        {pickerNote && (
          <p id={pickerNoteId} className={cn('m-0 text-sm', invalid.length ? 'text-text-destructive' : 'text-text-muted')}>
            {pickerNote}
          </p>
        )}
        {withMessage && invitees.length > 0 && (
          <Textarea aria-label={labels.shareDialogMessage} placeholder={labels.shareDialogMessagePlaceholder} rows={2} value={note} onChange={setNote} />
        )}
        {inviteError && <p className="m-0 text-sm text-text-destructive">{labels.shareDialogInviteFailed}</p>}
      </div>

      {/* People with access */}
      <section aria-labelledby={membersId} className="flex flex-col gap-1">
        <h3 id={membersId} className="m-0 text-sm leading-5 font-medium text-text-muted">
          {labels.shareDialogMembers}
        </h3>
        <ul ref={listRef} aria-labelledby={membersId} data-slot="share-members" className="-mx-4 m-0 flex max-h-80 list-none flex-col overflow-y-auto px-4 py-0">
          {rows.map((row) =>
            row.kind === 'removed' ? (
              <li
                key={`removed-${row.removal.member.id}`}
                data-removed-id={row.removal.member.id}
                className="flex min-h-12 flex-wrap items-center gap-x-3 py-1 text-sm text-text-muted"
              >
                <span className="min-w-0 flex-1 truncate">{labels.shareDialogRemoved(row.removal.member.name)}</span>
                {row.removal.state === 'failed' && <span className="text-text-destructive">{labels.shareDialogRestoreFailed(row.removal.member.name)}</span>}
                <Button
                  variant="tertiary"
                  loading={row.removal.state === 'restoring'}
                  aria-label={labels.shareDialogUndoRemove(row.removal.member.name)}
                  onClick={() => restore(row.removal)}
                >
                  {labels.undo}
                </Button>
              </li>
            ) : (
              <MemberRow
                key={row.member.id}
                member={row.member}
                you={row.member.id === currentUserId}
                external={isExternal(row.member.email)}
                role={pendingRoles[row.member.id] ?? row.member.role}
                busy={pendingRoles[row.member.id] != null || removing[row.member.id] === true}
                error={rowErrors[row.member.id]}
                roles={roles}
                roleLabel={roleLabel}
                labels={labels}
                onRoleChange={(role) => changeRole(row.member, role)}
                onRemove={() => remove(row.member)}
              />
            ),
          )}
        </ul>
      </section>

      {/* General access */}
      <section aria-labelledby={accessId} className="flex flex-col gap-2">
        <h3 id={accessId} className="m-0 text-sm leading-5 font-medium text-text-muted">
          {labels.shareDialogGeneralAccess}
        </h3>
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            data-slot="share-access-icon"
            data-access={shownAccess}
            className={cn(
              'mt-0.5 grid size-8 shrink-0 place-items-center rounded-full [&_svg]:size-4 [&_svg]:[stroke-width:1.875]',
              shownAccess === 'link' ? 'bg-status-amber-bg text-status-amber-fg' : 'bg-action-secondary-bg text-text-muted',
            )}
          >
            <AccessIcon />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {/* The same tertiary trigger and menu as each person's role, so the rows read as one list. */}
            <div className="flex min-w-0 items-center gap-2">
              <AccessMenu
                labelledBy={accessId}
                value={shownAccess}
                options={accessOptions}
                align="start"
                onChange={(next) => changeAccess(next as ShareAccess, linkRole)}
                describedBy={summaryId}
                className="min-w-0"
              />
              {shownAccess !== 'restricted' && (
                <AccessMenu
                  label={labels.shareDialogLinkRole}
                  value={linkRole}
                  options={roleOptions}
                  align="end"
                  onChange={(next) => changeAccess(shownAccess, next)}
                  className="ms-auto shrink-0"
                />
              )}
            </div>
            {/* Inset by the trigger's own padding (Button md, px-2.5), so it starts under "Restricted". */}
            <p id={summaryId} data-slot="share-summary" className="m-0 ps-2.5 text-sm text-text-muted">
              {summary}
            </p>
          </div>
        </div>
      </section>

      <span role="status" className="sr-only">
        <span key={message.n}>{message.text}</span>
      </span>
    </Dialog>
  )
}

interface AccessMenuProps {
  /** The id of the heading that names it, or `label` for a name of its own. */
  labelledBy?: string
  label?: string
  value: string
  options: SelectOption[]
  align: 'start' | 'end'
  onChange: (value: string) => void
  describedBy?: string
  className?: string
}

/** A tertiary button with a radio menu: named by its heading (or label) and the picked option. */
function AccessMenu({ labelledBy, label, value, options, align, onChange, describedBy, className }: AccessMenuProps) {
  const buttonId = React.useId()
  const labelId = React.useId()
  const current = options.find((o) => o.value === value)?.label ?? value
  return (
    <>
      {label && (
        <span id={labelId} className="sr-only">
          {label}
        </span>
      )}
      <DropdownMenu
        align={align}
        className="w-72"
        trigger={
          <Button
            id={buttonId}
            variant="tertiary"
            data-slot="share-access-trigger"
            aria-labelledby={`${labelledBy ?? labelId} ${buttonId}`}
            aria-describedby={describedBy}
            className={className}
          >
            <span className="truncate">{current}</span>
            <NavArrowDown aria-hidden />
          </Button>
        }
      >
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value} label={o.label} description={o.description} />
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenu>
    </>
  )
}

interface MemberRowProps {
  member: ShareMember
  you: boolean
  external: boolean
  role: string
  busy: boolean
  error?: string
  roles: ShareRole[]
  roleLabel: (id: string) => string
  labels: ReturnType<typeof useLabels>
  onRoleChange: (role: string) => void
  onRemove: () => void
}

function MemberRow({ member, you, external, role, busy, error, roles, roleLabel, labels, onRoleChange, onRemove }: MemberRowProps) {
  const errorId = React.useId()
  const current = roleLabel(role)
  return (
    <li data-member-id={member.id} className="flex flex-col py-1">
      <div className="flex min-h-10 items-center gap-3">
        <MemberAvatar member={member} />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-1.5 text-base leading-5 font-medium text-text-default">
            <span className="truncate">
              {member.name}
              {you && <span className="font-normal text-text-muted"> ({labels.shareDialogYou})</span>}
            </span>
            {external && (
              <Badge tone="amber" size="sm">
                {labels.shareDialogExternal}
              </Badge>
            )}
          </span>
          <span className="truncate text-sm leading-[18px] text-text-muted">
            {member.email}
            {member.pending && ` · ${labels.shareDialogPending}`}
          </span>
          {error && (
            <span id={errorId} className="text-sm text-text-destructive">
              {error}
            </span>
          )}
        </div>
        {member.owner ? (
          <span className="shrink-0 pe-2 text-sm text-text-muted">{labels.shareDialogOwner}</span>
        ) : (
          <DropdownMenu
            align="end"
            className="w-64"
            trigger={
              <Button
                variant="tertiary"
                loading={busy}
                // Loading only stops a click; the menu opens on pointer down and keys. While a
                // change is on its way the menu stays shut, so a second request can't race it.
                onPointerDown={busy ? (e) => e.preventDefault() : undefined}
                onKeyDown={busy ? (e) => ['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key) && e.preventDefault() : undefined}
                data-slot="share-role-trigger"
                aria-label={labels.shareDialogRoleOf(member.name, current)}
                aria-describedby={error ? errorId : undefined}
                className="shrink-0"
              >
                {current}
                <NavArrowDown aria-hidden />
              </Button>
            }
          >
            <DropdownMenuRadioGroup value={role} onValueChange={onRoleChange}>
              {roles.map((r) => (
                <DropdownMenuRadioItem key={r.id} value={r.id} label={r.label} description={r.description} />
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuGroup>
              <DropdownMenuItem
                label={labels.shareDialogRemoveAccess}
                onSelect={onRemove}
                renderLabel={(label) => <span className="text-text-destructive">{label}</span>}
              />
            </DropdownMenuGroup>
          </DropdownMenu>
        )}
      </div>
    </li>
  )
}
