import * as React from 'react'
import { ArrowUpRight, Calendar, GraphUp, Mail, SendDiagonal } from 'iconoir-react'
import { ChatWidget, type ChatWidgetMessage, type ChatWidgetStarter } from '@uisatin/pro/chat-widget'
import { AgentSuggestion } from '@uisatin/ui/agent-suggestion'
import { Avatar } from '@uisatin/ui/avatar'
import { Badge, type BadgeTone } from '@uisatin/ui/badge'
import { Button } from '@uisatin/ui/button'
import { Item, List } from '@uisatin/ui/list'
import { Table, type Column, type Row } from '@uisatin/ui/table'
import type { ThinkingStep } from '@uisatin/ui/thinking'
import { Showcase, type ShowcaseOption } from '../components/Showcase'
import { models } from './prompt-bar-data'

/**
 * Chat widget (Satin Pro), open on its starters. `messages` belongs to the app; here a scripted
 * fake agent (`useScriptedChat`) drives it: each starter has a few thinking steps, shown one
 * after another as the AgentLoading label, then a reply that arrives in uneven chunks, then the
 * finished turn with "Thought for Ns". A typed question that matches no starter gets a fallback.
 * Each starter's reply carries an artifact built from Satin parts (a Table, a List, an
 * AgentSuggestion), which shows under the text once it is written; the text only leads into it.
 *
 * The widget sits in its own positioned box (`strategy="absolute"`, 676px, so the stage keeps one
 * height whatever the window shows), in the middle of it (`placement="center"`) and with no
 * launcher (`trigger={false}`). Closed, the box shows one button that opens it again.
 */

/** One reply the fake agent gives: what it "does" while working, what it writes, and what it made. */
/**
 * A step the agent finished. Only tasks: Thinking shows a check for them, while a `text` step is a
 * thought (no icon, set flush with the edge) and a `source` a page with its favicon, so neither
 * reads as a finished step.
 */
export type ChatScriptStep = Extract<ThinkingStep, { type?: 'task' }>

export interface ChatScript {
  steps: ChatScriptStep[]
  reply: string
  artifact?: React.ReactNode
}

/* ---------- artifacts: each fits the 456px turn, and the 640 column in full screen ---------- */

type Deal = Row & { deal: string; type: [string, BadgeTone]; value: string; closes: string }

const deals: Deal[] = [
  { id: 'acme', deal: 'Acme', type: ['New business', 'brand'], value: '$40k', closes: 'Apr 12' },
  { id: 'vertex', deal: 'Vertex', type: ['Renewal', 'green'], value: '$21k', closes: 'Thursday' },
  { id: 'pinecrest', deal: 'Pinecrest', type: ['Renewal', 'green'], value: '$15k', closes: 'Friday' },
]

const dealColumns: Column<Deal>[] = [
  { key: 'deal', header: 'Deal', width: 1.4 },
  {
    key: 'type',
    header: 'Type',
    width: 1.6,
    cell: (row) => (
      <Badge size="sm" tone={row.type[1]}>
        {row.type[0]}
      </Badge>
    ),
  },
  { key: 'value', header: 'Value', width: 1, align: 'right' },
  { key: 'closes', header: 'Closes', width: 1.2 },
]

const pipelineArtifact = <Table label="Deals that moved to Negotiation" columns={dealColumns} rows={deals} />

const followUps: { initials: string; tone: 'sky' | 'amber' | 'plum'; who: string; why: string; when: string; whenTone: BadgeTone }[] = [
  { initials: 'PS', tone: 'sky', who: 'Priya Shah, Lumen Health', why: 'Opened your proposal twice yesterday, no reply', when: 'Today', whenTone: 'red' },
  { initials: 'TB', tone: 'amber', who: 'Tom Becker, Brightway', why: 'Their trial ends on Thursday', when: 'By Thursday', whenTone: 'amber' },
  { initials: 'ML', tone: 'plum', who: 'Mia Lund, Harbor Labs', why: 'Their buyer is out this week', when: 'Monday', whenTone: 'neutral' },
]

const followUpsArtifact = (
  <List variant="card" aria-label="Follow-ups, most urgent first">
    {followUps.map((f) => (
      <Item
        key={f.who}
        media={<Avatar initials={f.initials} tone={f.tone} />}
        title={f.who}
        description={f.why}
        meta={
          <Badge size="sm" tone={f.whenTone}>
            {f.when}
          </Badge>
        }
      />
    ))}
  </List>
)

