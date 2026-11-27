import * as React from 'react'
import { ArrowUpRight, Calendar, GraphUp, Mail } from 'iconoir-react'
import { ChatWidget, type ChatWidgetMessage, type ChatWidgetStarter } from '@uisatin/pro/chat-widget'
import type { ThinkingStep } from '@uisatin/ui/thinking'
import { Showcase, type ShowcaseOption } from '../components/Showcase'
import { models } from './prompt-bar-data'

/**
 * Chat widget (Satin Pro), open on its starters. `messages` belongs to the app; here a scripted
 * fake agent (`useScriptedChat`) drives it: each starter has a few thinking steps, shown one
 * after another as the AgentLoading label, then a reply that arrives in uneven chunks, then the
 * finished turn with "Thought for Ns". A typed question that matches no starter gets a fallback.
 *
 * The widget sits in its own positioned box (`strategy="absolute"`), tall enough for the
 * 600px window, the 16px gap, the 28px launcher, the 24px offset below and the 8px margin above
 * (676px), so the stage keeps one height whatever the window shows.
 */

/** One reply the fake agent gives: what it "does" while working, then what it writes. */
export interface ChatScript {
  steps: ThinkingStep[]
  reply: string
}

export const SCRIPTS: Record<string, ChatScript> = {
  pipeline: {
    steps: [
      { label: 'Opened the pipeline board', meta: '42 open deals' },
      { type: 'source', label: 'Stage changes this week', meta: 'CRM' },
      { type: 'text', text: 'Comparing close dates against last week' },
      { label: 'Checked deal sizes', meta: '6 deals' },
    ],
    reply:
      'Three deals moved to Negotiation this week. Acme is the largest at $40k, and two renewals close before Friday. Northwind slipped to next month after their budget review.',
  },
  followUps: {
    steps: [
      { label: 'Read open threads', meta: '18 contacts' },
      { type: 'source', label: 'Email opens and replies', meta: 'Inbox' },
      { type: 'text', text: 'Ranking by deal size and time since last touch' },
    ],
    reply:
      'Start with Lumen Health: they opened your proposal twice yesterday and haven’t replied. Then Brightway, whose trial ends on Thursday. Harbor Labs can wait until Monday, their buyer is out this week.',
  },
  meetings: {
    steps: [
      { label: 'Read today’s calendar', meta: '3 meetings' },
      { type: 'source', label: 'Notes from past calls', meta: 'CRM' },
      { type: 'text', text: 'Pulling open questions for each account' },
      { label: 'Checked attendees', meta: '7 people' },
    ],
    reply:
      'You have three meetings today. At 10:00, Acme’s renewal: they asked about seat pricing last week. At 13:30, a first call with Northwind’s new budget owner. At 16:00, the pipeline review, where the two Friday renewals need a plan.',
  },
  outreach: {
    steps: [
      { type: 'source', label: 'Orbit’s company profile', meta: 'CRM' },
      { label: 'Read past emails to Orbit', meta: '4 threads' },
      { type: 'text', text: 'Keeping it short, with one clear ask' },
    ],
    reply:
      'Here’s a short draft:\n\nHi Dana,\n\nI saw Orbit is hiring three account executives this quarter. Teams at that stage often lose deals between tools; we keep every deal in one place, with follow-ups drafted for them.\n\nWould 20 minutes next Tuesday work?\n\nBest,\nAlex',
  },
  fallback: {
    steps: [
      { label: 'Searched deals and contacts', meta: 'No match' },
      { type: 'text', text: 'Looking for the closest thing I can help with' },
      { type: 'source', label: 'Recent activity', meta: 'CRM' },
    ],
    reply:
      'I couldn’t find anything on that in your pipeline, calendar or inbox. Try asking about a deal, a contact or a meeting, and I’ll pull up what I have.',
  },
}

export const starters: ChatWidgetStarter[] = [
  { id: 'pipeline', label: 'Review my pipeline', icon: <GraphUp /> },
  { id: 'followUps', label: 'Prioritize follow-ups', icon: <ArrowUpRight /> },
  { id: 'meetings', label: 'Prepare for meetings', icon: <Calendar /> },
  { id: 'outreach', label: 'Draft an outreach email', icon: <Mail /> },
]

/** How long each thinking step shows as the working label, ms. */
const STEP_MS = 1400

const labelOf = (step: ThinkingStep): React.ReactNode => ('text' in step ? step.text : step.label)
const thoughtFor = (startedAt: number) => `Thought for ${Math.max(1, Math.round((Date.now() - startedAt) / 1000))}s`

/** The reply cut into uneven chunks of one to four words, the same cut every time. */
function chunksOf(reply: string) {
  const words = reply.split(/(?<=\s)/)
  const out: { text: string; delay: number }[] = []
  let seed = reply.length
  const next = () => (seed = (seed * 9301 + 49297) % 233280) / 233280
  for (let i = 0; i < words.length; ) {
    const n = 1 + Math.floor(next() * 4)
    out.push({ text: words.slice(i, i + n).join(''), delay: 40 + Math.floor(next() * 140) })
    i += n
  }
  return out
}

