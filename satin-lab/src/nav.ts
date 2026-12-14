/**
 * The sidebar, group by group. Every item is its own page; `id` names it in the sidebar
 * (the current item), `href` is its URL, `description` sits under its title.
 */
export type NavItem = {
  id: string
  title: string
  href: string
  description: string
  /** A parent row in the sidebar (Chart) that folds open onto these pages; it has no page itself. */
  children?: NavItem[]
  /**
   * `'pro'` for a page whose component is in Satin Pro (packages/ui-pro): the page, the sidebar row,
   * its card, llms.txt and its markdown twin say so. Free pages leave it out. check-docs keeps it
   * in step with where the file lives.
   */
  edition?: 'pro'
}
export type NavGroup = { id: string; title: string; items: NavItem[] }

/** Every page, finished or not: the dev server and preview builds show all of it. */
export const allNav: NavGroup[] = [
  {
    id: 'docs',
    title: 'Docs',
    items: [
      { id: 'introduction', title: 'Introduction', href: '/introduction', description: 'A design system for calm product interfaces, with patterns for AI agents.' },
      { id: 'installation', title: 'Installation', href: '/installation', description: 'Install Satin from npm in three lines, have your agent do it, or copy the source with the shadcn CLI.' },
      { id: 'theming', title: 'Theming', href: '/theming', description: 'One small config sets the brand and the corners for every component.' },
      { id: 'accessibility', title: 'Accessibility', href: '/accessibility', description: 'What Satin supports for WCAG 2.2 AA, what your app has to do, and what doesn’t work yet.' },
      {
        id: 'guides',
        title: 'Guides',
        href: '/guides/nextjs',
        description: 'Satin in your framework, and dark mode.',
        children: [
          { id: 'nextjs', title: 'Next.js', href: '/guides/nextjs', description: 'Satin in the App Router: styles and theme in the root layout, dark mode set on the server.' },
          { id: 'vite', title: 'Vite', href: '/guides/vite', description: 'Satin in a Vite React app, with dark mode applied before the first paint.' },
          { id: 'react-router', title: 'React Router', href: '/guides/react-router', description: 'Satin in React Router framework mode: styles and theme in the root route, dark mode on the html element.' },
          { id: 'astro', title: 'Astro', href: '/guides/astro', description: 'Satin components as React islands, with the styles and the theme in a layout.' },
          { id: 'tanstack-start', title: 'TanStack Start', href: '/guides/tanstack-start', description: 'Satin in TanStack Start: the stylesheet linked from the root route, dark mode on the html element.' },
          { id: 'dark-mode', title: 'Dark mode', href: '/guides/dark-mode', description: 'Dark with one attribute, a page that follows the system, and no flash on load.' },
        ],
      },
      {
        id: 'recipes',
        title: 'Recipes',
        href: '/recipes/react-hook-form',
        description: 'Satin with the libraries apps pair it with.',
        children: [
          { id: 'react-hook-form', title: 'Forms with React Hook Form', href: '/recipes/react-hook-form', description: "A sign-up form validated with Zod through React Hook Form, its errors shown by Satin's Form." },
          { id: 'ai-sdk-chat', title: 'Chat with the AI SDK', href: '/recipes/ai-sdk-chat', description: 'A chat built from PromptBar, Message and StreamingText, driven by useChat from the AI SDK.' },
          { id: 'rtl', title: 'Right-to-left', href: '/recipes/rtl', description: "Satin in Arabic, Hebrew or Persian: dir on the html element and Radix's DirectionProvider." },
        ],
      },
    ],
  },
  {
    id: 'ai-patterns',
    title: 'AI patterns',
    items: [
      { id: 'agent-picker', title: 'Agent picker', href: '/ai-patterns/agent-picker', description: 'Switches which agent answers: avatar, name and one line on what it does.' },
      {
        id: 'agent-presence',
        title: 'Agent presence',
        href: '/ai-patterns/agent-presence',
        description: 'Shows which row or card an agent is editing right now: an edge in its colour and a small label, read out politely.',
        edition: 'pro',
      },
      { id: 'attachment', title: 'Attachment', href: '/ai-patterns/attachment', description: 'A file attached to a prompt or a message, with its type, size and a preview.' },
      { id: 'agent-suggestion', title: 'Agent suggestion', href: '/ai-patterns/agent-suggestion', description: 'Something the agent prepared, an email, a meeting or a CRM update, for the user to approve.' },
      {
        id: 'agent-changes-review',
        title: 'Reviewable changes',
        href: '/ai-patterns/agent-changes-review',
        description: 'The fields an agent wants to change, each accepted or rejected before any is applied.',
        edition: 'pro',
      },
      {
        id: 'chat-widget',
        title: 'Chat widget',
        href: '/ai-patterns/chat-widget',
        description: 'An agent chat in a corner of the page: starters to begin, replies that think and stream, minimise, full screen, resize and move.',
        edition: 'pro',
      },
      { id: 'decision-card', title: 'Decision card', href: '/ai-patterns/decision-card', description: 'One question from the agent, with answers to pick, rank or rewrite, and Skip or Continue.' },
      {
        id: 'agent-plan',
        title: 'Agent plan',
        href: '/ai-patterns/agent-plan',
        description: 'The steps an agent proposes before it acts: rename, reorder or remove some, then Run, and watch them tick off.',
        edition: 'pro',
      },
      { id: 'agent-loading', title: 'Loading', href: '/ai-patterns/agent-loading', description: 'What shows while an agent works: a live mark, a shimmering label and the time so far.' },
      {
        id: 'agent-undo-log',
        title: 'Agent action log',
        href: '/ai-patterns/agent-undo-log',
        description: 'What a coding agent changed, run by run: files with their diff counts, a Revert on each, ⌘Z for the last run.',
        edition: 'pro',
      },
      {
        id: 'message-group',
        title: 'Message',
        href: '/ai-patterns/message',
        description: 'Chat turns and what they cite.',
        children: [
          { id: 'message', title: 'Message', href: '/ai-patterns/message', description: 'One chat turn: a bubble for the user, plain text with actions for the assistant.' },
          { id: 'citations', title: 'Citations', href: '/ai-patterns/citations', description: 'Numbered sources in an answer, with a preview on hover and the list under it.' },
        ],
      },
      { id: 'message-actions', title: 'Message actions', href: '/ai-patterns/message-actions', description: 'Status, feedback, copy and share under an assistant reply.' },
      {
        id: 'agent-permissions',
        title: 'Permission request',
        href: '/ai-patterns/agent-permissions',
        description: 'What an agent will touch before it first runs: each resource and action in plain verbs, once or always.',
        edition: 'pro',
      },
      {
        id: 'prompt-bar-group',
        title: 'Prompt bar',
        href: '/ai-patterns/prompt-bar',
        description: 'Where people write to an agent, and what the bar holds.',
        children: [
          { id: 'prompt-bar', title: 'Prompt bar', href: '/ai-patterns/prompt-bar', description: 'Where people write to an agent: attachments, model, voice and send.' },
          { id: 'prompt-bar-notice', title: 'Notice', href: '/ai-patterns/prompt-bar-notice', description: 'A banner or an alert inside the prompt bar, above the field: a new model, a tip or an outage.' },
          { id: 'prompt-mentions', title: 'Mentions and commands', href: '/ai-patterns/prompt-mentions', description: 'Reference people and records with @ and run actions with / from the prompt bar.' },
        ],
      },
      {
        id: 'review-queue',
        title: 'Review queue',
        href: '/ai-patterns/review-queue',
        description: 'Agent drafts gone through one at a time: Approve, Edit or Skip, arrows to move and Enter to approve, and a summary at the end.',
        edition: 'pro',
      },
      { id: 'streaming-text', title: 'Streaming text', href: '/ai-patterns/streaming-text', description: 'An answer writing itself out as it arrives, at an even pace with a caret.' },
      { id: 'thinking', title: 'Thinking', href: '/ai-patterns/thinking', description: 'What an agent did, folded into a summary that opens onto its steps.' },
      { id: 'tool-call', title: 'Tool call', href: '/ai-patterns/tool-call', description: 'One call an agent made to a tool: what it sent, what came back, how it went, and Retry when it failed.' },
    ],
  },
  {
    id: 'components',
    title: 'Components',
    items: [
      { id: 'accordion', title: 'Accordion', href: '/components/accordion', description: 'Folds sections of content under their titles, one or many open at a time.' },
      {
        id: 'activity-timeline',
        title: 'Activity timeline',
        href: '/components/activity-timeline',
        description: 'A record’s history: who changed what and when, agent changes with Revert, runs folded into one row.',
        edition: 'pro',
      },
      { id: 'alert', title: 'Alert', href: '/components/alert', description: 'A message that stays on the page until it is dealt with: info, success, warning or error.' },
      {
        id: 'announcements',
        title: 'Announcements',
        href: '/components/banner',
        description: 'News and next steps the product shows on its own: a banner card or a bar across the page.',
        children: [
          { id: 'announcement-bar', title: 'Announcement bar', href: '/components/announcement-bar', description: 'One line of news across the top or bottom of the page, with a link and a close.' },
          { id: 'banner', title: 'Banner', href: '/components/banner', description: 'Promotes a next step, a guide or a new feature with a line of copy and one action, on a mesh or plain background.' },
        ],
      },
      {
        id: 'api-keys',
        title: 'API keys',
        href: '/components/api-keys',
        description: 'Keys for scripts and integrations: create one with scopes and an expiry, copy it once, revoke it safely.',
        edition: 'pro',
      },
      { id: 'avatar', title: 'Avatar', href: '/components/avatar', description: 'Shows a person or workspace with initials on a tone colour.' },
      { id: 'badge', title: 'Badge', href: '/components/badge', description: 'A short label for a status or a category.' },
      {
        id: 'billing-panel',
        title: 'Billing panel',
        href: '/components/billing-panel',
        description: 'Saved cards with expiry warnings, the default and a confirmed remove, over invoices to download or retry.',
        edition: 'pro',
      },
      { id: 'breadcrumb', title: 'Breadcrumb', href: '/components/breadcrumb', description: 'Shows where the page sits and leads back up the path.' },
      {
        id: 'bulk-action-bar',
        title: 'Bulk action bar',
        href: '/components/bulk-action-bar',
        description: 'Appears when rows are selected: select all, the count and the actions, and one toast to undo the batch.',
        edition: 'pro',
      },
      {
        id: 'button-family',
        title: 'Button',
        href: '/components/button',
        description: 'Buttons on their own, joined into a group, or split into an action and its variations.',
        children: [
          { id: 'button', title: 'Button', href: '/components/button', description: 'Starts an action. One primary per screen; secondary and tertiary for the rest.' },
          { id: 'button-group', title: 'Button group', href: '/components/button-group', description: 'Buttons that belong together, joined into one block or spaced as a toolbar.' },
          { id: 'split-button', title: 'Split button', href: '/components/split-button', description: 'The usual action, with an arrow that opens its variations.' },
          { id: 'action-button', title: 'Action button', href: '/components/action-button', description: 'Runs an action and shows how it went in place: a spinner, then a checkmark.' },
          {
            id: 'button-swap',
            title: 'Button swap',
            href: '/components/button-swap',
            description: 'A button whose label slides to a second one on hover, at the same width: the action, then its price.',
            edition: 'pro',
          },
        ],
      },
      { id: 'card', title: 'Card', href: '/components/card', description: 'Groups related content and actions under a title, with an optional footer.' },
      {
        id: 'chart',
        title: 'Chart',
        href: '/components/bar-chart',
        description: 'Charts for one metric over time and for how a total splits.',
        children: [
          { id: 'bar-chart', title: 'Bar chart', href: '/components/bar-chart', description: 'One metric over a period as bars, with a tooltip on the hovered one.' },
          { id: 'channel-chart', title: 'Channel chart', href: '/components/channel-chart', description: 'How a total splits across channels: a stacked bar and a legend row per channel.' },
          { id: 'line-chart', title: 'Line chart', href: '/components/line-chart', description: 'One metric over a period as a smooth line, with the value of the hovered point.' },
          { id: 'area-chart', title: 'Area chart', href: '/components/area-chart', description: 'The line chart with its area filled down to the baseline in a fading gradient.' },
          { id: 'donut-chart', title: 'Donut chart', href: '/components/donut-chart', description: 'How a total splits into a few parts, as a ring with the sum in the middle.' },
          {
            id: 'stat-card',
            title: 'Stat card',
            href: '/components/stat-card',
            description: 'A dashboard tile: a metric, its change against the previous period in words and colour, and a sparkline.',
            edition: 'pro',
          },
          {
            id: 'funnel-chart',
            title: 'Funnel chart',
            href: '/components/funnel-chart',
            description: 'How many make it through each stage, with the conversion and the drop-off between stages in words.',
            edition: 'pro',
          },
          {
            id: 'heatmap',
            title: 'Heatmap',
            href: '/components/heatmap',
            description: 'When a workspace is busy: a year of days as tinted cells, or the hours of the week.',
            edition: 'pro',
          },
        ],
      },
      {
        id: 'change-history',
        title: 'Change history',
        href: '/components/change-history',
        description: 'The edits made to one record, newest first: who changed a field, when, and what it became.',
        edition: 'pro',
      },
      { id: 'checkbox', title: 'Checkbox', href: '/components/checkbox', description: 'Turns an option on or off as part of a form.' },
      { id: 'chip', title: 'Chip', href: '/components/chip', description: 'A compact, removable tag for filters, suggestions and people.' },
      { id: 'code-block', title: 'Code block', href: '/components/code-block', description: 'Shows code or a diff with a filename, line numbers and a copy button.' },
      {
        id: 'color-picker',
        title: 'Color picker',
        href: '/components/color-picker',
        description: 'Picks a colour for a tag or an accent: a field, hue, opacity and a hex, then popular swatches and recent colours.',
        edition: 'pro',
      },
      { id: 'combobox', title: 'Combobox', href: '/components/combobox', description: 'Picks one or more values from a long list by typing to filter it, then Apply.' },
      {
        id: 'people-picker',
        title: 'People picker',
        href: '/components/people-picker',
        description: 'Picks people by name, with their faces and roles, the ones picked lately first, and search as you type.',
        edition: 'pro',
      },
      {
        id: 'tag-picker',
        title: 'Tag picker',
        href: '/components/tag-picker',
        description: 'Labels a record with coloured tags, the ones used lately first, and makes a new tag from what was typed.',
        edition: 'pro',
      },
      { id: 'command-menu', title: 'Command menu', href: '/components/command-menu', description: 'The ⌘K palette: search every action and page, then run one with Enter.' },
      {
        id: 'command-pages',
        title: 'Command pages',
        href: '/components/command-pages',
        description: 'The ⌘K palette with sub-pages (Move deal to… › Negotiation), and what no command matches handed to an agent.',
        edition: 'pro',
      },
      {
        id: 'comments-thread',
        title: 'Comments thread',
        href: '/components/comments-thread',
        description: 'A discussion on a record: replies one level deep, @mentions, sending with Retry and delete with Undo.',
        edition: 'pro',
      },
      {
        id: 'connect-apps',
        title: 'Connect apps',
        href: '/components/connect-apps',
        description: 'A catalogue of apps and skills to search, filter by category and connect, in a dialog or a bottom sheet.',
        edition: 'pro',
      },
      { id: 'cookie-consent', title: 'Cookie consent', href: '/components/cookie-consent', description: 'Asks once what the site may store: Customize, Reject all or Accept all.' },
      {
        id: 'csv-import',
        title: 'CSV import',
        href: '/components/csv-import',
        description: 'Brings a CSV file into your records in three steps: upload, map its columns to your fields, review what will be skipped and why.',
        edition: 'pro',
      },
      { id: 'dialog', title: 'Dialog', href: '/components/dialog', description: 'Asks for a decision or a short input before the user moves on.' },
      {
        id: 'diff-viewer',
        title: 'Diff viewer',
        href: '/components/diff-viewer',
        description: 'What changed in a file, unified or side by side, with changed words marked, for reviewing an edit before accepting it.',
        edition: 'pro',
      },
      { id: 'dot', title: 'Dot', href: '/components/dot', description: 'A small status dot that marks state or category next to a label.' },
      {
        id: 'menu-group',
        title: 'Dropdown',
        href: '/components/dropdown',
        description: 'Menus of actions, from a button or a right-click.',
        children: [
          { id: 'dropdown', title: 'Dropdown', href: '/components/dropdown', description: 'Opens a short list of actions or values from a button.' },
          { id: 'context-menu', title: 'Context menu', href: '/components/context-menu', description: 'The actions for one thing, at the pointer, on right-click or a long press.' },
          {
            id: 'profile-menu',
            title: 'Profile menu',
            href: '/components/profile-menu',
            description: 'The account menu: who is signed in, their workspaces, the theme, and tips that change on their own.',
            edition: 'pro',
          },
        ],
      },      { id: 'empty-state', title: 'Empty state', href: '/components/empty-state', description: 'Fills a space with no content yet: says why it is empty and offers the first step.' },
      {
        id: 'events-card',
        title: 'Events card',
        href: '/components/events-card',
        description: 'The next events from a calendar, grouped by day, as a card for a dashboard or an agent’s reply.',
        edition: 'pro',
      },
      {
        id: 'file-preview',
        title: 'File preview',
        href: '/components/file-preview',
        description: 'An attachment opened in place: zoom and pan a picture, scroll a document page by page, flip through the rest and download.',
        edition: 'pro',
      },
      { id: 'file-upload', title: 'File upload', href: '/components/file-upload', description: 'Takes files by drop or browse, shows each upload and what failed, then the attached files.' },
      {
        id: 'filter-bar',
        title: 'Filter bar',
        href: '/components/filter-bar',
        description: 'One facet per field, always in the same place, each opening its own choices (checkboxes, presets, a date range), and the result count live as they change.',
        edition: 'pro',
      },
      {
        id: 'form-family',
        title: 'Form',
        href: '/components/form',
        description: 'Fields with labels and errors, grouped under a legend, laid out as one form.',
        children: [
          { id: 'form', title: 'Form', href: '/components/form', description: 'Lays out fields, groups and sections, hands them errors by name and focuses the first one.' },
          { id: 'field-group', title: 'Field group', href: '/components/field-group', description: 'Fields or options that answer one question, under one legend, with one error.' },
          { id: 'form-field', title: 'Form field', href: '/components/form-field', description: 'Wraps a control with a label, a description and an error message.' },
        ],
      },
      {
        id: 'inline-edit',
        title: 'Inline edit',
        href: '/components/inline-edit',
        description: 'A record’s title, amount or next step fixed where it is read, saved on Enter, dropped when you leave, with errors and retry in place.',
        edition: 'pro',
      },
      {
        id: 'input-group',
        title: 'Input',
        href: '/components/input',
        description: 'Fields for text, codes and numbers.',
        children: [
          { id: 'input', title: 'Input', href: '/components/input', description: 'A single line of text, with a label, a hint and icons.' },
          { id: 'input-group', title: 'Input group', href: '/components/input-group', description: 'A field joined with an addon, a select or a button in one block.' },
          { id: 'password-input', title: 'Password input', href: '/components/password-input', description: 'A password field with a show and hide button.' },
          { id: 'password-strength', title: 'Password strength', href: '/components/password-strength', description: 'A new password field that checks its requirements as you type and can generate one.' },
          { id: 'date-picker', title: 'Date picker', href: '/components/date-picker', description: 'Picks a day or a range from a calendar, with a quick year.' },
          { id: 'time-picker', title: 'Time picker', href: '/components/time-picker', description: 'Takes a typed time or one from a list, alone or with a day.' },
          {
            id: 'date-availability',
            title: 'Availability calendar',
            href: '/components/date-availability',
            description: 'A calendar for booking: which days have free slots and how many, full days off with the reason.',
            edition: 'pro',
          },
          { id: 'input-otp', title: 'Input OTP', href: '/components/input-otp', description: 'A one-time code in separate cells, with paste and SMS autofill.' },
          { id: 'number-input', title: 'Number input', href: '/components/number-input', description: 'A number with − and + and the arrow keys, kept between a min and a max.' },
        ],
      },
      {
        id: 'kanban-board',
        title: 'Kanban board',
        href: '/components/kanban-board',
        description: 'Columns of cards moved between stages by drag, touch or keyboard, with counts, limits and Undo.',
        edition: 'pro',
      },
      { id: 'kbd', title: 'Kbd', href: '/components/kbd', description: 'A keyboard key, alone or as the keys of one shortcut.' },
      { id: 'link', title: 'Link', href: '/components/link', description: 'Text that goes somewhere, calm in a paragraph, marked when it leaves the site.' },
      { id: 'list', title: 'List', href: '/components/list', description: 'Rows of people, files or settings, each with a title, meta and actions.' },
      { id: 'notification', title: 'Notification', href: '/components/notification', description: 'A card for something the app did or heard about, with a picture, a badge and a close on its corner.' },
      {
        id: 'notification-center',
        title: 'Notification center',
        href: '/components/notification-center',
        description: 'The bell and the inbox it opens: All and Unread tabs, rows grouped by day, mark read and archive.',
        edition: 'pro',
      },
      {
        id: 'onboarding-checklist',
        title: 'Onboarding checklist',
        href: '/components/onboarding-checklist',
        description: 'The few steps a new workspace takes to get useful, with progress, one step open at a time, a finish state, and a floating pill.',
        edition: 'pro',
      },
      { id: 'pagination', title: 'Pagination', href: '/components/pagination', description: 'Moves through a long list one page at a time.' },
      {
        id: 'permissions-matrix',
        title: 'Permissions matrix',
        href: '/components/permissions-matrix',
        description: 'What each role in a workspace may do: permissions in groups down the side, roles across the top, locked and implied cells, and a save bar.',
        edition: 'pro',
      },
      {
        id: 'popover-group',
        title: 'Popover',
        href: '/components/popover',
        description: 'Panels that open next to what asked for them.',
        children: [
          { id: 'popover', title: 'Popover', href: '/components/popover', description: 'A small titled panel that opens next to the button that asked for it.' },
          { id: 'hover-card', title: 'Hover card', href: '/components/hover-card', description: 'A preview of a person, place or file while the pointer rests on its link.' },
        ],
      },
      {
        id: 'pricing-table',
        title: 'Pricing table',
        href: '/components/pricing-table',
        description: 'Plans side by side with a Monthly / Annual switch, seats, the current plan, and a comparison of every feature.',
        edition: 'pro',
      },
      {
        id: 'product-card',
        title: 'Product card',
        href: '/components/product-card',
        description: 'A product tile with its colour and size picker, the price, Add to cart and Quick view.',
        edition: 'pro',
      },
      { id: 'progress', title: 'Progress', href: '/components/progress', description: 'Shows how far a task has got, or that it is still running.' },
      { id: 'radio', title: 'Radio', href: '/components/radio', description: 'Lets people pick exactly one option from a short list.' },
      { id: 'relative-time', title: 'Relative time', href: '/components/relative-time', description: 'When something happened, as "5 min ago" today and the clock time before, kept current.' },
      {
        id: 'resizable',
        title: 'Resizable panels',
        href: '/components/resizable',
        description: 'Panels side by side or stacked, with handles to drag, fold a panel to a rail and double-click back to the start.',
        edition: 'pro',
      },
      {
        id: 'scheduler',
        title: 'Scheduler',
        href: '/components/scheduler',
        description: 'A day, week or month of events over time slots: drag to move or resize, pick free slots to book.',
        edition: 'pro',
      },
      {
        id: 'rich-text-editor',
        title: 'Rich text editor',
        href: '/components/rich-text-editor',
        description: 'A field for notes, emails and briefs with headings, lists, links and @mentions, its value in markdown.',
        edition: 'pro',
      },
      { id: 'search-bar', title: 'Search bar', href: '/components/search-bar', description: 'A search field for the sidebar or a toolbar, with ⌘K to focus it from anywhere.' },
      { id: 'segmented-control', title: 'Segmented control', href: '/components/segmented-control', description: 'Switches between two to five views or filters in place.' },
      { id: 'select', title: 'Select', href: '/components/select', description: 'Picks one value from a list, with a label, a hint and an error like any field.' },
      {
        id: 'selectable-card',
        title: 'Selectable card',
        href: '/components/selectable-radio',
        description: 'Radios and checkboxes as whole cards, with a description and an icon.',
        children: [
          { id: 'selectable-radio', title: 'Selectable radio', href: '/components/selectable-radio', description: 'Pick one option from a few, each a card with a line of explanation and an icon.' },
          { id: 'selectable-checkbox', title: 'Selectable checkbox', href: '/components/selectable-checkbox', description: 'Pick any number of options, each a card with a line of explanation and an icon.' },
        ],
      },
      { id: 'separator', title: 'Separator', href: '/components/separator', description: 'A thin rule between blocks, across or down, with an optional word in the middle.' },
      {
        id: 'share-dialog',
        title: 'Share dialog',
        href: '/components/share-dialog',
        description: 'Shares a board or report: invite people or emails with a role, see who has access, set who else can open it and copy the link.',
        edition: 'pro',
      },
      { id: 'sheet', title: 'Sheet', href: '/components/sheet', description: 'A panel that slides in from the edge for a task that needs more room than a dialog.' },
      { id: 'sidebar', title: 'Sidebar', href: '/components/sidebar', description: 'App navigation: pages with icons and counters, collapsible groups and an icon-only rail.' },
      { id: 'skeleton', title: 'Skeleton', href: '/components/skeleton', description: 'Holds the place of content that is still loading.' },
      { id: 'slider', title: 'Slider', href: '/components/slider', description: 'Picks a number or a range by dragging, with the value to read or type.' },
      {
        id: 'sortable-list',
        title: 'Sortable list',
        href: '/components/sortable-list',
        description: 'Rows people put in order by dragging a handle, from its menu or from the keyboard, with the others making room.',
        edition: 'pro',
      },
      { id: 'spinner', title: 'Spinner', href: '/components/spinner', description: 'Says something is loading when there is no telling how long it takes.' },
      {
        id: 'spotlight-tour',
        title: 'Spotlight tour',
        href: '/components/spotlight-tour',
        description: 'Walks a new user through a few parts of a screen, one lit-up target and a short note at a time.',
        edition: 'pro',
      },
      { id: 'stepper', title: 'Stepper', href: '/components/stepper', description: 'Shows where a multi-step flow is: the steps done, the current one and the ones ahead.' },
      { id: 'switch', title: 'Switch', href: '/components/switch', description: 'Turns a setting on or off, with immediate effect.' },
      {
        id: 'table-family',
        title: 'Table',
        href: '/components/table',
        description: 'Rows of records: a plain table, one grouped with sub-rows and subtotals, and a grid people edit in place.',
        children: [
          { id: 'table', title: 'Table', href: '/components/table', description: 'Rows of records with sortable columns, selection and sideways scroll.' },
          {
            id: 'table-pro',
            title: 'Grouped table',
            href: '/components/table-pro',
            description: 'A Table whose rows open onto sub-rows and gather into groups with subtotals, with a pinned first column, a totals row and a compact density.',
            edition: 'pro',
          },
          {
            id: 'data-grid',
            title: 'Data grid',
            href: '/components/data-grid',
            description: 'The table people work in: sort, resize, pin and hide columns, edit cells in place, and save views.',
            edition: 'pro',
          },
        ],
      },
      { id: 'tabs', title: 'Tabs', href: '/components/tabs', description: 'Switches between two to six views of the same page or panel.' },
      { id: 'textarea', title: 'Textarea', href: '/components/textarea', description: 'Multi-line text input for notes, requests and longer answers.' },
      { id: 'tile', title: 'Tile', href: '/components/tile', description: 'One source, integration or template in a grid: its icon, a badge, a name and a line about it.' },
      {
        id: 'toast-group',
        title: 'Toast',
        href: '/components/toast',
        description: 'A short, passing message about something that just happened, an Undo that counts down, and work followed to the end.',
        children: [
          { id: 'toast', title: 'Toast', href: '/components/toast', description: 'A short, passing message about something that just happened.' },
          {
            id: 'toast-countdown',
            title: 'Undo countdown',
            href: '/components/toast-countdown',
            description: 'A toast whose Undo lasts as long as a bar along its bottom takes to drain.',
          },
          {
            id: 'toast-promise',
            title: 'Promise',
            href: '/components/toast-promise',
            description: 'One toast that follows work through loading to success or error, with Retry on the same toast.',
          },
        ],
      },
      { id: 'toggle', title: 'Toggle', href: '/components/toggle', description: 'A button that stays pressed to switch an option on or off.' },
      { id: 'toolbar', title: 'Toolbar', href: '/components/toolbar', description: 'A row of buttons and toggles that is one tab stop, moved through with the arrow keys.' },
      { id: 'tooltip', title: 'Tooltip', href: '/components/tooltip', description: 'Names an icon-only control and shows the shortcut that runs it.' },
      {
        id: 'tree-view',
        title: 'Tree view',
        href: '/components/tree-view',
        description: 'Nested folders and files to open, fold and pick from, one row or several with checkboxes.',
        edition: 'pro',
      },
      {
        id: 'usage-meter',
        title: 'Usage meter',
        href: '/components/usage-meter',
        description: 'How much of a plan\'s limits a workspace has used: seats, credits, storage, with nearing and over states and a compact sidebar version.',
        edition: 'pro',
      },
    ],
  },
]

