/* Type test, never run: ChatWidget's props, the message and starter shapes, refs and its words in SatinLabels. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import { Button } from '@uisatin/ui/button'
import {
  ChatWidget,
  chatWidgetLabels,
  type ChatWidgetMessage,
  type ChatWidgetProps,
  type ChatWidgetStarter,
  type ChatWidgetView,
} from '../components/chat-widget'

const starters: ChatWidgetStarter[] = [{ id: 'pipeline', label: 'Review my pipeline', prompt: 'Review my pipeline for this week' }]
const messages: ChatWidgetMessage[] = [
  { id: 'u1', role: 'user', text: 'Hi' },
  { id: 'a1', role: 'assistant', text: '', status: 'working', workingLabel: 'Reading…', startedAt: Date.now() },
  { id: 'a2', role: 'assistant', text: 'Done', content: <strong>Done</strong>, steps: [{ label: 'Read 12 deals' }], thinkingLabel: 'Thought for 4s', timestamp: 'Just now' },
  { id: 'a3', role: 'assistant', text: 'Here’s the draft.', artifact: <section aria-label="Draft">Hi Dana</section> },
  { id: 'a4', role: 'assistant', text: 'Nothing to show.', artifact: null },
]
// @ts-expect-error: an artifact is a React node, not a component
const component: ChatWidgetMessage = { id: 'c', role: 'assistant', text: 'x', artifact: () => null }
// @ts-expect-error: no such role
const system: ChatWidgetMessage = { id: 's', role: 'system', text: 'x' }
// @ts-expect-error: no such status
const failed: ChatWidgetMessage = { id: 'f', role: 'assistant', text: 'x', status: 'failed' }
// @ts-expect-error: a starter needs a label
const bare: ChatWidgetStarter = { id: 'x' }

const view: ChatWidgetView = 'fullscreen'
const ref = React.createRef<HTMLDivElement>()

export const props: ChatWidgetProps = {
  open: true,
  onOpenChange: (open: boolean) => void open,
  view,
  onViewChange: (v: ChatWidgetView) => void v,
  title: 'Assistant',
  starters,
  messages,
  onSend: (text: string, detail: { starterId?: string }) => void [text, detail.starterId],
  onStop: () => {},
  onNewChat: () => {},
  width: 520,
  onWidthChange: (w: number) => void w,
  minWidth: 320,
  maxWidth: 800,
  strategy: 'absolute',
  promptBarProps: { model: 'opus', models: [{ value: 'opus', label: 'Opus 5.5' }], onModelChange: (m: string) => void m },
  messageActionsProps: (m: ChatWidgetMessage) => ({ onCopy: () => void m.text }),
}

export const widgets = (
  <>
    <ChatWidget ref={ref} defaultOpen defaultView="minimized" defaultWidth={400} messages={messages} />
    <ChatWidget trigger={<Button variant="secondary">Ask</Button>} className="bottom-4" />
    {/* @ts-expect-error: no such view */}
    <ChatWidget view="docked" />
    {/* @ts-expect-error: no such strategy */}
    <ChatWidget strategy="sticky" />
    {/* @ts-expect-error: PromptBar's submit is the widget's */}
    <ChatWidget promptBarProps={{ onSubmit: () => {} }} />
    <SatinLabels labels={{ chatLauncher: 'Nowy czat', chatWidth: (px) => `${px} px`, chatElapsed: (s) => `${s} s` }}>
      <ChatWidget />
    </SatinLabels>
  </>
)

export const words: string = chatWidgetLabels.chatWidth(480) + chatWidgetLabels.chatElapsed(65)
