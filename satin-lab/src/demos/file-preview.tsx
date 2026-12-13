import * as React from 'react'
import { MediaImage } from 'iconoir-react'
import { FilePreview, type FilePreviewFile } from '@uisatin/pro/file-preview'
import { Attachment, AttachmentGroup } from '@uisatin/ui/attachment'
import { Avatar } from '@uisatin/ui/avatar'
import { Badge } from '@uisatin/ui/badge'
import { fileIconFor, formatBytes } from '@uisatin/ui/file-upload'
import { Toaster, toast } from '@uisatin/ui/toast'
import { Showcase, type ShowcaseOption } from '../components/Showcase'

/**
 * File preview (Satin Pro): a QA ticket with four attachments. Clicking one opens the preview
 * at that file, inside the demo's own box (`container`), so it stays on the stage: a screenshot
 * (an image), the launch brief (a document of three pages), a slide (an image) and a CSV export,
 * which has no preview and gets the fallback card. The pictures are small SVGs in
 * /public/files; the names and sizes are what the real files would say. Download shows a toast
 * here instead of saving anything.
 */

const FILES: FilePreviewFile[] = [
  {
    id: 'screenshot',
    name: 'Checkout — payment step.png',
    kind: 'image',
    mimeType: 'image/png',
    size: 1_258_291,
    src: '/files/checkout-desktop.svg',
    alt: 'The payment step at 1440px, with the security code field circled and a note: CVC field has no visible label.',
  },
  {
    id: 'brief',
    name: 'Brief — Q1 launch.pdf',
    kind: 'document',
    mimeType: 'application/pdf',
    size: 2_516_582,
    pages: ['/files/brief-q1-launch-1.svg', '/files/brief-q1-launch-2.svg', '/files/brief-q1-launch-3.svg'],
  },
  {
    id: 'slide',
    name: 'Launch review — slide 7.jpg',
    kind: 'image',
    mimeType: 'image/jpeg',
    size: 845_312,
    src: '/files/launch-slide.svg',
    alt: 'Slide: Two steps to paid. Targets of 3.4% paid conversion, 16 points less drop-off, two steps down from four.',
  },
  { id: 'export', name: 'export-2026-11.csv', kind: 'other', mimeType: 'text/csv', size: 48_230 },
]

const iconFor = (file: FilePreviewFile) =>
  file.kind === 'image' ? <MediaImage aria-hidden className="size-icon-size text-text-muted [stroke-width:1.875]" /> : fileIconFor(file.name)
const metaFor = (file: FilePreviewFile) => `${file.name.split('.').pop()!.toUpperCase()} · ${formatBytes(file.size ?? 0)}`

const code = `import { FilePreview, type FilePreviewFile } from '@uisatin/pro/file-preview'
import { Attachment, AttachmentGroup } from '@uisatin/ui/attachment'

export function TicketAttachments({ files }: { files: FilePreviewFile[] }) {
  const [open, setOpen] = React.useState(false)
  const [index, setIndex] = React.useState(0)

  return (
    <>
      <AttachmentGroup>
        {files.map((file, i) => (
          <Attachment
            key={file.id}
            name={file.name}
            meta="PNG · 1.2 MB"
            // Focus goes back to this attachment when the preview closes.
            onOpen={() => {
              setIndex(i)
              setOpen(true)
            }}
          />
        ))}
      </AttachmentGroup>
      <FilePreview
        files={files}
        open={open}
        onOpenChange={setOpen}
        index={index}
        onIndexChange={setIndex}
        onDownload={(file) => api.download(file.id)}
      />
    </>
  )
}

// One entry per attachment. Documents pass their pages as images (rendered by your server).
const files: FilePreviewFile[] = [
  { id: 'shot', name: 'Checkout — payment step.png', kind: 'image', size: 1258291, src: '/f/shot.png', alt: 'The payment step…' },
  { id: 'brief', name: 'Brief — Q1 launch.pdf', kind: 'document', size: 2516582, pages: ['/f/brief/1.png', '/f/brief/2.png', '/f/brief/3.png'] },
  { id: 'export', name: 'export-2026-11.csv', kind: 'other', size: 48230 },
]`

export const options: ShowcaseOption[] = [{ id: 'default', label: 'File preview', code }]

function Preview() {
  const [box, setBox] = React.useState<HTMLDivElement | null>(null)
  const [open, setOpen] = React.useState(false)
  const [index, setIndex] = React.useState(0)

  return (
    // Clipped, never scrollable: focus inside can't scroll the box (and the preview with it). It
    // grows with the ticket on a phone; the preview fills whatever height it has.
    <div ref={setBox} className="relative min-h-[560px] w-full overflow-clip rounded-xl border border-border-subtle bg-bg-canvas">
      <div className="flex h-12 items-center gap-1.5 border-b border-border-subtle px-5 text-sm">
        <span className="text-text-muted">Northwind</span>
        <span aria-hidden className="text-text-subtle">
          /
        </span>
        <span className="text-text-muted">QA</span>
        <span aria-hidden className="text-text-subtle">
          /
        </span>
        <span className="font-medium text-text-default">NW-418</span>
      </div>
      <article className="flex max-w-[640px] flex-col gap-4 px-5 pt-6 pb-6">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-sm text-text-muted">
            <Badge tone="amber" size="sm">
              In QA
            </Badge>
            NW-418 · Opened by Theo Park · 2h ago
          </div>
          <h2 className="m-0 text-xl font-semibold text-text-default">Checkout redesign — QA</h2>
          <p className="text-body text-text-muted">
            The security code field loses its label on focus at 1440px, so people can’t tell what it asks for. The screenshot shows
            where; the brief and the launch slide are for context, and the November export has the failed payments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Avatar size={20} initials="TP" />
          <span className="text-sm text-text-muted">
            <span className="font-medium text-text-default">Theo Park</span> attached 4 files
          </span>
        </div>
        {/* Two cards a row across the ticket, each half of it; one a row under 352px, where a half would cut the names short. */}
        <div className="@container">
          <AttachmentGroup className="grid max-w-none grid-cols-1 gap-2 @min-[22rem]:grid-cols-2">
          {FILES.map((file, i) => (
            <Attachment
              key={file.id}
              className="w-full"
              name={file.name}
              meta={metaFor(file)}
              icon={iconFor(file)}
              onOpen={() => {
                setIndex(i)
                setOpen(true)
              }}
            />
          ))}
          </AttachmentGroup>
        </div>
      </article>
      <FilePreview
        files={FILES}
        open={open}
        onOpenChange={setOpen}
        index={index}
        onIndexChange={setIndex}
        onDownload={(file) => toast(`Downloading ${file.name}`, { description: formatBytes(file.size ?? 0) })}
        container={box}
      />
      <Toaster className="absolute inset-x-0 bottom-4 mx-auto w-[397px] max-w-full" />
    </div>
  )
}

export default function FilePreviewDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="File preview" options={options} codeHtml={codeHtml} align="top" render={() => <Preview />} />
}