/**
 * Pages that aren't finished. The public build (see `publicBuild`) leaves them out entirely: no
 * page, no sidebar row, card, sitemap or llms.txt entry, no registry item. The dev server and
 * preview builds show them. The one list to edit when a page is done.
 */
export const unreleased = new Set<string>([
  'api-keys',
  'color-picker',
  'scheduler',
  'sortable-list',
  'spotlight-tour',
  'usage-meter',
])

/**
 * True in the build that goes public (uisatin.dev). The satin-release integration
 * (satin-lab/integrations/release.mjs) sets SATIN_PUBLIC=1 for `astro build`, unless
 * SATIN_PREVIEW=1 or VERCEL_ENV=preview asks for a preview build with everything in it.
 * `SATIN_PUBLIC=1 npm run dev` shows the public site on the dev server. Read on the server
 * only: in the browser `process` doesn't exist and this is false, so islands take what they
 * need as props.
 */
export const publicBuild = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SATIN_PUBLIC === '1'

/** Whether a page is in this build: every page in dev and previews, the finished ones in public. */
export const isReleased = (id: string) => !publicBuild || !unreleased.has(id)

/**
 * Satin Pro is docs-only in public: its pages keep the demo, the description, the API and the
 * accessibility notes, but no code (no Code tab, no example, no registry item with the source).
 */
