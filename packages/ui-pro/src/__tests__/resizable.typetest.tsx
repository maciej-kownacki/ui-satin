/* Type test, never run: Resizable panels' parts, sizes in % or px, controlled and uncontrolled, refs and words. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  resizableLabels,
  type ResizableDirection,
  type ResizableSize,
  type ResizableSizes,
  useResizablePanel,
} from '../components/resizable'

const share: ResizableSize = 30
const fixed: ResizableSize = '240px'
// @ts-expect-error: a size is a number (%) or px
const rem: ResizableSize = '12rem'
// @ts-expect-error: no such direction
const diagonal: ResizableDirection = 'diagonal'

const groupRef = React.createRef<HTMLDivElement>()
const panelRef = React.createRef<HTMLDivElement>()
const handleRef = React.createRef<HTMLDivElement>()

export function Uncontrolled() {
  return (
    <ResizablePanelGroup ref={groupRef} defaultSizes={{ nav: '240px' }} onSizesChange={(sizes: ResizableSizes) => sizes.nav}>
      <ResizablePanel
        ref={panelRef}
        id="nav"
        label="Navigation"
        defaultSize={fixed}
        minSize="200px"
        maxSize={40}
        collapsible
        collapsedSize="48px"
        onCollapsedChange={(collapsed: boolean) => collapsed}
      />
      <ResizableHandle ref={handleRef} label="Resize the navigation" className="x" />
      <ResizablePanel id="main" defaultSize={share}>
        <ResizablePanelGroup direction="vertical">
          <ResizablePanel id="query" defaultSize={40} />
          <ResizableHandle />
          <ResizablePanel id="results" defaultSize={60} />
        </ResizablePanelGroup>
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}

export function Controlled() {
  const [sizes, setSizes] = React.useState<ResizableSizes>({ nav: 25, main: 75 })
  return (
    <ResizablePanelGroup sizes={sizes} onSizesChange={setSizes} direction="horizontal">
      <ResizablePanel id="nav" defaultSize={25} />
      <ResizableHandle />
      <ResizablePanel id="main" defaultSize={75} />
    </ResizablePanelGroup>
  )
}

export function Words() {
  const word: string = resizableLabels.resizePanel('Navigation')
  return <SatinLabels labels={{ resizePanel: (panel) => `Zmień rozmiar: ${panel}` }}>{word}</SatinLabels>
}

// @ts-expect-error: a panel needs an id
export const noId = <ResizablePanel defaultSize={50} />
// @ts-expect-error: and a default size
export const noSize = <ResizablePanel id="x" />
// @ts-expect-error: a handle has no children
export const withChildren = <ResizableHandle>grip</ResizableHandle>

void rem
void diagonal

export function Rail() {
  const { collapsed }: { collapsed: boolean } = useResizablePanel()
  return collapsed ? 'rail' : 'full'
}
