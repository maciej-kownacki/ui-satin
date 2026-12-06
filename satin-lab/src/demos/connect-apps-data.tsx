import * as React from 'react'
import { Calendar, CheckCircle, Mail, MapPin, Notes, Page, Sparks } from 'iconoir-react'
import {
  si1password,
  siAirtable,
  siAsana,
  siAuth0,
  siBitwarden,
  siBox,
  siCloudflare,
  siCoda,
  siCursor,
  siDashlane,
  siDiscord,
  siDropbox,
  siEvernote,
  siFramer,
  siGithub,
  siGitlab,
  siHubspot,
  siIcloud,
  siImessage,
  siIntercom,
  siKeeper,
  siLastpass,
  siLinear,
  siMailchimp,
  siMiro,
  siNetlify,
  siNotion,
  siOkta,
  siSafari,
  siSentry,
  siSketch,
  siStripe,
  siTelegram,
  siVercel,
  siWhatsapp,
  siZendesk,
  siZoom,
  type SimpleIcon,
} from 'simple-icons'
import type { ConnectAppsCategory, ConnectAppsItem } from '@uisatin/pro/connect-apps'

/**
 * The Connect apps docs catalogue: real apps with their marks, the Mac's own apps as iconoir
 * glyphs, and two skills. Satin ships no brand marks; only the docs demos draw them. The
 * multi-colour marks are the brands' official files from their brand pages, in public/brands;
 * the single-colour ones come from simple-icons. Gmail stands in for Outlook: Microsoft licenses
 * its app icons.
 */

/**
 * Every mark is drawn in its brand's own colour. Only the brands whose mark is black (or white)
 * take the text colour, the brand's own inverse in dark mode: their simple-icons hex is 000000,
 * FFFFFF or near-black (Miro's 050038, GitHub's 181717).
 */
const MONO = new Set(['notion', 'github', 'vercel', 'cursor', 'netlify', 'miro'])

// Demo only. The #hex fill is the one allowed hex exception, and only here.
export function BrandLogo({ icon, style }: { icon: SimpleIcon; style?: React.CSSProperties }) {
  const mono = MONO.has(icon.slug)
  return (
    <svg viewBox="0 0 24 24" aria-hidden style={style} className={mono ? 'size-5 text-text-default' : 'size-5'}>
      <title>{icon.title}</title>
      <path d={icon.path} fill={mono ? 'currentColor' : `#${icon.hex}`} />
    </svg>
  )
}

/** A brand's official full-colour file from public/brands, drawn as it is. */
export function OfficialLogo({ file, style }: { file: string; style?: React.CSSProperties }) {
  return <img src={`/brands/${file}`} alt="" style={style} className="size-5 object-contain" draggable={false} />
}

type GlyphIcon = typeof Mail

/** The Mac's own apps and the skills: a monochrome iconoir glyph on the same tile. */
function Glyph({ icon: Icon, style }: { icon: GlyphIcon; style?: React.CSSProperties }) {
  return <Icon aria-hidden style={style} className="size-5 text-text-default" />
}

/** At most six chips after All (the default visibleCategoryCount); what does not fit the line sits in More. */
export const categories: ConnectAppsCategory[] = [
  { id: 'mac', label: 'Mac' },
  { id: 'password-managers', label: 'Password managers' },
  { id: 'productivity', label: 'Productivity' },
  { id: 'communication', label: 'Communication' },
  { id: 'design-media', label: 'Design & media' },
  { id: 'developer-tools', label: 'Developer tools' },
  { id: 'storage', label: 'Storage' },
  { id: 'project-management', label: 'Project management' },
  { id: 'support-crm', label: 'Support & CRM' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'payments', label: 'Payments' },
  { id: 'security', label: 'Security' },
]

/** Connected when the page opens: the header says "3 connected". */
export const connectedAtStart = new Set(['notion', 'github', 'figma'])

/** A string logo is an official file in public/brands, such as 'slack.png'. */
/**
 * `nudge` moves a mark whose own artwork sits off its box's centre, in px at the 20px size
 * ([x, y]). Measured on the rendered marks (alpha bounds against the 24-unit box): every mark is
 * centred across; Notes and Calendar (a tab and rings on top) sit 0.42px high and Google Calendar
 * 0.63px high.
 */
type Row = Omit<ConnectAppsItem, 'logo'> & { logo: SimpleIcon | GlyphIcon | string; nudge?: [number, number] }