export const hideProSource = publicBuild

const released = (items: NavItem[]): NavItem[] =>
  items.flatMap((i) => {
    if (!isReleased(i.id)) return []
    if (!i.children) return [i]
    const children = released(i.children)
    return children.length ? [{ ...i, children, href: children.some((c) => c.href === i.href) ? i.href : children[0].href }] : []
  })

/** The sidebar as this build shows it: `allNav` without the unreleased pages in public. */
export const nav: NavGroup[] = allNav.map((g) => ({ ...g, items: released(g.items) })).filter((g) => g.items.length)

/**
 * Pages built or changed in the P1 batch that are still under review, marked New in the sidebar
 * so they are easy to find (preview only: the public build shows no New marks). The reviewed ones
 * shipped and lost the mark; it's the same set as `unreleased`.
 */
export const newPages = new Set<string>(publicBuild ? [] : [...unreleased])

/** The package a page's component comes from. */
export const packageOf = (item: Pick<NavItem, 'edition'>) => (item.edition === 'pro' ? '@uisatin/pro' : '@uisatin/ui')

/** Every page in a list of items: parents give their children instead of themselves. */
export const pagesOf = (items: NavItem[]): NavItem[] => items.flatMap((i) => (i.children ? pagesOf(i.children) : [i]))

/** The group a page sits in, for the breadcrumbs above its title. */
export const groupOf = (id: string) => allNav.find((g) => pagesOf(g.items).some((i) => i.id === id))!

/** The parent row a page sits under (Chart for Bar chart), if any. */
export const parentOf = (id: string) => allNav.flatMap((g) => g.items).find((i) => i.children?.some((c) => c.id === id))

/** Every component and AI pattern page, the ones the All components page shows as cards. */
export const componentPages = () => nav.filter((g) => g.id === 'ai-patterns' || g.id === 'components').flatMap((g) => pagesOf(g.items))

/** The All components page: a row of its own at the top of the sidebar, outside the groups. */
export const allComponents: NavItem = {
  id: 'all-components',
  title: 'All components',
  href: '/',
  description: 'Every component and AI pattern in Satin, with a preview of each.',
}

/** A page by id, released or not (an unreleased page's own file still asks for it in dev). */
export const page = (id: string) => {
  if (id === allComponents.id) return allComponents
  const item = pagesOf(allNav.flatMap((g) => g.items)).find((i) => i.id === id)
  if (!item) throw new Error(`No nav item "${id}"`)
  return item
}
