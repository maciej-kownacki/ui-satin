import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { Toaster, toast, type ToastOptions } from '../components/toast'

// toast() keeps one store for the page; empty it between tests.
afterEach(async () => {
  act(() => toast.dismiss())
  await act(() => new Promise((resolve) => setTimeout(resolve, 600)))
})

describe('Toast', () => {
  it('shows what toast() says, with its action', async () => {
    const onUndo = vi.fn()
    renderWithSatin(<Toaster />)
    act(() => {
      toast.success('Deal moved', { description: 'Acme is in Negotiation.', action: { label: 'Undo', onClick: onUndo } })
    })
    expect(screen.getByText('Deal moved')).toBeTruthy()
    expect(screen.getByText('Acme is in Negotiation.')).toBeTruthy()
    screen.getByRole('button', { name: 'Undo' }).click()
    expect(onUndo).toHaveBeenCalledOnce()
  })

  it('shows details under the row', async () => {
    renderWithSatin(<Toaster />)
    act(() => {
      toast('3 files uploaded', { details: <ul aria-label="Files"><li>a.pdf</li></ul> })
    })
    expect(screen.getByRole('list', { name: 'Files' }).closest('[data-slot="toast-details"]')).toBeTruthy()
  })

  it('takes the action word from the labels when given a function', async () => {
    renderWithSatin(<Toaster />, { labels: { cancel: 'Anuluj' } })
    act(() => {
      toast('Upload started', { action: { label: (labels) => labels.cancel } })
    })
    expect(screen.getByRole('button', { name: 'Anuluj' })).toBeTruthy()
  })

  it('takes F8 to the toasts, and Enter on Close closes it', async () => {
    const { user } = renderWithSatin(<Toaster />, { labels: { close: 'Zamknij', notifications: 'Powiadomienia' } })
    act(() => {
      toast('Saved', { duration: Infinity })
    })
    await user.keyboard('[F8]')
    expect(screen.getByRole('region', { name: /Powiadomienia/ }).contains(document.activeElement)).toBe(true)
    await user.tab()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zamknij' }))
    await user.keyboard('{Enter}')
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)))
    expect(screen.queryByText('Saved')).toBeNull()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<Toaster />, { theme })
    act(() => {
      toast.warning('Sync paused', { description: 'Reconnect to carry on.', action: { label: 'Retry' } })
    })
    await expectNoAxeViolations()
  })
})

/* ---------- countdown: on a fake clock, so the timing holds on a busy machine ---------- */

const tick = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })
const bar = () => document.querySelector<HTMLElement>('[data-slot="toast-countdown"]')
/** F8, as Radix listens for it: focus goes to the toasts' region. */
const pressF8 = () => act(() => void fireEvent.keyDown(document, { key: 'F8', code: 'F8' }))

/** The demo's toast: Undo for 400 ms, with its keyboard way for screen readers. */
const rejected = (options: ToastOptions = {}) =>
  toast('Candidate rejected', {
    description: 'Maya Chen · Product designer',
    action: { label: 'Undo', altText: 'Undo with Ctrl+Z' },
    duration: 400,
    countdown: true,
    ...options,
  })

