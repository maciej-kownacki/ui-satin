'use client'

import * as React from 'react'
import { Check, EditPencil, Xmark } from 'iconoir-react'
import { useSatinLabels } from '@uisatin/ui/labels'
import { cn } from '@uisatin/ui/lib/utils'
import { Spinner } from '@uisatin/ui/spinner'

/**
 * Inline edit: a value fixed where it's read, without a modal: a record's title, an amount, the
 * next step. At rest it is the text itself, in the surrounding type (inside an `h1` it stays
 * h1-sized), as a button ("Title, Northwind renewal. Edit"); hover draws a quiet bg/hover box
 * around it and a small pencil at its end. A click, Enter or Space turns it into a bare `input`
 * (`textarea` with `multiline`) on the same box, so nothing moves: same font, padding and edge.
 *
 * - Keys: Enter saves (multiline: Enter adds a line, ⌘ or Ctrl+Enter saves), Escape cancels and
 *   puts focus back on the text (it never closes an enclosing Dialog or Popover, even while
 *   saving). Enter is ignored while an IME is composing.
 * - Once the value differs from the saved one, a check ("Save", status green) and a cross ("Cancel",
 *   muted, red on hover) show inside the field at its end: icon buttons a line of its font square,
 *   doing what Enter and Escape do. The editor keeps room for them from the start, so text never
 *   runs under them and nothing reflows when they appear; while saving the spinner takes their
 *   place. Clicking them leaves focus in the editor; tabbing to them isn't a blur.
 * - Leaving the field cancels: a click outside or Tab out of the component closes the editor and
 *   puts back the value it had (or the empty field), without calling `onSave`. Only Enter or the
 *   check saves. `submitOnBlur` makes leaving save instead; then an unchanged value closes without
 *   calling `onSave`, and an invalid one stays open with its error without holding focus. A blur
 *   while saving is ignored. Switching windows isn't a blur.
 * - `validate(value)` returns the message to show under the field (`aria-invalid`,
 *   `aria-describedby`); saving is blocked while it returns one. It first runs on a save, then on
 *   every keystroke until the value is valid.
 * - `onSave(value)` may return a promise: the editor stays, read-only, with a spinner after 300ms.
 *   Resolved: the text shows the new value with a check that fades, and "Saved" is read out from
 *   the component's one `role="status"`. Rejected: the editor stays open with what was typed and
 *   the error's message (or "Couldn't save this change"); Enter tries again, Escape reverts. As in
 *   Data grid's cell editing.
 * - Focus goes back to the text after a save only if it was still in the editor (or on its check
 *   or cross), so a save never pulls focus back from where it went.
 * - `format(value)` turns the raw value into the shown text ("48000" → "$48,000"); the editor
 *   always holds the raw value. Single-line text stays on one line, ellipsed like the input; use
 *   `multiline` for text that wraps.
 * - `disabled`: plain text, not focusable, on the same box so it lines up with editable ones.
 *
 * The box reaches 8px past the text on each side and 4px above and below (negative margins), so
 * place it where the text belongs. Other props, `ref` included, go to the root `span`.
 */

/** The words Inline edit says on its own. They join SatinLabels, so the app translates them there. */
export const inlineEditLabels = {
  /** The text's name at rest: "Title, Northwind renewal. Edit". `text` is the shown value, or the placeholder. */
  inlineEditTrigger: (label: string, text: string): string => `${label}, ${text}. Edit`,
  /** In the name at rest when there is no value and no placeholder. */
  inlineEditEmpty: 'empty',
  /** Read out when a save finishes. */
  inlineEditSaved: 'Saved',
  /** A failed save whose error has no message of its own. */
  inlineEditSaveFailed: 'Couldn’t save this change',
  /** After a failed save's message, for screen readers. */
  inlineEditRetryHint: (multiline: boolean): string =>
    multiline ? 'Ctrl+Enter or ⌘+Enter to try again, Escape to undo' : 'Enter to try again, Escape to undo',
  /** Describes the multiline editor. */
  inlineEditMultilineHint: 'Enter adds a line. Ctrl+Enter or ⌘+Enter saves, Escape cancels.',
  /** The check inside the field once the value changes. */
  inlineEditSave: 'Save',
  /** The cross inside the field once the value changes. */
  inlineEditCancel: 'Cancel',
}

type InlineEditLabels = typeof inlineEditLabels
declare module '@uisatin/ui/labels' {
  interface SatinLabelSet extends InlineEditLabels {}
}

