/* Type test, never run: File preview's props, controlled and uncontrolled, the file shape, its labels and its ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import { FilePreview, filePreviewLabels, type FilePreviewFile, type FilePreviewKind, type FilePreviewProps } from '../components/file-preview'

const files: FilePreviewFile[] = [
  { id: 'a', name: 'Checkout.png', kind: 'image', mimeType: 'image/png', size: 1_200_000, src: '/a.png', thumbnail: '/a-small.png', alt: 'The checkout page' },
  { id: 'b', name: 'Brief.pdf', kind: 'document', pages: ['/b1.png', '/b2.png'], url: '/b.pdf' },
  { id: 'c', name: 'export', extension: 'csv', kind: 'other', icon: <span />, url: '/c.csv' },
]
const kind: FilePreviewKind = 'other'
const ref = React.createRef<HTMLDivElement>()

export function Uncontrolled() {
  return <FilePreview ref={ref} files={files} defaultOpen defaultIndex={1} className="z-60" />
}

export function Controlled() {
  const [open, setOpen] = React.useState(false)
  const [index, setIndex] = React.useState(0)
  const [stage, setStage] = React.useState<HTMLDivElement | null>(null)
  return (
    <div ref={setStage}>
      <FilePreview
        files={files}
        open={open}
        onOpenChange={(next: boolean) => setOpen(next)}
        index={index}
        onIndexChange={(i: number) => setIndex(i)}
        onDownload={(file: FilePreviewFile) => file.url}
        container={stage}
        onKeyDown={(e: React.KeyboardEvent<HTMLDivElement>) => e.key}
        aria-label="Attachments"
      />
    </div>
  )
}

export function Labels() {
  return (
    <SatinLabels
      labels={{
        filePreviewCount: (i: number, n: number) => `${i} z ${n}`,
        filePreviewStatus: (i: number, n: number, name: string) => `${i} z ${n}, ${name}`,
        filePreviewUnavailable: (type: string) => `Brak podglądu plików ${type}`,
        filePreviewZoomIn: 'Powiększ',
      }}
    >
      <FilePreview files={files} />
    </SatinLabels>
  )
}

// @ts-expect-error kind is one of three
export const badKind: FilePreviewFile = { id: 'x', name: 'x', kind: 'video' }
// @ts-expect-error files is required
export const noFiles = <FilePreview />
export const labelKeys: (keyof typeof filePreviewLabels)[] = ['filePreviewFit', 'filePreviewDownload']
export const props: Partial<FilePreviewProps> = { defaultOpen: true }
void kind