describe('Toast timer and countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    act(() => toast.dismiss())
    tick(600)
    vi.useRealTimers()
  })

  it('closes a toast by itself after its duration', () => {
    renderWithSatin(<Toaster />)
    act(() => {
      toast('Saved', { duration: 200 })
    })
    tick(199)
    expect(screen.getByText('Saved')).toBeTruthy()
    tick(1 + 500)
    expect(screen.queryByText('Saved')).toBeNull()
  })

  it('draws a bar hidden from screen readers that drains over the duration', () => {
    renderWithSatin(<Toaster />)
    act(() => {
      rejected()
    })
    const countdown = bar()
    expect(countdown?.getAttribute('aria-hidden')).toBe('true')
    expect(countdown?.dataset.state).toBe('running')
    expect(countdown?.style.animationDuration).toBe('400ms')
    expect(countdown?.style.animationPlayState).toBe('running')
    expect(countdown?.closest('[data-slot="toast"]')).toBeTruthy()
    // The action still tells screen readers the way to undo without the toast.
    expect(screen.getByRole('button', { name: 'Undo' }).getAttribute('data-radix-toast-announce-alt')).toBe('Undo with Ctrl+Z')
  })

  it('draws nothing without countdown, or with no time to count', () => {
    renderWithSatin(<Toaster />)
    act(() => {
      toast('Saved', { duration: 400 })
      toast('Uploading', { duration: Infinity, countdown: true })
    })
    expect(bar()).toBeNull()
  })

  it('stops with the timer while focus is in the toasts, and goes on from there when it leaves', () => {
    renderWithSatin(
      <>
        <button type="button">Reject</button>
        <Toaster />
      </>,
      { labels: { notifications: 'Powiadomienia' } },
    )
    act(() => {
      rejected()
    })
    tick(100)
    pressF8()
    expect(screen.getByRole('region', { name: /Powiadomienia/ }).contains(document.activeElement)).toBe(true)
    expect(bar()?.dataset.state).toBe('paused')
    expect(bar()?.style.animationPlayState).toBe('paused')
    // Paused well past its whole duration, it's still there.
    tick(5000)
    expect(screen.getByText('Candidate rejected')).toBeTruthy()

    act(() => screen.getByRole('button', { name: 'Reject' }).focus())
    expect(bar()?.dataset.state).toBe('running')
    // It goes on with the 300 ms it had left, no more, no less.
    tick(299)
    expect(bar()?.dataset.state).toBe('running')
    tick(1)
    expect(bar()?.dataset.state).toBe('expired')
    tick(500)
    expect(screen.queryByText('Candidate rejected')).toBeNull()
  })

  it('stops while the pointer is over the toasts', () => {
    renderWithSatin(<Toaster />)
    act(() => {
      rejected()
    })
    const region = screen.getByRole('region').querySelector('ol') as HTMLElement
    act(() => void fireEvent.pointerMove(screen.getByText('Candidate rejected')))
    expect(bar()?.dataset.state).toBe('paused')
    tick(5000)
    expect(screen.getByText('Candidate rejected')).toBeTruthy()
    act(() => void fireEvent.pointerLeave(region))
    expect(bar()?.dataset.state).toBe('running')
    tick(400)
    expect(bar()?.dataset.state).toBe('expired')
  })

  it('stops while the window is in the background', () => {
    renderWithSatin(<Toaster />)
    act(() => {
      rejected()
    })
    act(() => {
      window.dispatchEvent(new Event('blur'))
    })
    expect(bar()?.dataset.state).toBe('paused')
    tick(5000)
    expect(screen.getByText('Candidate rejected')).toBeTruthy()
    act(() => {
      window.dispatchEvent(new Event('focus'))
    })
    expect(bar()?.dataset.state).toBe('running')
  })

  it('stops for good when the same toast is updated to Infinity', () => {
    renderWithSatin(<Toaster />)
    act(() => {
      rejected({ id: 'reject-maya' })
    })
    tick(200)
    act(() => {
      rejected({ id: 'reject-maya', duration: Infinity })
    })
    expect(bar()).toBeNull()
    tick(5000)
    expect(screen.getByText('Candidate rejected')).toBeTruthy()
  })

  it('starts over when the same toast gets a new duration', () => {
    renderWithSatin(<Toaster />)
    act(() => {
      rejected({ id: 'reject-maya' })
    })
    tick(300)
    act(() => {
      rejected({ id: 'reject-maya', duration: 500 })
    })
    expect(bar()?.style.animationDuration).toBe('500ms')
    tick(499)
    expect(bar()?.dataset.state).toBe('running')
    tick(1)
    expect(bar()?.dataset.state).toBe('expired')
  })
})

describe('Toast countdown, by keyboard and on the real clock', () => {
  it('takes Undo with Enter, in the app’s words, and leaves by it', async () => {
    const onUndo = vi.fn()
    const { user } = renderWithSatin(<Toaster />, { labels: { close: 'Zamknij' } })
    act(() => {
      rejected({ duration: 5000, action: { label: 'Undo', altText: 'Undo with Ctrl+Z', onClick: onUndo } })
    })
    expect(screen.getByRole('button', { name: 'Zamknij' })).toBeTruthy()
    await user.keyboard('[F8]')
    await user.tab()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Undo' }))
    await user.keyboard('{Enter}')
    expect(onUndo).toHaveBeenCalledOnce()
    // It left by its action, not by running out: the bar stops where it was.
    expect(bar()?.dataset.state).toBe('paused')
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    renderWithSatin(<Toaster />, { theme })
    act(() => {
      rejected({ duration: 5000 })
    })
    await expectNoAxeViolations()
  })
})

/* ---------- onClose: why it left, once ---------- */