const useLabels = () => {
  const labels = useSatinLabels()
  return React.useMemo(() => ({ ...inlineEditLabels, ...labels }), [labels])
}

export interface InlineEditProps
  extends Omit<React.ComponentProps<'span'>, 'children' | 'defaultValue' | 'onChange' | 'placeholder' | 'inputMode'> {
  /** The field's name for screen readers: "Title". The editor is named by it; the text at rest starts with it. */
  label: string
  /** The saved value, controlled. Update it in `onSave`. */
  value?: string
  /** The value at first, uncontrolled. Default "". */
  defaultValue?: string
  /** Saves a changed, valid value. A promise shows saving; a rejection keeps the editor open with its message. */
  onSave?: (value: string) => void | Promise<void>
  /** Shown muted while the value is empty, at rest and in the editor: "Add a summary". */
  placeholder?: string
  /** A textarea that grows with its text: Enter adds a line, ⌘ or Ctrl+Enter saves. */
  multiline?: boolean
  /** The error to show for a value, or undefined when it's valid. Saving waits until it's valid. */
  validate?: (value: string) => string | undefined
  /** The shown text for a value ("$48,000"); the editor holds the raw value. */
  format?: (value: string) => string
  /** Plain text, not editable. */
  disabled?: boolean
  /** Leaving the field saves a changed value. Default false: leaving cancels, like Escape. */
  submitOnBlur?: boolean
  /** The editor's `inputMode`: "decimal" for an amount brings up a number pad on phones. */
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']
}

type Problem = { kind: 'invalid' | 'failed'; message: string }

const messageOf = (error: unknown) =>
  error instanceof Error && error.message ? error.message : typeof error === 'string' && error ? error : undefined

const SPINNER_DELAY = 300
const SAVED_FOR = 1400
const STATUS_FOR = 5000

const iconProps = {
  width: 14,
  height: 14,
  strokeWidth: 1.875,
  'aria-hidden': true,
} as const