const meetings = [
  { time: '10:00', title: 'Acme renewal', prep: 'They asked about seat pricing last week' },
  { time: '13:30', title: 'First call with Northwind', prep: 'Their new budget owner; ask what the review changed' },
  { time: '16:00', title: 'Pipeline review', prep: 'A plan for this week’s two renewals' },
]

const meetingsArtifact = (
  <List variant="card" aria-label="Today’s meetings">
    {meetings.map((m) => (
      <Item key={m.time} icon={<Calendar />} title={m.title} description={m.prep} meta={m.time} />
    ))}
  </List>
)

const emailBody = `Hi Dana,

I saw Orbit is hiring three account executives this quarter. Teams at that stage often lose deals between tools; we keep every deal in one place, with follow-ups drafted for them.

Would 20 minutes next Tuesday work?

Best,
Alex`

const outreachArtifact = (
  <AgentSuggestion
    kind="Email suggestion"
    icon={<Mail />}
    meta={<Avatar initials="D" tone="amber" size={20} name="Dana Reyes, Orbit" />}
    title="Keeping Orbit’s deals in one place"
    description={<span className="whitespace-pre-line">{emailBody}</span>}
    // As wide as the turn: the suggestion's own 400px cap is for a card on a page.
    className="max-w-none"
    actions={
      <>
        <Button variant="secondary">Edit</Button>
        <Button>
          <SendDiagonal />
          Send
        </Button>
      </>
    }
  />
)

export const SCRIPTS: Record<string, ChatScript> = {
  pipeline: {
    steps: [
      { label: 'Opened the pipeline board', meta: '42 open deals' },
      { label: 'Read stage changes this week', meta: 'CRM' },
      { label: 'Compared close dates against last week' },
      { label: 'Checked deal sizes', meta: '6 deals' },
    ],
    reply:
      'Three deals moved to Negotiation this week, $76k between them. Acme is the largest, and both renewals close by Friday. Northwind slipped to next month after their budget review.',
    artifact: pipelineArtifact,
  },
  followUps: {
    steps: [
      { label: 'Read open threads', meta: '18 contacts' },
      { label: 'Checked email opens and replies', meta: 'Inbox' },
      { label: 'Ranked by deal size and time since last touch' },
    ],
    reply: 'Three follow-ups, ranked by deal size and time since you last spoke. Start at the top while Lumen Health is still warm.',
    artifact: followUpsArtifact,
  },
  meetings: {
    steps: [
      { label: 'Read today’s calendar', meta: '3 meetings' },
      { label: 'Read notes from past calls', meta: 'CRM' },
      { label: 'Pulled open questions for each account' },
      { label: 'Checked attendees', meta: '7 people' },
    ],
    reply: 'You have three meetings today. Acme’s renewal comes first and needs the most prep.',
    artifact: meetingsArtifact,
  },
  outreach: {
    steps: [
      { label: 'Opened Orbit’s company profile', meta: 'CRM' },
      { label: 'Read past emails to Orbit', meta: '4 threads' },
      { label: 'Kept it short, with one clear ask' },
    ],
    reply: 'Here’s a short draft to Dana at Orbit, with one clear ask.',
    artifact: outreachArtifact,
  },
  fallback: {
    steps: [
      { label: 'Searched deals and contacts', meta: 'No match' },
      { label: 'Looked for the closest thing I can help with' },
      { label: 'Checked recent activity', meta: 'CRM' },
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

const labelOf = (step: ChatScriptStep): React.ReactNode => step.label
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
      // The artifact comes with the finished answer; the widget shows it once the text is written.
      patch(id, { status: 'done', thinkingLabel: thoughtFor(startedAt), timestamp: 'Just now', artifact: script.artifact })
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
  // A reply's artifact (a Table, an AgentSuggestion) shows under its text once the text is written.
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
  const [open, setOpen] = React.useState(true)
  return (
    <div className="relative flex h-[676px] w-[640px] max-w-full items-center justify-center">
      {!open && (
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Open the chat
        </Button>
      )}
      <ChatWidget
        strategy="absolute"
        placement="center"
        trigger={false}
        open={open}
        onOpenChange={setOpen}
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