describe('Toast onClose', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    act(() => toast.dismiss())
    tick(600)
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('says "action" when its action is taken, once', () => {
    const onClose = vi.fn()
    renderWithSatin(<Toaster />)
    act(() => {
      rejected({ onClose })
    })
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Undo' })))
    expect(onClose).toHaveBeenCalledExactlyOnceWith('action')
    tick(600)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('says "close" for the close button, Escape and toast.dismiss', () => {
    const onClose = vi.fn()
    renderWithSatin(<Toaster />)
    act(() => {
      toast('Saved', { duration: Infinity, onClose })
    })
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Close' })))
    expect(onClose).toHaveBeenCalledExactlyOnceWith('close')
    tick(600)

    const onEscape = vi.fn()
    act(() => {
      toast('Moved', { duration: Infinity, onClose: onEscape })
    })
    const close = screen.getByRole('button', { name: 'Close' })
    act(() => close.focus())
    act(() => void fireEvent.keyDown(close, { key: 'Escape', code: 'Escape' }))
    expect(onEscape).toHaveBeenCalledExactlyOnceWith('close')
    tick(600)

    const onDismiss = vi.fn()
    let id = ''
    act(() => {
      id = toast('Archived', { duration: Infinity, onClose: onDismiss })
    })
    act(() => toast.dismiss(id))
    act(() => toast.dismiss(id))
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith('close')
  })

  it('says "expire" when its time runs out', () => {
    const onClose = vi.fn()
    renderWithSatin(<Toaster />)
    act(() => {
      rejected({ onClose })
    })
    tick(399)
    expect(onClose).not.toHaveBeenCalled()
    tick(1)
    expect(onClose).toHaveBeenCalledExactlyOnceWith('expire')
    tick(600)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('tells the toast a new one replaces under the same id that it closed', () => {
    const first = vi.fn()
    const second = vi.fn()
    renderWithSatin(<Toaster />)
    act(() => {
      rejected({ id: 'reject-maya', onClose: first })
    })
    act(() => {
      rejected({ id: 'reject-maya', onClose: second })
    })
    expect(first).toHaveBeenCalledExactlyOnceWith('close')
    expect(second).not.toHaveBeenCalled()
    tick(400)
    expect(second).toHaveBeenCalledExactlyOnceWith('expire')
    expect(first).toHaveBeenCalledOnce()
  })

  it('warns and calls back with "expire" when no Toaster is mounted', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const order: string[] = []
    const onClose = vi.fn(() => order.push('onClose'))
    toast('Comment deleted', { onClose })
    order.push('after toast()')
    expect(onClose).not.toHaveBeenCalled()
    await Promise.resolve()
    expect(onClose).toHaveBeenCalledExactlyOnceWith('expire')
    expect(order).toEqual(['after toast()', 'onClose'])
    expect(warn).toHaveBeenCalledOnce()
    // A Toaster mounted later shows it, but doesn't call back a second time.
    renderWithSatin(<Toaster />)
    act(() => toast.dismiss())
    expect(onClose).toHaveBeenCalledOnce()
  })
})

/* ---------- toast.promise: one toast that follows the work ---------- */

/** A promise the test settles by hand. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
const settle = (fn: () => void) =>
  act(async () => {
    fn()
    await Promise.resolve()
  })
const tile = () => document.querySelector<HTMLElement>('[data-slot="toast-icon"]')
const card = () => document.querySelector<HTMLElement>('[data-slot="toast"]')
/** Text on the card, not the live region that reads it out. */
const onCard = { selector: '[data-slot="toast-title"], [data-slot="toast-description"]' }

describe('toast.promise', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    act(() => toast.dismiss())
    tick(600)
    vi.useRealTimers()
  })

  it('shows a spinner while it runs, then success on the same toast, and closes once', async () => {
    const onClose = vi.fn()
    const work = deferred<{ name: string }>()
    renderWithSatin(<Toaster />)
    act(() => {
      void toast.promise(work.promise, { loading: 'Uploading…', success: (file) => `${file.name} uploaded`, error: 'Upload failed' }, { onClose })
    })
    const li = card()
    expect(screen.getByText('Uploading…', onCard)).toBeTruthy()
    expect(li?.dataset.intent).toBe('neutral')
    expect(tile()?.dataset.phase).toBe('loading')
    expect(tile()?.querySelector('[data-slot="spinner"]')).toBeTruthy()
    // No timer while it runs.
    tick(60_000)
    expect(screen.getByText('Uploading…', onCard)).toBeTruthy()

    await settle(() => work.resolve({ name: 'brief.pdf' }))
    expect(screen.getByText('brief.pdf uploaded', onCard)).toBeTruthy()
    expect(card()).toBe(li)
    expect(li?.dataset.intent).toBe('success')
    expect(tile()?.dataset.phase).toBe('success')
    expect(onClose).not.toHaveBeenCalled()

    // Then a success toast's time, 5 s.
    tick(4999)
    expect(onClose).not.toHaveBeenCalled()
    tick(1)
    expect(onClose).toHaveBeenCalledExactlyOnceWith('expire')
    tick(600)
    expect(screen.queryByText('brief.pdf uploaded', onCard)).toBeNull()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('stays on an error, and Retry runs the work again on the same toast', async () => {
    const onClose = vi.fn()
    const runs = [deferred<string>(), deferred<string>()]
    const work = vi.fn(() => runs[work.mock.calls.length - 1].promise)
    renderWithSatin(<Toaster />)
    act(() => {
      void toast.promise(work, { loading: 'Exporting…', success: 'Exported', error: (e) => `Export failed: ${(e as Error).message}` }, { onClose }).catch(() => {})
    })
    const li = card()
    await settle(() => runs[0].reject(new Error('timeout')))
    expect(screen.getByText('Export failed: timeout', onCard)).toBeTruthy()
    expect(li?.dataset.intent).toBe('error')
    tick(60_000)
    expect(screen.getByText('Export failed: timeout', onCard)).toBeTruthy()

    const retry = screen.getByRole('button', { name: 'Retry' })
    act(() => retry.focus())
    act(() => void fireEvent.click(retry))
    expect(work).toHaveBeenCalledTimes(2)
    expect(card()).toBe(li)
    expect(screen.getByText('Exporting…', onCard)).toBeTruthy()
    expect(tile()?.dataset.phase).toBe('loading')
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    // Its button went away, so focus is on the toast.
    expect(document.activeElement).toBe(li)

    await settle(() => runs[1].resolve('ok'))
    expect(screen.getByText('Exported', onCard)).toBeTruthy()
    expect(card()).toBe(li)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('offers no Retry for a promise it can’t start again, or when the error brings its own action', async () => {
    const onReport = vi.fn()
    const first = deferred<void>()
    renderWithSatin(<Toaster />)
    act(() => {
      void toast.promise(first.promise, { loading: 'Saving…', success: 'Saved', error: 'Not saved' }, { id: 'a' }).catch(() => {})
    })
    await settle(() => first.reject(new Error('x')))
    expect(screen.getByText('Not saved', onCard)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    act(() => toast.dismiss())
    tick(600)

    const second = deferred<void>()
    act(() => {
      void toast
        .promise(() => second.promise, {
          loading: 'Saving…',
          success: 'Saved',
          error: { title: 'Not saved', description: 'The server is down.', action: { label: 'Report', onClick: onReport } },
        })
        .catch(() => {})
    })
    await settle(() => second.reject(new Error('x')))
    expect(screen.getByText('The server is down.', onCard)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Report' })))
    expect(onReport).toHaveBeenCalledOnce()
  })

  it('takes whole states, with the shared options under them', async () => {
    const work = deferred<number>()
    renderWithSatin(<Toaster />)
    act(() => {
      void toast.promise(
        work.promise,
        {
          loading: { title: 'Importing contacts', details: <div role="progressbar" aria-label="Import" /> },
          success: (count) => ({ title: `${count} contacts imported`, action: { label: 'View' }, countdown: true }),
          error: 'Import failed',
        },
        { description: 'From people.csv', closeButton: false },
      )
    })
    expect(screen.getByRole('progressbar', { name: 'Import' })).toBeTruthy()
    expect(screen.getByText('From people.csv', onCard)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
    expect(bar()).toBeNull()

    await settle(() => work.resolve(42))
    expect(screen.getByText('42 contacts imported', onCard)).toBeTruthy()
    expect(screen.getByText('From people.csv', onCard)).toBeTruthy()
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(screen.getByRole('button', { name: 'View' })).toBeTruthy()
    expect(bar()).toBeTruthy()
  })

  it('stays closed when it was dismissed while the work ran', async () => {
    const onClose = vi.fn()
    const work = deferred<void>()
    renderWithSatin(<Toaster />)
    act(() => {
      void toast.promise(work.promise, { loading: 'Syncing…', success: 'Synced', error: 'Sync failed' }, { id: 'sync', onClose })
    })
    act(() => toast.dismiss('sync'))
    expect(onClose).toHaveBeenCalledExactlyOnceWith('close')
    tick(600)
    await settle(() => work.resolve())
    expect(screen.queryByText('Synced', onCard)).toBeNull()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('leaves a toast shown again under its id alone', async () => {
    const work = deferred<void>()
    renderWithSatin(<Toaster />)
    act(() => {
      void toast.promise(work.promise, { loading: 'Syncing…', success: 'Synced', error: 'Sync failed' }, { id: 'sync' })
    })
    act(() => {
      toast('Sync cancelled', { id: 'sync', duration: Infinity })
    })
    await settle(() => work.resolve())
    expect(screen.getByText('Sync cancelled', onCard)).toBeTruthy()
    expect(screen.queryByText('Synced', onCard)).toBeNull()
  })

  it('returns the work’s promise, and takes work that throws at once', async () => {
    renderWithSatin(<Toaster />)
    let result: Promise<string> | undefined
    act(() => {
      result = toast.promise(Promise.resolve('done'), { loading: 'Working…', success: 'Done', error: 'Failed' })
    })
    await expect(result).resolves.toBe('done')

    let thrown: Promise<never> | undefined
    act(() => {
      thrown = toast.promise(
        () => {
          throw new Error('bad input')
        },
        { loading: 'Working…', success: 'Done', error: (e) => (e as Error).message },
        { id: 'throws' },
      )
    })
    await expect(thrown).rejects.toThrow('bad input')
    await act(async () => {})
    expect(screen.getByText('bad input', onCard)).toBeTruthy()
  })

  it('shows the error when the success function throws, instead of spinning on', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const work = deferred<{ name: string } | undefined>()
    renderWithSatin(<Toaster />)
    act(() => {
      void toast.promise(work.promise, { loading: 'Saving…', success: (u) => `Saved ${u!.name}`, error: 'Not saved' })
    })
    await settle(() => work.resolve(undefined))
    expect(screen.getByText('Not saved', onCard)).toBeTruthy()
    expect(card()?.dataset.intent).toBe('error')
    expect(error).toHaveBeenCalled()
    error.mockRestore()
  })

  it('keeps a toast shown again under its id while the dismissed one plays out', async () => {
    const onClose = vi.fn()
    const first = deferred<void>()
    renderWithSatin(<Toaster />)
    act(() => {
      void toast.promise(first.promise, { loading: 'Uploading…', success: 'Uploaded', error: 'Failed' }, { id: 'upload' })
    })
    act(() => toast.dismiss('upload'))
    tick(100)
    const second = deferred<void>()
    act(() => {
      void toast.promise(second.promise, { loading: 'Uploading again…', success: 'Uploaded', error: 'Failed' }, { id: 'upload', onClose })
    })
    tick(600)
    expect(screen.getByText('Uploading again…', onCard)).toBeTruthy()
    await settle(() => second.resolve())
    expect(screen.getByText('Uploaded', onCard)).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('takes the spinner away once it has faded, even when the work settled at once', async () => {
    renderWithSatin(<Toaster />)
    await act(async () => {
      void toast.promise(Promise.resolve(1), { loading: 'Working…', success: 'Done', error: 'Failed' })
    })
    expect(tile()?.dataset.phase).toBe('success')
    tick(250)
    expect(tile()?.querySelector('[data-slot="spinner"]')).toBeNull()
  })

  it('reads out where it landed, and says Retry in the app’s words', async () => {
    const work = deferred<void>()
    renderWithSatin(<Toaster />, { labels: { retry: 'Ponów' } })
    act(() => {
      void toast.promise(() => work.promise, { loading: 'Wysyłanie…', success: 'Wysłano', error: { title: 'Nie wysłano', description: 'Brak sieci.' } }).catch(() => {})
    })
    await settle(() => work.reject(new Error('offline')))
    tick(16)
    const region = document.querySelector<HTMLElement>('[data-slot="toast-announce"]')
    expect(region?.getAttribute('aria-live')).toBe('assertive')
    expect(region?.textContent).toBe('Nie wysłano Brak sieci.')
    expect(screen.getByRole('button', { name: 'Ponów' })).toBeTruthy()
  })
})

describe('toast.promise, accessibility', () => {
  it.each(['light', 'dark'] as const)('has no axe violations while loading and after an error in %s', async (theme) => {
    renderWithSatin(<Toaster />, { theme })
    let fail!: (e: unknown) => void
    act(() => {
      void toast
        .promise(() => new Promise((_, reject) => (fail = reject)), { loading: 'Uploading…', success: 'Uploaded', error: 'Upload failed' })
        .catch(() => {})
    })
    await expectNoAxeViolations()
    await act(async () => fail(new Error('x')))
    await expectNoAxeViolations()
  })
})
