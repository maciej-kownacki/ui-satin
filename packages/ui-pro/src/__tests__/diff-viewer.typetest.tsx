/* Type test, never run: Diff viewer's props, values or hunks, controlled and uncontrolled view, the diff utils, its labels and its ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  DiffViewer,
  diffLines,
  diffViewerLabels,
  diffWords,
  type DiffHunk,
  type DiffLine,
  type DiffSegment,
  type DiffView,
  type DiffViewerProps,
} from '../components/diff-viewer'

const ref = React.createRef<HTMLDivElement>()
const hunks: DiffHunk[] = [{ oldStart: 3, newStart: 3, lines: [' a', '-b', '+B'] }]

export function Values() {
  return (
    <DiffViewer
      ref={ref}
      filename="satin.config.ts"
      oldValue="a"
      newValue="b"
      meta={<span>Edited by Assistant</span>}
      defaultView="split"
      context={5}
      wordDiff={false}
      wrap
      showActions={false}
      className="max-w-3xl"
      id="diff"
      data-testid="diff"
    />
  )
}

export function Controlled() {
  const [view, setView] = React.useState<DiffView>('unified')
  return <DiffViewer hunks={hunks} view={view} onViewChange={setView} />
}

export function Labelled() {
  return (
    <SatinLabels labels={{ diffViewerSplit: 'Obok siebie', diffViewerShowUnchanged: (n: number) => `Pokaż ${n} linii`, copy: 'Kopiuj' }}>
      <DiffViewer oldValue="" newValue="" />
    </SatinLabels>
  )
}

const lines: DiffLine[] = diffLines('a', 'b')
const kind: 'context' | 'added' | 'removed' = lines[0].kind
const words: [DiffSegment[], DiffSegment[]] | null = diffWords('a b', 'a c')
const summary: string = diffViewerLabels.diffViewerSummary(1, 2)
const props: DiffViewerProps = { oldValue: 'a', newValue: 'b' }
void kind
void words
void summary
void props

// @ts-expect-error view is 'unified' or 'split'
;<DiffViewer oldValue="a" newValue="b" view="inline" />
// @ts-expect-error a hunk's lines are strings
;<DiffViewer hunks={[{ oldStart: 1, newStart: 1, lines: [1] }]} />
