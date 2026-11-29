/**
 * Type-checked only, never run: toast()'s options (the countdown among them), the Toaster, and
 * a controlled and an uncontrolled `<Toast>` with a `ref` on its `<li>`.
 */
import * as React from 'react'
import { Toast, Toaster, toast, type ToastCloseReason, type ToastOptions } from '../components/toast'

const undo: ToastOptions = {
  description: 'Maya Chen · Product designer',
  action: { label: 'Undo', altText: (labels) => `${labels.close}: Ctrl+Z`, onClick: () => {} },
  duration: 5000,
  countdown: true,
}
export const id: string = toast('Candidate rejected', undo)
toast.success('Saved', { countdown: false, duration: Infinity })
toast('Saved', { id, duration: Infinity })

toast('Comment deleted', { countdown: true, onClose: (reason: ToastCloseReason) => void (reason === 'action' || reason === 'expire') })
// @ts-expect-error the reasons are action, close and expire
toast('Comment deleted', { onClose: (reason) => reason === 'timeout' })

// @ts-expect-error countdown is on or off
toast('Saved', { countdown: 'on' })
// @ts-expect-error the shortcuts set the intent themselves
toast.error('Failed', { intent: 'error' })

export function ToastTypes() {
  const [open, setOpen] = React.useState(true)
  return (
    <Toaster limit={3} className="absolute">
      <Toast title="Controlled" open={open} onOpenChange={setOpen} ref={React.createRef<HTMLLIElement>()} />
      <Toast title="Uncontrolled" defaultOpen duration={8000} intent="warning" action={{ label: 'Retry' }} data-testid="x" />
    </Toaster>
  )
}

// toast.promise: a promise or a function, titles or whole states, the value typed through.
declare function upload(): Promise<{ name: string; size: number }>
export const uploaded: Promise<{ name: string }> = toast.promise(upload, {
  loading: 'Uploading…',
  success: (file) => `${file.name} uploaded`,
  error: (reason) => ({ title: 'Upload failed', description: String(reason), duration: 8000 }),
})
toast.promise(upload(), {
  loading: { title: 'Uploading…', details: <span /> },
  success: { title: 'Uploaded', action: { label: 'Open' }, countdown: true },
  error: <b>Failed</b>,
}, { id: 'upload', closeButton: false, onClose: (reason: ToastCloseReason) => void reason })
// @ts-expect-error the value is a file, which has no `count`
toast.promise(upload, { loading: 'Uploading…', success: (file) => `${file.count}`, error: 'Failed' })
// @ts-expect-error a state has no id of its own; it goes in the shared options
toast.promise(upload, { loading: { title: 'Uploading…', id: 'x' }, success: 'Done', error: 'Failed' })
// @ts-expect-error loading has no value to work from
toast.promise(upload, { loading: () => 'Uploading…', success: 'Done', error: 'Failed' })
