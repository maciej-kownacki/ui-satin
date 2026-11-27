import { ChatWidget, type ChatWidgetMessage, type ChatWidgetProps } from '@uisatin/pro/chat-widget'
import { cn } from '@uisatin/ui/lib/utils'
import { SCRIPTS, starters } from '../demos/chat-widget'
import { models } from '../demos/prompt-bar-data'

/**
 * Every state of Satin Pro's ChatWidget, each in its own positioned box (`strategy="absolute"`)
 * on the page's bg/card: the starters, a reply working, streaming and answered (with its artifact), the minimised
 * pill and full screen. The default-view boxes are 676px high (the 600px window, 16px gap, 28px
 * launcher, 24px offset and 8px margin), so the windows line up across the row.
 */

const question: ChatWidgetMessage = { id: 'q', role: 'user', text: 'Review my pipeline' }
const { steps, reply, artifact } = SCRIPTS.pipeline
const now = Date.now()

const working: ChatWidgetMessage[] = [
  question,
  { id: 'a', role: 'assistant', text: '', status: 'working', startedAt: now - 12_000, workingLabel: 'Comparing close dates against last week', steps: steps.slice(0, 3) },
]
const streaming: ChatWidgetMessage[] = [
  question,
  { id: 'a', role: 'assistant', text: reply.slice(0, 92), status: 'streaming', startedAt: now - 20_000, steps },
]
const answered: ChatWidgetMessage[] = [
  question,
  { id: 'a', role: 'assistant', text: reply, status: 'done', steps, thinkingLabel: 'Thought for 2m 45s', timestamp: 'Just now', artifact },
]

type State = { name: string; box: string; props: Partial<ChatWidgetProps> }

const states: State[] = [
  { name: 'starters', box: 'h-[676px] w-[520px]', props: {} },
  { name: 'working (AgentLoading)', box: 'h-[676px] w-[520px]', props: { messages: working } },
  { name: 'streaming', box: 'h-[676px] w-[520px]', props: { messages: streaming } },
  { name: 'answered', box: 'h-[676px] w-[520px]', props: { messages: answered } },
  { name: 'defaultView="minimized"', box: 'h-[140px] w-[520px]', props: { messages: answered, defaultView: 'minimized' } },
  { name: 'minimized, working', box: 'h-[140px] w-[520px]', props: { messages: working, defaultView: 'minimized' } },
  { name: 'defaultView="fullscreen"', box: 'h-[640px] w-[880px]', props: { messages: answered, defaultView: 'fullscreen' } },
]

export function ChatWidgetGrid() {
  return (
    <div className="flex flex-wrap items-start gap-x-3 gap-y-10 p-8 text-xs text-text-muted">
      {states.map((state) => (
        <div key={state.name} className="flex flex-col gap-3">
          <span>{state.name}</span>
          <div className={cn('relative rounded-xl border border-dashed border-border-subtle', state.box)}>
            <ChatWidget strategy="absolute" defaultOpen starters={starters} promptBarProps={{ models }} {...state.props} />
          </div>
        </div>
      ))}
    </div>
  )
}