const rows: Row[] = [
  // Recommended for you: Gmail stands in for Outlook.
  { id: 'google-drive', name: 'Google Drive', description: 'Find and attach files', logo: 'googledrive.svg', category: 'storage', section: 'recommended' },
  { id: 'google-calendar', name: 'Google Calendar', description: 'See and schedule meetings', logo: 'googlecalendar.svg', nudge: [0, 0.63], category: 'productivity', section: 'recommended' },
  { id: 'gmail', name: 'Gmail', description: 'Read, search and send email', logo: 'gmail.svg', category: 'communication', section: 'recommended' },
  { id: 'notion', name: 'Notion', description: 'Search pages and databases', logo: siNotion, category: 'productivity', section: 'recommended' },
  { id: 'slack', name: 'Slack', description: 'Read and post in channels', logo: 'slack.png', category: 'communication', section: 'recommended' },
  { id: 'github', name: 'GitHub', description: 'Issues, pull requests and code', logo: siGithub, category: 'developer-tools', section: 'recommended' },

  // This Mac: Messages is the iMessage mark, the rest are glyphs. Location is a system setting.
  { id: 'messages', name: 'Messages', description: 'Read and reply to texts', logo: siImessage, category: 'mac', section: 'this-mac' },
  { id: 'mail', name: 'Mail', description: 'Search mail and draft replies', logo: Mail, category: 'mac', section: 'this-mac' },
  { id: 'notes', name: 'Notes', description: 'Find and save notes', logo: Notes, nudge: [0, 0.42], category: 'mac', section: 'this-mac' },
  { id: 'reminders', name: 'Reminders', description: 'Set and check reminders', logo: CheckCircle, category: 'mac', section: 'this-mac' },
  { id: 'calendar', name: 'Calendar', description: 'See your day and add events', logo: Calendar, nudge: [0, 0.42], category: 'mac', section: 'this-mac' },
  { id: 'location', name: 'Location', description: 'Find places near you', logo: MapPin, category: 'mac', section: 'this-mac', action: 'settings' },
  { id: 'safari', name: 'Safari', description: 'Read your open tabs', logo: siSafari, category: 'mac', section: 'this-mac' },
  { id: 'icloud', name: 'iCloud Drive', description: 'Files in iCloud Drive', logo: siIcloud, category: 'mac', section: 'this-mac' },

  // In no section: listed under More apps. Dropbox always fails, to show Retry.
  { id: 'figma', name: 'Figma', description: 'Read files and leave comments', logo: 'figma.svg', category: 'design-media' },
  { id: 'summarize-threads', name: 'Summarize threads', description: 'Catch up on long conversations', logo: Sparks, category: 'communication', kind: 'skill' },
  { id: 'dropbox', name: 'Dropbox', description: 'Find and share files', logo: siDropbox, category: 'storage' },
  { id: '1password', name: '1Password', description: 'Fill passwords and passkeys', logo: si1password, category: 'password-managers' },
  { id: 'linear', name: 'Linear', description: 'Create and update issues', logo: siLinear, category: 'developer-tools' },
  { id: 'release-notes', name: 'Draft release notes', description: 'From the pull requests merged since the last tag', logo: Page, category: 'developer-tools', kind: 'skill' },
  { id: 'bitwarden', name: 'Bitwarden', description: 'Open-source password vault', logo: siBitwarden, category: 'password-managers' },
  { id: 'lastpass', name: 'LastPass', description: 'Fill saved passwords', logo: siLastpass, category: 'password-managers' },
  { id: 'dashlane', name: 'Dashlane', description: 'Passwords and secure notes', logo: siDashlane, category: 'password-managers' },
  { id: 'keeper', name: 'Keeper', description: 'Shared folders and records', logo: siKeeper, category: 'password-managers' },
  { id: 'todoist', name: 'Todoist', description: 'Add and complete tasks', logo: 'todoist.svg', category: 'productivity' },
  { id: 'obsidian', name: 'Obsidian', description: 'Search your vault', logo: 'obsidian.svg', category: 'productivity' },
  { id: 'evernote', name: 'Evernote', description: 'Search notes and notebooks', logo: siEvernote, category: 'productivity' },
  { id: 'coda', name: 'Coda', description: 'Docs, tables and automations', logo: siCoda, category: 'productivity' },
  { id: 'airtable', name: 'Airtable', description: 'Read and update bases', logo: siAirtable, category: 'productivity' },
  { id: 'zoom', name: 'Zoom', description: 'Schedule and join meetings', logo: siZoom, category: 'communication' },
  { id: 'discord', name: 'Discord', description: 'Chat in servers and channels', logo: siDiscord, category: 'communication' },
  { id: 'telegram', name: 'Telegram', description: 'Read and send messages', logo: siTelegram, category: 'communication' },
  { id: 'whatsapp', name: 'WhatsApp', description: 'Message your contacts', logo: siWhatsapp, category: 'communication' },
  { id: 'framer', name: 'Framer', description: 'Edit and publish sites', logo: siFramer, category: 'design-media' },
  { id: 'sketch', name: 'Sketch', description: 'Inspect designs and symbols', logo: siSketch, category: 'design-media' },
  { id: 'miro', name: 'Miro', description: 'Boards, stickies and diagrams', logo: siMiro, category: 'design-media' },
  { id: 'gitlab', name: 'GitLab', description: 'Merge requests and pipelines', logo: siGitlab, category: 'developer-tools' },
  { id: 'bitbucket', name: 'Bitbucket', description: 'Repositories and pull requests', logo: 'bitbucket.svg', category: 'developer-tools' },
  { id: 'sentry', name: 'Sentry', description: 'Errors and performance', logo: siSentry, category: 'developer-tools' },
  { id: 'vercel', name: 'Vercel', description: 'Deployments and logs', logo: siVercel, category: 'developer-tools' },
  { id: 'netlify', name: 'Netlify', description: 'Sites, deploys and forms', logo: siNetlify, category: 'developer-tools' },
  { id: 'cloudflare', name: 'Cloudflare', description: 'DNS, Workers and caching', logo: siCloudflare, category: 'developer-tools' },
  { id: 'cursor', name: 'Cursor', description: 'Open the code under discussion', logo: siCursor, category: 'developer-tools' },
  { id: 'box', name: 'Box', description: 'Files and shared folders', logo: siBox, category: 'storage' },
  { id: 'asana', name: 'Asana', description: 'Tasks and projects', logo: siAsana, category: 'project-management' },
  { id: 'trello', name: 'Trello', description: 'Boards and cards', logo: 'trello.svg', category: 'project-management' },
  { id: 'clickup', name: 'ClickUp', description: 'Tasks, docs and goals', logo: 'clickup.svg', category: 'project-management' },
  { id: 'jira', name: 'Jira', description: 'Issues and sprints', logo: 'jira.svg', category: 'project-management' },
  { id: 'confluence', name: 'Confluence', description: 'Pages and spaces', logo: 'confluence.svg', category: 'project-management' },
  { id: 'intercom', name: 'Intercom', description: 'Conversations with customers', logo: siIntercom, category: 'support-crm' },
  { id: 'zendesk', name: 'Zendesk', description: 'Tickets and the help center', logo: siZendesk, category: 'support-crm' },
  { id: 'hubspot', name: 'HubSpot', description: 'Contacts, deals and email', logo: siHubspot, category: 'support-crm' },
  { id: 'mailchimp', name: 'Mailchimp', description: 'Audiences and campaigns', logo: siMailchimp, category: 'marketing' },
  { id: 'stripe', name: 'Stripe', description: 'Payments and invoices', logo: siStripe, category: 'payments' },
  { id: 'okta', name: 'Okta', description: 'Sign-in and users', logo: siOkta, category: 'security' },
  { id: 'auth0', name: 'Auth0', description: 'Logins and user profiles', logo: siAuth0, category: 'security' },
]

const isBrand = (logo: Exclude<Row['logo'], string>): logo is SimpleIcon => typeof logo === 'object' && 'path' in logo

/** The catalogue, with `connected` ids connected and everything else ready to connect. */
export function catalogue(connected: ReadonlySet<string> = connectedAtStart): ConnectAppsItem[] {
  return rows.map(({ logo, nudge, ...row }) => {
    const style = nudge ? { translate: `${nudge[0]}px ${nudge[1]}px` } : undefined
    return {
      ...row,
      logo:
        typeof logo === 'string' ? (
          <OfficialLogo file={logo} style={style} />
        ) : isBrand(logo) ? (
          <BrandLogo icon={logo} style={style} />
        ) : (
          <Glyph icon={logo} style={style} />
        ),
      ...(connected.has(row.id) ? { status: 'connected' as const } : {}),
    }
  })
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** The demo's "server": connecting takes 900 ms, and Dropbox always fails, so Retry shows. */
export async function connect(item: ConnectAppsItem) {
  await wait(900)
  if (item.id === 'dropbox') throw new Error(`Couldn’t reach ${item.name}`)
}

/** Disconnecting takes 600 ms and always works. */
export async function disconnect() {
  await wait(600)
}
