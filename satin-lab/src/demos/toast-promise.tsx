import * as React from 'react'
import { Button } from '@uisatin/ui'
import { Progress } from '@uisatin/ui/progress'
import { Toaster, toast } from '@uisatin/ui/toast'
import { Showcase, combos, comboId, type ShowcaseControl, type ShowcaseOption } from '../components/Showcase'
import { setup } from './toast'

/* Promise: uploading a report. */

export const controls: ShowcaseControl[] = [
  {
    id: 'outcome',
    label: 'Outcome',
    // The error's first try fails and Retry's goes through.
    items: [
      { value: 'success', label: 'Success' },
      { value: 'error', label: 'Error' },
    ],
  },
  { id: 'progress', label: 'Progress', type: 'switch', default: 'on' },
]

function promiseCode(v: Record<string, string>) {
  const progress = v.progress === 'on'
  const loading = progress
    ? `{ title: 'Uploading report', details: <Progress aria-label="Upload" /> }`
    : `'Uploading report'`
  return `${setup}import { Progress } from '@uisatin/ui/progress'

// A function, not a promise: the error then offers Retry, which calls it again on the same toast.
toast.promise(() => uploadReport(file), {
  loading: ${loading},
  success: (report) => ({
    title: 'Report uploaded',
    description: \`Shared with \${report.team}\`,
    action: { label: 'Open', onClick: () => openReport(report) },
  }),
  error: (error) => ({ title: 'Upload failed', description: error.message }),
}, {
  // Under every state, unless a state says otherwise.
  description: 'q3-pipeline.pdf · 2.4 MB',
})`
}

export const options: ShowcaseOption[] = combos(controls).map((v) => ({
  id: comboId(controls, v),
  label: [v.outcome === 'success' ? 'Success' : 'Error, then Retry', v.progress === 'on' ? 'Progress' : 'No progress'].join(' · '),
  code: promiseCode(v),
}))

const UPLOAD_MS = 2400

/**
 * A pretend upload, 2.4 s. In the error case the first try fails and Retry's try goes through,
 * so the whole way shows: loading, error, Retry, loading, success.
 */
function PromisePreview({ v }: { v: Record<string, string> }) {
  const tries = React.useRef(0)

  const upload = () => {
    tries.current = 0
    toast.promise(
      () =>
        new Promise<{ team: string }>((resolve, reject) => {
          tries.current += 1
          const fail = v.outcome === 'error' && tries.current === 1
          setTimeout(() => (fail ? reject(new Error('The connection dropped. Nothing was saved.')) : resolve({ team: 'Sales' })), UPLOAD_MS)
        }),
      {
        loading: { title: 'Uploading report', details: v.progress === 'on' ? <Progress aria-label="Upload" /> : undefined },
        success: (report) => ({ title: 'Report uploaded', description: `Shared with ${report.team}`, action: { label: 'Open' } }),
        error: (error) => ({ title: 'Upload failed', description: (error as Error).message }),
      },
      { id: 'report-upload', description: 'q3-pipeline.pdf · 2.4 MB' },
    ).catch(() => {})
  }

  React.useEffect(() => () => toast.dismiss(), [])

  return (
    <div className="relative flex h-[260px] w-[397px] max-w-full justify-center">
      <Button variant="secondary" onClick={upload}>
        Upload report
      </Button>
      <Toaster className="absolute right-0 bottom-0 left-0 w-full max-w-full" />
    </div>
  )
}

export default function ToastPromiseDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return (
    <Showcase
      name="Promise"
      options={options}
      codeHtml={codeHtml}
      controls={controls}
      render={(id, v) => <PromisePreview key={id} v={v} />}
    />
  )
}