export function InlineEdit({
  label,
  value,
  defaultValue = '',
  onSave,
  placeholder,
  multiline = false,
  validate,
  format,
  disabled = false,
  submitOnBlur = false,
  inputMode,
  className,
  ref,
  ...props
}: InlineEditProps) {
  const labels = useLabels()
  const [own, setOwn] = React.useState(defaultValue)
  const current = value !== undefined ? value : own

  const [editing, setEditing] = React.useState(false)
  const [draft, setDraft] = React.useState('')
  const [problem, setProblem] = React.useState<Problem | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [spinner, setSpinner] = React.useState(false)
  const [saved, setSaved] = React.useState(0)
  // One status region. A counter re-announces the same words (a new node each time).
  const [message, setMessage] = React.useState({ text: '', n: 0 })

  // Turned disabled mid-edit: the editor and its error go; the value stays as saved.
  if (disabled && (editing || problem)) {
    setEditing(false)
    setProblem(null)
  }

  const rootRef = React.useRef<HTMLSpanElement>(null)
  const readRef = React.useRef<HTMLButtonElement>(null)
  const editorRef = React.useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  const focusRequest = React.useRef<'editor' | 'read' | null>(null)
  const token = React.useRef<object | null>(null)
  const timers = React.useRef(new Set<ReturnType<typeof setTimeout>>())
  const id = React.useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`

  const later = (fn: () => void, ms: number) => {
    const t = setTimeout(() => {
      timers.current.delete(t)
      fn()
    }, ms)
    timers.current.add(t)
    return t
  }
  React.useEffect(() => {
    const all = timers.current
    return () => {
      token.current = null
      all.forEach(clearTimeout)
    }
  }, [])

  React.useEffect(() => {
    if (!saved) return
    const t = later(() => setSaved(0), SAVED_FOR)
    return () => {
      clearTimeout(t)
      timers.current.delete(t)
    }
  }, [saved])

  React.useLayoutEffect(() => {
    const want = focusRequest.current
    if (!want) return
    focusRequest.current = null
    if (want === 'read') readRef.current?.focus()
    else {
      const el = editorRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    }
  })

  // Escape belongs to the editor. Radix layers (Dialog, Popover, Sheet) listen for it on the
  // document in the capture phase, before the editor's own handler runs; marking it handled on the
  // window, earlier still, keeps them open (they skip a prevented Escape), saving or not.
  React.useEffect(() => {
    const el = rootRef.current
    const win = el?.ownerDocument.defaultView
    if (!editing || !el || !win) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && e.target instanceof Node && el.contains(e.target)) e.preventDefault()
    }
    win.addEventListener('keydown', onKey, true)
    return () => win.removeEventListener('keydown', onKey, true)
  }, [editing, multiline])

  // The textarea grows with its text; its height is the content's, the box's padding included.
  React.useLayoutEffect(() => {
    const el = editorRef.current
    if (!editing || !multiline || !el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [editing, multiline, draft])

  // It empties after a while, so a heading holding the field doesn't keep "Saved" in its text.
  const statusTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const announce = (text: string) => {
    setMessage((m) => ({ text, n: m.n + 1 }))
    if (statusTimer.current) clearTimeout(statusTimer.current)
    statusTimer.current = later(() => setMessage((m) => ({ text: '', n: m.n })), STATUS_FOR)
  }

  // Focus still in the editor or its check and cross: only then does it go back to the text.
  const editorHasFocus = () => {
    const root = rootRef.current
    return !!root && root.contains(root.ownerDocument.activeElement)
  }

  const start = () => {
    if (disabled) return
    setDraft(current)
    setProblem(null)
    setEditing(true)
    focusRequest.current = 'editor'
  }

  const close = (returnFocus: boolean) => {
    setEditing(false)
    setProblem(null)
    if (returnFocus) focusRequest.current = 'read'
  }

  const fail = (error: unknown) => {
    const message = messageOf(error) ?? labels.inlineEditSaveFailed
    setProblem({ kind: 'failed', message })
    announce(message)
  }

  const succeed = (next: string) => {
    if (value === undefined) setOwn(next)
    close(editorHasFocus())
    setSaved((n) => n + 1)
    announce(labels.inlineEditSaved)
  }

  const commit = (fromKey: boolean) => {
    if (saving) return
    const next = draft
    if (next === current) {
      close(fromKey && editorHasFocus())
      return
    }
    const invalid = validate?.(next)
    if (invalid) {
      setProblem({ kind: 'invalid', message: invalid })
      if (fromKey) announce(invalid)
      return
    }
    let result: unknown
    try {
      result = onSave?.(next)
    } catch (error) {
      fail(error)
      return
    }
    if (!result || typeof (result as PromiseLike<unknown>).then !== 'function') {
      succeed(next)
      return
    }
    const mine = {}
    token.current = mine
    setSaving(true)
    const delay = later(() => token.current === mine && setSpinner(true), SPINNER_DELAY)
    const done = () => {
      clearTimeout(delay)
      timers.current.delete(delay)
      token.current = null
      setSaving(false)
      setSpinner(false)
    }
    ;(result as PromiseLike<unknown>).then(
      () => {
        if (token.current !== mine) return
        done()
        succeed(next)
      },
      (error: unknown) => {
        if (token.current !== mine) return
        done()
        fail(error)
      },
    )
  }

  const cancel = () => {
    if (saving) return
    close(editorHasFocus())
  }

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const next = e.target.value
    setDraft(next)
    if (problem?.kind === 'invalid') {
      const invalid = validate?.(next)
      setProblem(invalid ? { kind: 'invalid', message: invalid } : null)
    }
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      // Handled even while saving (nothing to cancel then): it never reaches an enclosing Dialog.
      e.preventDefault()
      e.stopPropagation()
      cancel()
      return
    }
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return
    if (multiline && !(e.metaKey || e.ctrlKey)) return
    e.preventDefault()
    commit(true)
  }

  // On the box, so moving between the editor and its check and cross isn't a blur.
  const onBlur = (e: React.FocusEvent<HTMLElement>) => {
    if (!editing || saving) return
    if (e.relatedTarget instanceof Node && rootRef.current?.contains(e.relatedTarget)) return
    // The window lost focus (another app, another tab): the editor gets it back on return.
    if (!e.currentTarget.ownerDocument.hasFocus()) return
    if (submitOnBlur && draft !== current) commit(false)
    else close(false)
  }

  const shown = current ? (format ? format(current) : current) : ''
  const empty = !shown
  const text = empty ? placeholder ?? '' : shown
  const failed = problem?.kind === 'failed'
  const describedBy = [problem && errorId, multiline && hintId].filter(Boolean).join(' ') || undefined

  // Layout Free's utilities cover; the rest is inline-edit.css. One box for every state.
  const fieldClass = 'satin-inline-edit-field m-0 block w-full min-w-0 rounded-md border-0 bg-transparent py-1 ps-2 text-start'
  const shownText = (
    <span className={cn('block', multiline ? 'break-words whitespace-pre-wrap' : 'truncate', empty && 'text-text-muted')}>{text}</span>
  )
  let field: React.ReactNode
  if (disabled) {
    field = (
      <span data-slot="inline-edit-text" data-empty={empty || undefined} className={fieldClass}>
        {shownText}
      </span>
    )
  } else if (editing) {
    const shared = {
      ref: editorRef,
      'data-slot': 'inline-edit-editor',
      className: cn(fieldClass, 'placeholder:text-text-muted', multiline && 'resize-none overflow-hidden break-words whitespace-pre-wrap'),
      value: draft,
      placeholder,
      readOnly: saving,
      'aria-label': label,
      'aria-invalid': problem ? true : undefined,
      'aria-describedby': describedBy,
      'aria-busy': saving || undefined,
      onChange,
      onKeyDown,
    }
    field = multiline ? <textarea {...shared} rows={1} /> : <input {...shared} type="text" autoComplete="off" inputMode={inputMode} />
  } else {
    field = (
      <button
        ref={readRef}
        type="button"
        data-slot="inline-edit-trigger"
        data-empty={empty || undefined}
        className={cn(fieldClass, 'hover:bg-bg-hover')}
        aria-label={labels.inlineEditTrigger(label, text || labels.inlineEditEmpty)}
        onClick={start}
      >
        {shownText}
      </button>
    )
  }

  return (
    <span
      data-slot="inline-edit"
      data-multiline={multiline || undefined}
      data-disabled={disabled || undefined}
      className={cn('block min-w-0', className)}
      {...props}
      ref={(node: HTMLSpanElement | null) => {
        rootRef.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      }}
    >
      <span data-slot="inline-edit-box" className="satin-inline-edit-box relative block min-w-0" onBlur={onBlur}>
        {field}
        {!disabled && (
          <span
            className="satin-inline-edit-end pointer-events-none absolute end-2 top-1/2 grid size-3.5 -translate-y-1/2 place-items-center text-text-muted"
            aria-hidden
          >
            {editing ? (
              spinner && <Spinner size="sm" label={null} />
            ) : saved ? (
              <Check key={saved} {...iconProps} data-slot="inline-edit-saved" className="satin-inline-edit-saved text-status-green-fg" />
            ) : (
              <EditPencil {...iconProps} className="satin-inline-edit-pencil opacity-0" />
            )}
          </span>
        )}
        {editing && !saving && draft !== current && (
          <span data-slot="inline-edit-actions" className="absolute end-1 top-1 flex gap-0.5">
            {(
              [
                [
                  labels.inlineEditSave,
                  <Check {...iconProps} />,
                  'satin-inline-edit-save text-status-green-fg',
                  () => {
                    // From the keyboard: the check goes while saving, so focus waits in the editor.
                    editorRef.current?.focus()
                    commit(true)
                  },
                ],
                [labels.inlineEditCancel, <Xmark {...iconProps} />, 'satin-inline-edit-cancel text-text-muted', cancel],
              ] as const
            ).map(([name, icon, tone, act]) => (
              <button
                key={name}
                type="button"
                className={cn(
                  'grid size-[1lh] place-items-center rounded-sm outline-none transition-colors duration-(--duration-fast) ease-(--ease-out)',
                  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-action-focus-ring focus-visible:outline-solid',
                  tone,
                )}
                aria-label={name}
                // The pointer leaves focus in the editor, as Enter and Escape would.
                onMouseDown={(e) => e.preventDefault()}
                onClick={act}
                onKeyDown={(e) => {
                  if (e.key !== 'Escape') return
                  e.preventDefault()
                  e.stopPropagation()
                  cancel()
                }}
              >
                {icon}
              </button>
            ))}
          </span>
        )}
      </span>
      {editing && problem && (
        <span id={errorId} data-slot="inline-edit-error" className="mt-1 block text-sm leading-5 font-normal tracking-normal text-text-destructive">
          {problem.message}
          {failed && <span className="sr-only"> {labels.inlineEditRetryHint(multiline)}</span>}
        </span>
      )}
      {editing && multiline && (
        <span id={hintId} className="sr-only">
          {labels.inlineEditMultilineHint}
        </span>
      )}
      <span role="status" className="sr-only">
        <span key={message.n}>{message.text}</span>
      </span>
    </span>
  )
}