/**
 * A fake agent for the demo: `send` adds the question and a reply that works through its
 * script's steps, streams, then finishes. `stop` halts it and keeps what was written; `reset`
 * clears the conversation. Plain timers, so reduced motion changes nothing here; the widget
 * itself drops its motion.
 */
export function useScriptedChat(scripts: Record<string, ChatScript> = SCRIPTS) {
  const [messages, setMessages] = React.useState<ChatWidgetMessage[]>([])
  const timers = React.useRef<number[]>([])
  const running = React.useRef<{ id: string; startedAt: number; shown: number } | null>(null)

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }
  React.useEffect(() => clear, [])

  const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms))
  const patch = (id: string, change: Partial<ChatWidgetMessage> | ((m: ChatWidgetMessage) => Partial<ChatWidgetMessage>)) =>
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...(typeof change === 'function' ? change(m) : change) } : m)))

  const send = (text: string, starterId?: string) => {
    // A reply still running ends first, as Stop would end it.
    stop()
    // A typed question that is a starter's label gets that starter's script.
    const typed = starters.find((s) => s.label.toLowerCase() === text.trim().toLowerCase())?.id
    const script = scripts[starterId ?? typed ?? ''] ?? scripts.fallback
    const stamp = Date.now()
    const id = `a${stamp}`
    const startedAt = stamp
    running.current = { id, startedAt, shown: 1 }
    setMessages((list) => [
      ...list,
      { id: `u${stamp}`, role: 'user', text },
      { id, role: 'assistant', text: '', status: 'working', startedAt, workingLabel: labelOf(script.steps[0]), steps: script.steps.slice(0, 1) },
    ])
    script.steps.forEach((step, i) => {
      if (i === 0) return
      at(i * STEP_MS, () => {
        if (running.current) running.current.shown = i + 1
        patch(id, { workingLabel: labelOf(step), steps: script.steps.slice(0, i + 1) })
      })
    })
    let t = script.steps.length * STEP_MS
    at(t, () => patch(id, { status: 'streaming' }))
    for (const chunk of chunksOf(script.reply)) {
      t += chunk.delay
      at(t, () => patch(id, (m) => ({ text: m.text + chunk.text })))
    }
    at(t + 60, () => {
      running.current = null
      patch(id, { status: 'done', thinkingLabel: thoughtFor(startedAt), timestamp: 'Just now' })
    })
  }

  function stop() {
    clear()
    const run = running.current
    running.current = null
    if (run) patch(run.id, { status: 'done', thinkingLabel: thoughtFor(run.startedAt), timestamp: 'Just now' })
  }

  const reset = () => {
    clear()
    running.current = null
    setMessages([])
  }

  return { messages, send, stop, reset }
}

const code = `import { useState } from 'react'
import { ArrowUpRight, Calendar, GraphUp, Mail } from 'iconoir-react'
import { ChatWidget, type ChatWidgetMessage } from '@uisatin/pro/chat-widget'

const starters = [
  { id: 'pipeline', label: 'Review my pipeline', icon: <GraphUp /> },
  { id: 'followUps', label: 'Prioritize follow-ups', icon: <ArrowUpRight /> },
  { id: 'meetings', label: 'Prepare for meetings', icon: <Calendar /> },
  { id: 'outreach', label: 'Draft an outreach email', icon: <Mail /> },
]

export function Assistant() {
  // The conversation is yours: add the question, then update the reply as your agent answers.
  // status: 'working' (with workingLabel and startedAt), then 'streaming' (text grows), then 'done'.
  const [messages, setMessages] = useState<ChatWidgetMessage[]>([])

  return (
    <ChatWidget
      starters={starters}
      messages={messages}
      // askAgent and stopAgent are your agent's calls; they update messages as it answers.
      onSend={(text, { starterId }) => askAgent(text, starterId, setMessages)}
      onStop={() => stopAgent(setMessages)}
      onNewChat={() => setMessages([])}
      promptBarProps={{
        models: [{ value: 'opus-5.5', label: 'Opus 5.5', icon: <ModelMark /> }],
      }}
    />
  )
}`

export const options: ShowcaseOption[] = [{ id: 'default', label: 'Chat widget', code }]

function Preview() {
  const chat = useScriptedChat()
  return (
    <div className="relative h-[676px] w-[640px] max-w-full">
      <ChatWidget
        strategy="absolute"
        defaultOpen
        starters={starters}
        messages={chat.messages}
        onSend={(text, { starterId }) => chat.send(text, starterId)}
        onStop={chat.stop}
        onNewChat={chat.reset}
        promptBarProps={{ models }}
      />
    </div>
  )
}

export default function ChatWidgetDemo({ codeHtml }: { codeHtml: Record<string, string> }) {
  return <Showcase name="Chat widget" options={options} codeHtml={codeHtml} align="top" render={() => <Preview />} />
}
