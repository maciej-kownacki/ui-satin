/**
 * Accessibility and keyboard notes per component, keyed by docs page id: what assistive tech
 * gets (roles, accessible names, live regions, what the app must supply) and the keys it
 * answers to. DocSection prints them as the page's Accessibility section, and the markdown
 * pages (/components/<name>.md) and llms-full.txt carry them.
 *
 * Write what the component does, checked against its source and the Radix primitive under it;
 * nothing aspirational. Leave `keyboard` out when the component takes no keys of its own (a
 * Badge), and say so in `summary` when that's worth knowing.
 */
export type KeyboardRow = {
  /** Keys as they're printed on the keyboard, one entry per alternative: ['Enter', 'Space']. */
  keys: string[]
  action: string
}

export type A11y = {
  /** One to three sentences: role and name, states it announces, what the app must provide. */
  summary: string
  keyboard?: KeyboardRow[]
}

export const a11y: Record<string, A11y> = {
  accordion: {
    summary:
      'Each header is a `button` inside a heading, with `aria-expanded` and `aria-controls` pointing at its section, which is a `region` labelled by the header. A closed section leaves the accessibility tree. The chevron and the `icon` are hidden from screen readers.',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'Opens or closes the focused section. With `type="single"`, the open one closes only when `collapsible`.' },
      { keys: ['↓'], action: 'Moves focus to the next header, wrapping to the first.' },
      { keys: ['↑'], action: 'Moves focus to the previous header, wrapping to the last.' },
      { keys: ['Home'], action: 'Moves focus to the first header.' },
      { keys: ['End'], action: 'Moves focus to the last header.' },
    ],
  },
  alert: {
    summary:
      'Errors and warnings are `role="alert"`, so screen readers read them out when they appear; the other intents are `role="status"`, read politely. The status icon is hidden, so say the severity in the title when it matters. The close button is named "Dismiss" (`dismiss` in SatinLabels).',
  },
  'announcement-bar': {
    summary:
      'A `region` named "Announcement" (pass `aria-label` to change it). It is not a live region, so it is not read out when it appears. The close button is named "Dismiss announcement" (`dismissLabel`); an `action` with `href` renders as a link. The mesh images are hidden from screen readers.',
  },
  banner: {
    summary:
      'A plain `div` with no role; the title is a paragraph, not a heading, so wrap the banner in a landmark or give it a heading when it needs one. The close button is named "Dismiss" (`dismissLabel`). The mesh images are hidden and `shimmer` stops under reduced motion.',
  },
  avatar: {
    summary:
      'Without `name` the initials are plain text. With `name` the avatar becomes `role="img"` named after the person, takes keyboard focus and shows the name in a tooltip; the initials are hidden. In an `AvatarGroup` (`role="group"`; give it an `aria-label` such as "Assignees") the avatars share one tooltip. With `max`, the "+N" button is named "+3 more people" (`plusMorePeople` in SatinLabels), starting with what it shows, and comes after the avatars in the tab order. It opens a dialog named "3 more people" (`morePeople`) with a list of the hidden people: each row is the person\'s name, the face hidden. Focus moves into the dialog and Escape returns it to the button. In a stack the focused avatar is raised, so its ring shows whole.',
    keyboard: [
      { keys: ['Tab'], action: 'Focuses an avatar with a `name` and shows the name at once, then the "+N" button.' },
      { keys: ['Esc'], action: 'Hides the name, or closes the list of hidden people.' },
      { keys: ['Enter'], action: 'On the "+N" button, opens the list of hidden people.' },
    ],
  },
  badge: {
    summary: 'A `span` with no role: screen readers read its text in line. The tone is colour only, so the label has to carry the meaning.',
  },
  breadcrumb: {
    summary:
      'A `nav` named "Breadcrumb" (`aria-label` overrides it) around an ordered list. The current page is plain text with `aria-current="page"`. With `hideLabel` the label stays for screen readers. The separators are hidden. Folded items sit behind a button named "Show 3 more" that opens a menu named "Hidden pages".',
    keyboard: [
      { keys: ['Enter', 'Space', '↓'], action: 'On the "…" button: opens the menu of hidden pages.' },
      { keys: ['↑', '↓'], action: 'Moves between the hidden pages.' },
      { keys: ['Enter', 'Space'], action: 'Goes to the highlighted page.' },
      { keys: ['Esc'], action: 'Closes the menu and returns focus to the "…" button.' },
    ],
  },
  button: {
    summary:
      'A native `button` with `type="button"` unless you set `type`; `asChild` puts the styles on your own element instead. An `iconOnly` button needs an `aria-label`. While `loading` it keeps focus and its place in the tab order, adds `aria-busy` and `aria-disabled`, and ignores clicks.',
    keyboard: [{ keys: ['Enter', 'Space'], action: 'Activates the button. Does nothing while `loading`.' }],
  },
  'billing-panel': {
    summary:
      'The panel and each part are a `section` named by its heading (an `h2` for the panel, `h3` for the parts by default; `headingLevel` moves them). Payment methods is a `list` named "Payment methods"; each card reads "Visa ending in 4242": the bullets are hidden and an `sr-only` text says "ending in". The card glyph is decorative (`aria-hidden`); the brand is in the name. Narrow, the Add button shows "Add" and keeps the name "Add payment method", which starts with the visible word. Default, Expiring soon and Expired are Badges in text, not colour alone. Each card\'s ⋯ is a menu button named "Actions for Visa ending in 4242". A menu item that can\'t run is disabled and says why in its own description ("Make another card the default first", "This card has expired"). Remove opens an `alertdialog` titled "Remove Visa ending 4242?" with Cancel and Remove and no close button; while the removal runs, Remove is `aria-busy`, Escape and a click outside don\'t close it, and a failure shows under the text and describes Remove. After a removal focus goes to the next card\'s ⋯ (or the one before, else Add payment method); after Cancel back to the card\'s ⋯. While a request runs the row\'s ⋯ is `aria-busy` and its menu stays shut. Billing history is a `table` named by its heading, with column headers Date, Description, Amount and a visually hidden "Actions"; under 576px wide a `list` named the same, with the same words per row; Retry payment is a button styled as a link. The status is an icon-only Badge before the amount: the icon is `aria-hidden` and the word ("Paid", "Open", "Failed", "Refunded") is its `sr-only` text, followed by an `sr-only` comma, so the amount reads "Failed, $240.00"; colour and icon are never the only cue. The badge sits in a focusable `span` (in the tab order) that shows the same word in a Tooltip on hover and keyboard focus. Download is a button (or, with `href`, a link) named "Download invoice Dec 1, 2026", its Tooltip "Download PDF" on hover and keyboard focus; Retry payment is named "Retry payment for invoice Nov 1, 2026". Each part reads out what happened from one polite `status` region ("Mastercard ending in 5454 is now the default", "Invoice Dec 1, 2026 downloaded", failures too), in a new node each time so the same words are read again. While the remove dialog is open (a modal hides the page) a failed removal is read from a `status` region inside it, and "Mastercard ending in 5454 removed" from the page\'s once the dialog has gone. Nothing animates beyond the Free parts\' own motion.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through Add payment method, each card\'s ⋯, then each invoice\'s status badge (its Tooltip opens), Retry payment and Download.' },
      { keys: ['Enter', 'Space', '↓'], action: 'On ⋯: opens the card\'s menu (not while its request runs).' },
      { keys: ['↑', '↓'], action: 'In the menu: moves between Set as default and Remove, skipping a disabled one.' },
      { keys: ['Escape'], action: 'Closes the menu, or the remove dialog unless the removal is running.' },
    ],
  },
  'bulk-action-bar': {
    summary:
      'A `toolbar` named "Bulk actions" (`bulkActions` in SatinLabels), after the content it acts on. It starts with a "Select all" checkbox (`aria-checked="mixed"` while some are selected). The count is read out from a polite `status` region as it changes ("3 selected"), and "Selection cleared" or "Done" when that happens; the rolling digits are hidden from screen readers. The clear button carries `aria-keyshortcuts="Escape"`; the actions have no shortcuts. While hidden the bar is `inert`. When it hides with focus inside, focus goes back to where it came from (the row checkbox). The batch toast is read out like any toast; each item\'s Undo is named after the item ("Undo Acme Corp").',
    keyboard: [
      { keys: ['Tab'], action: 'Moves into the toolbar, onto the last button used, and out of it.' },
      { keys: ['→', '←'], action: 'Moves to the next or previous button, wrapping around; mirrored right to left.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or last button.' },
      { keys: ['Space'], action: 'On the checkbox: selects all, or clears when all are selected.' },
      { keys: ['Enter', 'Space'], action: 'Runs the focused action, opens the ⋯ menu, or clears with ×.' },
      { keys: ['Esc'], action: 'Clears the selection, while focus is in the table or the bar (not while typing in a field).' },
    ],
  },
  'button-group': {
    summary:
      'A `div` with `role="group"`; give it an `aria-label` that says what the buttons are for ("Text alignment"). Each button stays its own tab stop. `ButtonGroupSeparator` is a vertical `separator`.',
  },
  'split-button': {
    summary:
      'Two buttons in a `role="group"`: the main action, then an arrow named "More options" (`menuLabel`) that opens a DropdownMenu. `disabled` disables both.',
    keyboard: [
      { keys: ['Enter', 'Space', '↓'], action: 'On the arrow: opens the menu.' },
      { keys: ['↑', '↓'], action: 'Moves between the menu items.' },
      { keys: ['A–Z'], action: 'Jumps to the item whose label starts with the typed letters.' },
      { keys: ['Esc'], action: 'Closes the menu and returns focus to the arrow.' },
    ],
  },
  'action-button': {
    summary:
      'A Button. While the action runs it has `aria-busy` and `aria-disabled`, keeps focus and ignores clicks; on success a polite live region says "Done" (`done` in SatinLabels). The spinner and checkmark are hidden. A failed action goes back to idle silently, so announce the error yourself.',
    keyboard: [{ keys: ['Enter', 'Space'], action: 'Runs `onAction`. Does nothing while busy or done.' }],
  },
  'button-swap': {
    summary:
      'A `button` named by its `aria-label`, which says what it does, includes the visible label and never changes during the swap ("Upgrade for $12 a month"); both labels are `aria-hidden`, so a screen reader reads one stable name. Keyboard focus shows the next label at once, with no motion, and adds the focus ring. Only a fine pointer that hovers swaps on hover, so a tap on a touch screen presses the button without flashing the other label. The default name is `label` alone, so when the swap shows information (a price, terms) put it in `aria-label` too. Under reduced motion the labels crossfade over 150 ms on an ease-out curve, so they overlap only briefly; nothing slides, blurs or scales. In a narrow column the labels wrap instead of being clipped, so a translated label or 200% text still reads in full.',
    keyboard: [
      { keys: ['Tab'], action: 'Focuses the button and shows the next label.' },
      { keys: ['Enter', 'Space'], action: 'Presses it; held Space squeezes it to 0.97.' },
    ],
  },
  'profile-menu': {
    summary:
      'A Radix dropdown menu, as Dropdown: the trigger gets `aria-haspopup="menu"` and `aria-expanded`, the panel is a `menu` (name it with `aria-label`, "Your account"). The person at the top is the menu\'s label, not an item. Workspaces are a `group` named by their header, each one a `menuitem`; the rules between sections are `separator`s. The theme row is a `group` named "Theme" holding two `menuitemradio`s named "Light" and "Dark" with `aria-checked`, so ↑ and ↓ reach them like any row; picking one keeps the menu open. The tips banner is a `group` named "Tips"; its previous, next and close buttons are `menuitem`s too (named "Previous tip", "Next tip", "Hide tips", all in SatinLabels), since a menu takes no Tab stops, and pressing them keeps the menu open. Hiding the tips leaves focus on the menu. Tips that change on their own are not announced; while focus is in the banner the clock stops and a changed tip is read politely. Hovering the banner stops it too, so a tip never changes under the pointer or while it is being read, and under reduced motion tips change only when asked.',
    keyboard: [
      { keys: ['Enter', 'Space', '↓'], action: 'On the trigger: opens the menu and focuses the first item.' },
      { keys: ['↑', '↓'], action: 'Moves through the workspaces, the theme segments, the rows and the tips buttons.' },
      { keys: ['Enter', 'Space'], action: 'Runs the focused row and closes the menu. On a theme segment: picks it and keeps the menu open. On previous or next: shows that tip and keeps the menu open.' },
      { keys: ['Esc'], action: 'Closes the menu and returns focus to the trigger.' },
    ],
  },
  card: {
    summary:
      'With a `title` the card is `role="group"` labelled by it; without one it is a plain `div`. The title is not a heading. The close button is named "Close" (`closeLabel`).',
  },
  'bar-chart': {
    summary:
      'The card is `role="figure"` labelled by its title. The bars are a list named after the title; each bar is a tab stop named "label: value unit", and focusing it shows its tooltip. The axis and grid lines are hidden. With `periods`, the Select in the header is named "Period".',
    keyboard: [{ keys: ['Tab', 'Shift+Tab'], action: 'Moves from bar to bar and shows the focused bar’s value.' }],
  },
  'channel-chart': {
    summary:
      'The card is `role="figure"` labelled by its title. The stacked bar is hidden; the legend is a list named after the title, and each row is a tab stop named "label: value, share%". Focusing a row brings its channel forward. With `periods`, the Select in the header is named "Period".',
    keyboard: [{ keys: ['Tab', 'Shift+Tab'], action: 'Moves from channel to channel in the legend.' }],
  },
  'line-chart': {
    summary:
      'The card is `role="figure"` labelled by its title. The plot is one tab stop, a `role="group"` named "title, 12 points" (`chartPoints` in SatinLabels). Focusing it picks the last point, and a polite live region reads the picked point as "label: value". The line and axes are hidden.',
    keyboard: [
      { keys: ['Tab'], action: 'Focuses the plot and picks the last point.' },
      { keys: ['←', '→'], action: 'Picks the previous or next point; stops at the ends.' },
    ],
  },
  'area-chart': {
    summary:
      'The same as the Line chart: the card is `role="figure"` labelled by its title, and the plot is one tab stop, a `role="group"` named "title, 12 points". Focusing it picks the last point, and a polite live region reads the picked point as "label: value". The line, area and axes are hidden.',
    keyboard: [
      { keys: ['Tab'], action: 'Focuses the plot and picks the last point.' },
      { keys: ['←', '→'], action: 'Picks the previous or next point; stops at the ends.' },
    ],
  },
  'donut-chart': {
    summary:
      'The card is `role="figure"` labelled by its title. The ring is hidden. The legend is a list named after the title; each pill is a tab stop named "label: value, share%". The middle of the ring is a polite live region, so moving to a part reads its value and share.',
    keyboard: [{ keys: ['Tab', 'Shift+Tab'], action: 'Moves from part to part and shows its value in the middle.' }],
  },
  'stat-card': {
    summary:
      'Without `href` the card is a `group` named in words: "Signups, 1,284, up 12% vs last week" (`statName`, with `statUp`, `statDown`, `statFlat`), so the change is heard with the value and colour is never the only signal; on screen the arrow carries the direction. Only a metric where down is good (`good: "down"`) adds ", good" or ", bad": for the rest up is good and the words already say it. That is deliberate, so the common case stays short. A `null` value is read "No data", a loading card "Revenue, Loading" with `aria-busy`, a failed one by its label and the reason ("Revenue Couldn\'t load"). The reason sits in a polite `status` region, so a failure is read out when loading ends; Retry is a button in the tab order, described by the card\'s label, so a row of Retry buttons can be told apart. The visible label, value and Badge are hidden, since the name already says them; a `label` that isn\'t a string, and the reason, are read from where they show, so nothing is said twice. The sparkline\'s drawing is hidden; a sentence sums it up ("Upward trend over 12 points, from 980 to 1,284", `statTrend`). Without `href` the sparkline is one tab stop, a `group` named "Signups, 12 points" (`chartPoints`) and described by that sentence; focusing it picks the last point, and a polite live region reads the picked point as "Week 12: 1,284" (`statPointValue`). With `href` the card is one link with the same name, described by the sentence; the sparkline has no tab stop or tooltip, and the focus ring is drawn around the card. A disabled card\'s link has no `href` and `aria-disabled`. The count-up is hidden from screen readers, which get the final value at once.',
    keyboard: [
      { keys: ['Tab'], action: 'Without `href`: focuses the sparkline and picks its last point, then Retry on a failed card. With `href`: focuses the card\'s link.' },
      { keys: ['←', '→'], action: 'On the sparkline: picks the previous or next point; stops at the ends. The drawing runs left to right in right-to-left pages too, so → is always the next point.' },
      { keys: ['Enter'], action: 'On the card\'s link: opens it. On Retry: runs `onRetry`.' },
    ],
  },
  'funnel-chart': {
    summary:
      'The card is `role="figure"` labelled by its title. The stages are an ordered list named by the title, and each stage is named in words: "Interview: 18, 30% of Screening, 7.5% of Applied, drop-off 42" (`funnelStageName`), with ", big drop-off" after a step that lost at least `dropOffWarning`, so the warning is heard. The drawing of each stage is hidden, since its name says it all. With `onStageSelect` each stage is a `button`; without, a focusable list item. A table with the same numbers (stage, count, from previous, from first, drop-off), captioned by the title, is always in the DOM, visually hidden unless `showTable`, for anyone who reads a table more easily than a list. A loading funnel has `aria-busy` and reads "Loading"; the error is read from a polite `status` region that is in the page before the error comes, so it is announced when loading ends, and Retry is a button in the tab order. The steps under the flow and the tooltip (the count, the share of the first, the drop-off) are hidden from screen readers; the stage\'s name already says more.',
    keyboard: [
      { keys: ['Tab'], action: 'Focuses the funnel at the last stage it was on (the first at start): it is one tab stop.' },
      { keys: ['↓', '↑'], action: 'Moves to the next or previous stage and shows its tooltip; stops at the ends. With Alt, Ctrl or ⌘ held the funnel leaves the key to the browser (Alt+← is Back).' },
      { keys: ['→', '←'], action: 'The same in reading order: → is the next stage, ← the previous (swapped in right-to-left pages).' },
      { keys: ['Home', 'End'], action: 'Jumps to the first or last stage.' },
      { keys: ['Enter', 'Space'], action: 'With `onStageSelect`: selects the focused stage. On Retry: runs `onRetry`.' },
    ],
  },
  heatmap: {
    summary:
      'The cells are a `grid` named by `aria-label` (default "Activity by day", or "Activity by day and hour" for the matrix): seven `row`s of `gridcell`s in reading order, each named in words, "14 updates on Thu, Nov 19" or "3 runs on Mon at 9 AM", so the tint is never the only way to the value. Days outside the range are hidden from screen readers and skipped by the arrows. The calendar\'s month and weekday labels are visual only (each cell says its date); the matrix has real headers, a `columnheader` per hour (the ones not shown are read out) and a `rowheader` per day. The grid is one tab stop, on the latest day at first and then where focus last was. Hover and keyboard focus show one shared tooltip on the cell with the same words, not announced again; the one that moved last owns it, and Escape hides it. The focus ring is the standard 2px action/focus-ring outline, 1px off the cell. The legend ("Less … More") is hidden from screen readers. Moving focus scrolls the calendar just enough to show the cell. With `shape="dot"` the dot sits inside the full-size cell, which keeps the role, the name and the focus ring, so the target doesn\'t shrink with the value. With `lens` the magnifier is a copy of the marks only, `aria-hidden` and without pointer events, roles, names or tab stops; it follows the tooltip\'s rules (whichever moved last, Escape and leaving hide it) and goes when the grid scrolls. Only the lens moves: it fades up 4px over 150 ms and glides 120 ms between cells, transform and opacity only, and under reduced motion it appears and moves at once.',
    keyboard: [
      { keys: ['Tab'], action: 'Focuses the grid on the latest day (or the cell focused last) and shows its tooltip.' },
      { keys: ['←', '→'], action: 'Calendar: the same weekday a week earlier or later. Matrix: the previous or next column. Swapped in right-to-left pages; stops at the edges.' },
      { keys: ['↑', '↓'], action: 'Calendar: the day before or after. Matrix: the row above or below. Stops at the edges.' },
      { keys: ['Home', 'End'], action: 'The first or last cell in the row; with Ctrl (⌘ on a Mac), the first or last cell of the grid.' },
      { keys: ['Esc'], action: 'Hides the tooltip.' },
    ],
  },
  checkbox: {
    summary:
      'A Radix checkbox: a `button` with `role="checkbox"` and `aria-checked` (`mixed` when indeterminate). `label` names it with `aria-labelledby` and `description` adds `aria-describedby`; without a label, pass `aria-label`. Inside a `form` it also renders a hidden input, so the value submits.',
    keyboard: [{ keys: ['Space'], action: 'Checks or unchecks the box. Enter does nothing, as WAI-ARIA asks.' }],
  },
  chip: {
    summary:
      'Without `onRemove` the chip is a native `button`. With `onRemove` it is a `span` holding a remove button named "Remove <label>" (`removeLabel`), and only that button takes focus. The dot is hidden, and the tone is colour only. With `selected` the chip sets `aria-pressed`, or `aria-checked` when you give it `role="radio"` or `"menuitemradio"`; with `aria-haspopup` it sets neither, since the menu holds the choice. Left undefined, it sets no state. On the `onRemove` span, `selected` is only the look. As a filter, put `role="radio"` chips in a `radiogroup` with a label and one tab stop (the selected chip).',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'Activates the chip, or removes it from the remove button. In a filter row, picks the focused chip.' },
      { keys: ['←', '→', '↑', '↓'], action: 'In a filter row (your code, see "As a filter"): moves focus to the previous or next chip; Left and Right follow the reading direction.' },
      { keys: ['Home', 'End'], action: 'In a filter row: moves focus to the first or last chip.' },
    ],
  },
  'code-block': {
    summary:
      'The code is a `pre` with `role="region"`, named "<filename> code" (or "Code"), and a tab stop, so keyboard users can scroll long lines. Line numbers are hidden. In a diff, added and removed lines say "added" or "removed" to screen readers. The Copy button’s label is a polite live region that says "Copied" for 1.5 s.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves to the Copy button, then to the code.' },
      { keys: ['←', '→'], action: 'Scrolls long lines while the code has focus.' },
    ],
  },
  'color-picker': {
    summary:
      'The trigger is a Button named by the label and the colour, the swatch\'s name or the hex ("Tag colour: Blue", "Workspace accent: #1F6FEB99"); its swatch is hidden. It opens a Popover, a `dialog` named by its title (the label), and focus moves to the checked swatch, or to the saturation and brightness area when no swatch matches the colour; closing returns it to the trigger. The swatches are a `radiogroup` named "Recent" (its visible header, hidden from the reader so it is not read twice) with one tab stop: each is a `radio` named by its colour\'s name (curated names, never the hex alone), `aria-checked` on the picked one; its check is a glyph in black or white by the colour\'s luminance, separate from the 2px focus ring 2px off. A colour no swatch matches checks none. Each swatch keeps an inner border/strong ring, so white, black and colours near the surface stay visible in both themes. The saturation and brightness area is one `slider` named "Saturation and brightness", its value read as "Saturation 64%, brightness 80%". Hue ("210 degrees") and Opacity ("80%") are Radix sliders with Slider\'s thumb and focus ring. The area and the tracks run left to right in right-to-left pages too (`dir="ltr"`), as colour spaces do; the swatch grid follows the reading direction. The value row\'s format Select is a `combobox` named "Colour format" (Select\'s listbox, the current format checked). Its fields are one `group` of text fields, each named: "Hex colour" (six digits, no `#`), "CSS colour", or three number fields (`inputmode="numeric"`) named "Red", "Green", "Blue", or "Hue degrees", "Saturation" and "Lightness" or "Brightness"; with `alpha`, "Opacity percent" last, its `%` a visible suffix. Copy is an icon button named "Copy color" at the end of the Hex or CSS field (after the third channel for RGB, HSL and HSB); a visually hidden polite live region says "Copied", or that the clipboard refused, and its check or warning icon is hidden from the reader. Text the hex or CSS field can\'t read sets `aria-invalid` and describes the field with the message under the row. Nothing is announced: every change is read from the focused control\'s own value. Nothing in the picker moves by animation (the thumb follows the pointer) but the area\'s magnifying lens, which shows on hover, through a drag and on arrow keys from keyboard focus: it is decoration, `aria-hidden`, never takes the pointer and announces nothing, and under reduced motion it appears and moves at once, with no fade or glide. A second copy is announced again (the live region clears, then says "Copied"). The popover\'s entrance is Popover\'s, cut under reduced motion. Colour alone never carries meaning here: every colour has a name or a hex.',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'On the trigger: opens the picker. On a swatch: picks it. On the format Select: opens the formats, which the arrows move through and Enter picks. On Copy: copies the colour in the shown format.' },
      { keys: ['Tab'], action: 'Moves through the area, Hue, Opacity, the format Select, the value fields, Copy, the % field, the swatches (one stop) and Close.' },
      { keys: ['←', '→', '↑', '↓'], action: 'In the swatches: moves and picks; Left and Right follow the reading direction, Up and Down move a row. In the area: Left and Right change saturation, Up and Down brightness, 1% a press.' },
      { keys: ['Shift', '←', '→', '↑', '↓'], action: 'In the area: 10% a press.' },
      { keys: ['Home', 'End'], action: 'In the swatches: the first or the last. On Hue and Opacity: the ends.' },
      { keys: ['↑', '↓'], action: 'In a number field: steps by 1 and applies, within its range.' },
      { keys: ['Shift', '↑', '↓'], action: 'In a number field: steps by 10.' },
      { keys: ['Enter'], action: 'In the hex or CSS field: applies a short hex or rgb(); something it can\'t read is marked invalid. In a number field: applies it, clamped to its range.' },
      { keys: ['Esc'], action: 'In a value field mid-edit: puts back the colour from when the edit began, without a commit, and keeps the picker open. In the format list: closes it. On the area: hides the lens. Elsewhere: closes the picker.' },
    ],
  },
  combobox: {
    summary:
      'The field is a `button` with `aria-haspopup="listbox"` and `aria-expanded`, named by `label` and described by the hint or error (`aria-describedby`, `aria-invalid`); it reads out the picks or the placeholder. Opening it moves focus to the search input, a `combobox` that points at the highlighted option with `aria-activedescendant`. The list is a `listbox` (`aria-multiselectable` with `multiple`) of options with `aria-selected`; titled groups are `group`s named by their headers, and the list is `aria-busy` while `loading`. Each chip has a "Remove <label>" button; Clear gives focus back to the field. With `creatable`, the Create row is the list’s last option, named by the `createOption` label ("Create “Figma”"); while `onCreate` waits it is `aria-busy` and `aria-disabled`, and a failure is said once from a status region and stays under the row.',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'On the field: opens the list and focuses the search.' },
      { keys: ['A–Z'], action: 'In the search: filters the options by label and description.' },
      { keys: ['↑', '↓'], action: 'Moves the highlight, wrapping at the ends.' },
      { keys: ['Enter'], action: 'Picks the highlighted option; a single pick closes the list. On the Create row, makes the option and picks it (again after a failure).' },
      { keys: ['Tab'], action: 'With `footer`, moves to Cancel and Apply.' },
      { keys: ['Esc'], action: 'Closes the list, drops picks waiting for Apply and returns focus to the field.' },
    ],
  },
  'command-menu': {
    summary:
      'A Radix dialog titled "Command menu" for screen readers. The search input is a `combobox` named "Search commands" that points at the highlighted row with `aria-activedescendant`; the rows are options in a `listbox` named "Commands", grouped under their headings. The key hints in the footer are hidden.',
    keyboard: [
      { keys: ['⌘K', 'Ctrl+K'], action: 'Opens or closes the menu from anywhere on the page, unless `hotkey` is off.' },
      { keys: ['↑', '↓'], action: 'Moves the highlight, wrapping at the ends.' },
      { keys: ['Enter'], action: 'Runs the highlighted command and closes the menu.' },
      { keys: ['Tab', 'Shift+Tab'], action: 'Keep focus inside the menu while it is modal (the default).' },
      { keys: ['Esc'], action: 'Closes the menu and returns focus to where it was.' },
    ],
  },
  'cookie-consent': {
    summary:
      'A `section` named "Cookie consent" (`aria-label` overrides it), so it is a region landmark. It is not a modal and not a live region: focus stays where it was and the page stays usable. The answers are native buttons.',
  },
  dialog: {
    summary:
      'A Radix dialog: `role="dialog"`, or `role="alertdialog"` when destructive, labelled by `title` and described by `description`. The title is required. Opening it moves focus into the dialog; while it is modal (the default) the rest of the page is hidden from screen readers and can’t be reached. Closing returns focus to the trigger. The close button is named "Close". A `DialogAlert` is `role="alert"` for errors and warnings and `role="status"` otherwise.',
    keyboard: [
      { keys: ['Tab', 'Shift+Tab'], action: 'Moves focus through the dialog, staying inside it while it is modal.' },
      { keys: ['Esc'], action: 'Closes the dialog and returns focus to the trigger.' },
    ],
  },
  dot: {
    summary:
      'Without `label` the dot is hidden from screen readers; pair it with visible text. With `label` it is `role="img"` named by it ("Running").',
  },
  dropdown: {
    summary:
      'A Radix dropdown menu. The trigger gets `aria-haspopup="menu"` and `aria-expanded`; the panel is a `menu` (named by `aria-label` when the trigger text isn’t enough) and each row a `menuitem`. A `selected` row adds "(selected)" for screen readers. A `shortcut` is only shown and hidden from screen readers; binding the keys is up to the app. While open and modal (the default), the rest of the page can’t be reached. A submenu row is a `menuitem` with `aria-haspopup="menu"` and `aria-expanded`, and its panel another `menu`; on the way to it the pointer has a safe triangle, so cutting across other rows doesn’t close it. Checkbox rows are `menuitemcheckbox` and radio rows `menuitemradio`, each with `aria-checked` (`mixed` when indeterminate); their checkbox and check are hidden. A group with a header is a `group` named by it ("Show columns"). Right to left, read from the trigger or `dir`, the arrows that open and close submenus swap and submenus open on the left.',
    keyboard: [
      { keys: ['Enter', 'Space', '↓'], action: 'On the trigger: opens the menu and focuses the first item.' },
      { keys: ['↑', '↓'], action: 'Moves between items, skipping disabled ones.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or last item.' },
      { keys: ['A–Z'], action: 'Moves to the next item whose label starts with the typed letters.' },
      { keys: ['Enter', 'Space'], action: 'Runs the focused item and closes the menu. On a checkbox row: toggles it and keeps the menu open. On a radio row: selects it and closes the menu.' },
      { keys: ['→', 'Enter', 'Space'], action: 'On a submenu row: opens the submenu and focuses its first item (← right to left).' },
      { keys: ['←'], action: 'In a submenu: closes it and returns focus to its row (→ right to left).' },
      { keys: ['Esc'], action: 'Closes the menu, submenus included, and returns focus to the trigger.' },
    ],
  },
  'context-menu': {
    summary:
      'A Radix context menu on the `trigger`, opened by the `contextmenu` event: right-click, a long press, or Shift+F10 and the menu key when the trigger has focus, so make the trigger focusable. The panel is a `menu` of `menuitem` rows; a submenu row has `aria-haspopup="menu"`. Shortcuts are only shown. Keyboard and screen-reader users can’t always reach a context menu, so put the same actions somewhere else too.',
    keyboard: [
      { keys: ['Shift+F10'], action: 'On the focused trigger: opens the menu, where the browser fires `contextmenu`.' },
      { keys: ['↑', '↓'], action: 'Moves between items.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or last item.' },
      { keys: ['A–Z'], action: 'Moves to the next item whose label starts with the typed letters.' },
      { keys: ['Enter', 'Space'], action: 'Runs the focused item, or opens its submenu.' },
      { keys: ['→'], action: 'Opens the submenu of the focused row.' },
      { keys: ['←'], action: 'Closes the submenu and goes back to its row.' },
      { keys: ['Esc'], action: 'Closes the menu.' },
    ],
  },
  'events-card': {
    summary:
      'The card is a `group` named by its title ("Coming up"). The days are a list; each day\'s date is a `<time dateTime="2026-12-11">` whose visible number, month and weekday are hidden and replaced by the date in full, "Friday, December 11" (`eventsCardDay`), with ", today" on today, which also carries `aria-current="date"`; the red dot is decorative. That full date names the day\'s own list of events, so moving into it announces the day. An event\'s time is a `<time>` too. With `href` or `onClick` the event\'s title is a link or a button stretched over the row, named by the title and described by its time; `meta` stays its own control on top. Rows without either are plain list items and no tab stop. A `venue` mark (after the title, outside its link or button, so the name stays the title) next to a `location` is an image named by the venue ("Google Meet", "In person"); without a location the venue\'s name is written out after the time and the mark is hidden. When the days overflow `maxHeight` and hold nothing focusable, their scroller becomes a tab stop with an inset focus ring, so the keyboard can scroll it; the bottom fade is decorative. The previous and next buttons are named "Previous events" and "Next events" (SatinLabels) and are `disabled` without a handler or with `previousDisabled` / `nextDisabled`. The featured row\'s picture is hidden; its action is an ordinary button, and with `onDismiss` a close button named "Dismiss" (`dismissLabel`) follows it. Removing the row is up to you, from `onDismiss`. An event with `details` is a button named by its title, with `aria-haspopup="dialog"` and `aria-expanded`; its popover is a non-modal dialog named by the event\'s title (the tone\'s bar is hidden). Opening it by click or key moves focus to its close button, named "Close"; opened with `defaultDetailsOpen` it leaves focus where it is. The date and time are `<time>` elements, the venue\'s mark is hidden next to its written name (the title carries no mark, so the dialog\'s name stays the title), the faces and their reply badges are hidden next to the full names, each reply read after the name as visually hidden text ("Rajesh Kumar, Accepted", `eventsCardAccepted`, `eventsCardDeclined`, `eventsCardTentative`, `eventsCardPending`), so colour and glyph are never the only signal, and the attendees are a list named by their heading ("Attendees · 7"); the rest are one button after it, named by the count and their names ("+4 more: Tomás Herrera, Grace Okafor, …"), its faces hidden, its tooltip listing the names on hover and keyboard focus. Open in calendar, Join and Directions are links; Join and Directions open in a new tab. Escape, a press outside and the close button close it, and focus returns to the row\'s button.',
    keyboard: [
      { keys: ['Tab', 'Shift+Tab'], action: 'Moves through previous, next, the featured row\'s action and close button, and each interactive event, in reading order; in an open event popover, through its close button, Open in calendar, Join or Directions, the note\'s Show more and the "+N more" button.' },
      { keys: ['Enter', 'Space'], action: 'On an event with details: opens or closes its popover.' },
      { keys: ['Esc'], action: 'In an event popover: closes it and returns focus to the event.' },
      { keys: ['ArrowUp', 'ArrowDown'], action: 'On the focused days, when they overflow with nothing focusable in them: scrolls them.' },
      { keys: ['Enter'], action: 'On an event: follows its link or runs its `onClick`.' },
      { keys: ['Enter', 'Space'], action: 'On previous or next: runs `onPrevious` or `onNext`.' },
    ],
  },
  'empty-state': {
    summary:
      'A plain `div` with no role. The icon is hidden. The title is a paragraph, not a heading, so add a heading around it if the page outline needs one. `actions` are your own buttons or links.',
  },
  'file-upload': {
    summary:
      'Dropping files works by pointer only; Browse files is a native button that opens the file picker, described by `description`, so keyboard users get the same path. The rows are lists named "Files" and "Attached files". An uploading row has a Progress named "Uploading <name>" and a "Cancel <name>" button; an error row is `role="alert"`, so it is read out when it appears, with a "Remove <name>" button. Rejected files are only reported to `onFilesRejected`; show them as error rows so they are announced.',
    keyboard: [{ keys: ['Enter', 'Space'], action: 'On Browse files: opens the file picker.' }],
  },
  form: {
    summary:
      'A native `form` with `noValidate` on by default, so your own messages replace the browser’s. After a submit, when errors appear, focus moves to the first control with `aria-invalid="true"`, so keyboard and screen-reader users land on what needs fixing. Messages from `errors` reach each field by `name`. `disabled` wraps the fields in a native `fieldset`, which disables every control inside. `FormSection` is a `section` labelled by its `h3` title.',
  },
  'field-group': {
    summary:
      'A native `fieldset`: the `legend` names the whole group for screen readers, and `disabled` reaches every control in it. The description and the error are linked with `aria-describedby`. The required mark is hidden, so set `required` on the controls too. After a submit with errors, Form focuses the first control of an invalid group, in document order with the other fields.',
  },
  'form-field': {
    summary:
      'The `label` points at the control by id (`htmlFor`, generated when left out). Input, Textarea and Select inside pick up the id, `name`, `aria-describedby` (the description, or the error in its place), `aria-invalid`, `disabled` and `required`; other controls read them with `useFormField()`. The error is not a live region; it is read when the control is focused. The required mark is hidden.',
  },
  input: {
    summary:
      'A native `input`. `label` renders a `label` pointing at it; the hint, or the error in its place, is linked with `aria-describedby`, and an error sets `aria-invalid`. Without a label, pass `aria-label`. The leading icon is hidden; the trailing slot is not, so a button there needs its own name. Inside a FormField, the field supplies all of this.',
  },
  'input-group': {
    summary:
      'A `div` with `role="group"` around the parts. Give it an `aria-label`, or wrap it in a FormField whose label names the field inside. Each Input, Select and Button keeps its own name and tab stop; an `InputGroupAddon` is plain text.',
  },
  'password-input': {
    summary:
      'An Input of type password. The show and hide button is named "Show password" or "Hide password" and has `aria-pressed`; it keeps focus and the caret where they are. `autoComplete` is `current-password` by default; pass `new-password` on sign-up so password managers suggest one.',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'On the button: shows or hides the password.' },
    ],
  },
  'password-strength': {
    summary:
      'A PasswordInput described (`aria-describedby`) by its requirements: a list named "Password requirements", where each row says "Met" or "Not met" after its label, so the state isn\'t carried by the icon or colour alone. The bar is a `progressbar` named "Password strength" whose `aria-valuetext` reads "3 of 4 requirements met"; its pills are hidden. Typing announces nothing; meeting the last requirement is announced once, politely ("All requirements met"). The "Generate password" button, after the list, keeps focus and the caret in the field on a click, and shows the new password rather than announcing it. Disabled turns off both buttons.',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'On Generate: fills the field with a new password and shows it. On the eye button: shows or hides the password.' },
    ],
  },
  'date-picker': {
    summary:
      'Both pickers are a `button` named by `label` and described by the hint or error (`aria-describedby`, `aria-invalid`); it opens the Calendar in a popover and moves focus into it. Each month is a `grid` labelled by its title, and the grid is one tab stop. Each day is a `button` named by its full date; picked days have `aria-selected` and today `aria-current="date"`. Days that can\'t be picked (outside `min`/`max`, or `isDisabled`) have `aria-disabled` rather than `disabled`, so the arrow keys still reach them and a reason drawn with `renderDay` is heard and seen; Enter and clicks do nothing there. The arrows are named "Previous month" and "Next month", and the year Select "Year". Presets come before the calendar as a `listbox` named "Presets", one tab stop; each preset is an `option` named by its label, the one matching the value `aria-selected`, one outside `min` and `max` (or, in DatePicker, on a day `isDisabled` rules out) `aria-disabled`. Picking a preset moves the calendar to its month.',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'On the field: opens the calendar. On a day: picks it; a range takes its start, then its end.' },
      { keys: ['←', '→'], action: 'Moves a day back or forward, turning the month when needed.' },
      { keys: ['↑', '↓'], action: 'Moves a week back or forward.' },
      { keys: ['Page Up', 'Page Down'], action: 'Moves a month back or forward.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or the last day of the week (from the locale, or `weekStartsOn`). In the presets: to the first or the last preset.' },
      { keys: ['↑', '↓'], action: 'In the presets: moves to the previous or the next preset without picking it (← and → too, where the list runs in a row).' },
      { keys: ['Enter', 'Space'], action: 'On a preset: picks it. DatePicker closes; a range picker shows the range and waits for Apply.' },
      { keys: ['Tab', 'Shift+Tab'], action: 'Moves between the presets, the arrows, the year, the days and, in a range, Cancel and Apply.' },
      { keys: ['Esc'], action: 'Closes the calendar and returns focus to the field; a range not yet applied is dropped.' },
    ],
  },
  'input-otp': {
    summary:
      'One real `input` over the cells, with `autocomplete="one-time-code"` and a numeric keyboard for digits, so screen readers hear one text box and paste and SMS autofill work. Name it with `label` or `aria-label`. The cells, dashes and caret are hidden. The cell taking the next character shows the focus; a full field shows it on its last cell only when the keyboard tabs into it, so filling in the code doesn’t leave a ring behind. The message under the cells is a polite live region, so a hint changing to "Checking…", success or an error is read out; an error also sets `aria-invalid`. The resend countdown is plain text, so it isn’t read out every second; when it ends it becomes a "Resend code" button. A suggested code is announced once ("Code 428 193 received") and is a button right after the field, named "Use code 428 193 From Messages"; choosing it fills the field and leaves the focus there.',
    keyboard: [
      { keys: ['Backspace'], action: 'Deletes the last character. The caret always stays at the end.' },
      { keys: ['Tab'], action: 'From the field, moves to the suggested code, then to Resend code once it’s open.' },
      { keys: ['Esc'], action: 'Puts the suggested code away until a different one arrives.' },
    ],
  },
  'number-input': {
    summary:
      'The `input` has `role="spinbutton"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and `aria-valuetext` from `formatValue`, named by `label` or `aria-label`. The − and + buttons are named "Decrease" and "Increase", point at the input with `aria-controls` and are left out of the tab order, since the keys do the same.',
    keyboard: [
      { keys: ['↑', '↓'], action: 'Steps up or down by `step`.' },
      { keys: ['Page Up', 'Page Down'], action: 'Steps ten times.' },
      { keys: ['Home', 'End'], action: 'Jumps to `min` or `max`, when set.' },
      { keys: ['Enter'], action: 'Clamps a typed value, snaps it to `step` and commits it.' },
      { keys: ['Esc'], action: 'Drops what was typed and puts the last value back.' },
    ],
  },
  'kanban-board': {
    summary:
      'Each column\'s cards are a list named after the column and its count ("Negotiation, 3 of 3 cards"; past the limit, "5 cards, over the limit of 4"), `more` included. Every card is a focusable list item named by `getItemLabel`, described as a "draggable card" by its status, the word "stale" when it is, and how to move it from the keyboard. A card\'s `fields` are a description list: each value has its label for screen readers ("Close date", "Owner"), shown to the eye by its icon. A stale card\'s age has its own glyph, a clock with an alert, not only the amber. Moves are read out from a polite `status` region: "Picked up Northwind Labs. Lead, position 1 of 4.", each step, then "Moved Northwind Labs to Qualified, position 6 of 6" or "Move cancelled. Northwind Labs is back in Lead…"; the same words twice are read again. A column `canMove` refuses dims its cards from the moment a card lifts (opacity 0.5, an inactive state, not the only cue): entering it reads "Can\'t move Northwind Labs to Discovery: Set a next step first", the reason shows under the card, and a drop there puts the card back and reads it again. In the ⋯ menu a refused column stays a live item with its reason under it, so the keyboard reaches the reason too. While `confirmMove` waits, the card shows at its new place at 0.6 opacity, an inactive state, with `aria-busy`; it takes no presses or keys, and when the answer comes focus goes back to it. A card whose `changed` key changes lights up once (opacity only, not under reduced motion) and "Northwind Labs was updated" is read out. Dragging has a single-pointer alternative (WCAG 2.5.7): a card\'s ⋯ menu moves it to another column, or up and down. The Undo toast is read out like any toast. Every word is in SatinLabels (`kanbanBoardLabels`). Give the board an `aria-label` to make it a named region.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through the cards and the buttons in them, column by column.' },
      { keys: ['↑', '↓', '←', '→'], action: 'Moves focus to the card above or below, or to the nearest card in the next column; mirrored right to left.' },
      { keys: ['Home', 'End'], action: 'Moves focus to the first or last card in the column.' },
      { keys: ['Space'], action: 'Picks up the focused card, and drops it where it is. Over a column it can\'t go to, the card stays up and the reason is read again.' },
      { keys: ['↑', '↓'], action: 'With a card picked up: moves it one place up or down in its column.' },
      { keys: ['←', '→'], action: 'With a card picked up: moves it to the previous or next column (collapsed ones are skipped); mirrored right to left.' },
      { keys: ['Home', 'End'], action: 'With a card picked up: moves it to the top or bottom of its column.' },
      { keys: ['Esc'], action: 'Puts a picked-up card back where it was, also during a pointer drag.' },
    ],
  },
  kbd: {
    summary:
      'A native `kbd` element, read as its text; screen readers may say symbols such as ⌘ in different ways. `KbdArrowUp`, `KbdArrowDown`, `KbdArrowLeft`, `KbdArrowRight` and `KbdReturn` are hidden glyphs with no text, so add words for screen readers next to them, or hide the hint when the same help is spoken elsewhere.',
  },
  link: {
    summary:
      'A native `a`; `asChild` puts the styles on your router’s link. An external link adds a hidden arrow and "(opens in a new tab)" for screen readers, and `rel="noopener noreferrer"`.',
    keyboard: [{ keys: ['Enter'], action: 'Follows the link.' }],
  },
  list: {
    summary:
      'A `ul` with `role="list"`, so the list survives `list-style: none`; give it an `aria-label` when no heading names it. In an interactive row the title is the `a` or `button`, stretched over the row: one tab stop named by the title. A selected link has `aria-current="page"`, a selected button `aria-pressed`. `actions` stay their own tab stops, and the icon tile is hidden.',
  },
  pagination: {
    summary:
      'A `nav` named "Pagination" (`aria-label` overrides it) around a list. Pages are named "Page 3"; the current one has `aria-current="page"`. Previous and Next are disabled at the ends and named when icon-only. The compact "Page 5 of 12" is a polite live region. The ellipsis is hidden. With `getHref` the pages are links, otherwise buttons.',
  },
  popover: {
    summary:
      'A Radix popover: the trigger gets `aria-haspopup="dialog"`, `aria-expanded` and `aria-controls`; the panel is `role="dialog"` labelled by the title. It is not modal: opening moves focus into the panel, Tab can leave it, and focus leaving closes it. The close button is named "Close".',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'On the trigger: opens or closes the popover.' },
      { keys: ['Tab', 'Shift+Tab'], action: 'Moves through the panel; leaving it closes the popover.' },
      { keys: ['Esc'], action: 'Closes the popover and returns focus to the trigger.' },
    ],
  },
  'hover-card': {
    summary:
      'A Radix hover card. It opens when the trigger is hovered or focused, after `openDelay`, and closes after `closeDelay`. The card is not in the tab order and is not linked to the trigger, so keyboard and screen-reader users don’t reach what is inside: keep it to extra context the page works without.',
    keyboard: [
      { keys: ['Tab'], action: 'Focusing the trigger opens the card after `openDelay`; moving on closes it.' },
      { keys: ['Esc'], action: 'Closes the card.' },
    ],
  },
  progress: {
    summary:
      'A `div` with `role="progressbar"`, named by `label` (or `aria-label`), with `aria-valuemin`, `aria-valuemax` and `aria-valuetext` from `formatValue`. `aria-valuenow` is set only while the amount is known, so a bar without `value` reads as indeterminate. The percentage text is hidden, since `aria-valuetext` says it. Progress is not a live region; announce the end of a long task yourself.',
  },
  'relative-time': {
    summary:
      'A native `time` element with a machine-readable `dateTime`. The short text ("5 min ago") is `aria-hidden`; screen readers hear the full date and time from a visually hidden span instead ("Monday, November 16, 2026 at 9:40 AM"), which doesn’t change while the page is open. It isn’t a live region: a tick that changes the short text announces nothing.',
  },
  radio: {
    summary:
      'A Radix radio group: `RadioGroup` is a `radiogroup` (name it with `aria-label` or `aria-labelledby`, or put it in a FieldGroup), each Radio a `button` with `role="radio"` and `aria-checked`. `label` names a Radio with `aria-labelledby` and `description` adds `aria-describedby`. The group is one tab stop. Inside a `form` it also renders hidden inputs, so the value submits.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves into the group, onto the checked radio (or the first), and out again.' },
      { keys: ['↑', '↓', '←', '→'], action: 'Moves to the previous or next radio and checks it, wrapping at the ends.' },
      { keys: ['Space'], action: 'Checks the focused radio. Enter does nothing, as WAI-ARIA asks.' },
    ],
  },
  'search-bar': {
    summary:
      'A native `input` of type search (`searchbox`) named "Search" (`searchField` in SatinLabels) unless you pass `aria-label` ("Search docs"); the icon and keycaps are hidden. In the panel the input is a `combobox` that controls the results `listbox`; the highlighted row is its `aria-activedescendant`, so focus stays in the field.',
    keyboard: [
      { keys: ['⌘K', 'Ctrl+K'], action: 'Focuses the field and selects its text, from anywhere on the page, unless `hotkey` is off.' },
      { keys: ['↑', '↓'], action: 'Panel: moves the highlight through the results, wrapping at the ends.' },
      { keys: ['Enter'], action: 'Panel: opens the highlighted result (its `onSelect`).' },
      { keys: ['Esc'], action: 'Clears the field when it has text.' },
    ],
  },
  'segmented-control': {
    summary:
      'A single-select Radix toggle group: the track is a `group` (name it with `aria-label`, "View") and each segment a `button` with `role="radio"` and `aria-checked`. The group is one tab stop. Pressing the selected segment again keeps it selected. An icon-only segment needs an `aria-label`. The sliding pill is hidden.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves into the control, onto the selected segment, and out again.' },
      { keys: ['←', '→', '↑', '↓'], action: 'Moves focus to the previous or next segment, wrapping at the ends. It doesn’t select.' },
      { keys: ['Home', 'End'], action: 'Moves focus to the first or last segment.' },
      { keys: ['Enter', 'Space'], action: 'Selects the focused segment.' },
    ],
  },
  select: {
    summary:
      'A Radix select. The trigger is a `button` with `role="combobox"`, `aria-expanded` and `aria-controls`, named by `label` (or `aria-label`) and described by the hint or error (`aria-describedby`, `aria-invalid`). The list is a `listbox` of options, with group labels; the current one shows a check and adds "(selected)" for screen readers. Closing returns focus to the trigger. Inside a `form`, a hidden native `select` carries the value.',
    keyboard: [
      { keys: ['Enter', 'Space', '↑', '↓'], action: 'On the trigger: opens the list on the current option.' },
      { keys: ['A–Z'], action: 'On the closed trigger: picks the next option whose label starts with the typed letters. In the list: moves to it.' },
      { keys: ['↑', '↓'], action: 'Moves between options.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or last option.' },
      { keys: ['Enter', 'Space'], action: 'Picks the focused option and closes the list.' },
      { keys: ['Esc'], action: 'Closes the list without picking.' },
    ],
  },
  'tile': {
    summary:
      'A plain `div` with no role: put the cards in a list (`ul`, a `li` each) and give the list a heading, so a screen reader hears how many there are. The icon box is hidden. With `href` the card is one link, with `onClick` one `button`; either is named by its title alone and described (`aria-describedby`) by the badge and the description, so it reads "Changelog feed" and not the whole card. The focus ring goes around the whole card. Don\'t put a button or a link inside a card that is one.',
    keyboard: [
      { keys: ['Tab'], action: 'With `href` or `onClick`: moves onto the card and on to the next one.' },
      { keys: ['Enter'], action: 'With `href`: follows the link. With `onClick`: runs it.' },
      { keys: ['Space'], action: 'With `onClick`: runs it.' },
    ],
  },
  'selectable-radio': {
    summary:
      'Each card is a Radix radio: a `button` with `role="radio"` and `aria-checked`, labelled by its title and described by its description. The icon tile is hidden. Put the cards in a `RadioGroup` and name the group.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves into the group, onto the checked card (or the first), and out again.' },
      { keys: ['↑', '↓', '←', '→'], action: 'Moves to the previous or next card and checks it, wrapping at the ends.' },
      { keys: ['Space'], action: 'Checks the focused card.' },
    ],
  },
  'selectable-checkbox': {
    summary:
      'A Checkbox (`role="checkbox"`, `aria-checked`) inside a card that is its `label`, so the whole card toggles it. The box is labelled by the card’s title and described by its description. The icon tile is hidden. For one legend over several cards, put them in a FieldGroup.',
    keyboard: [{ keys: ['Space'], action: 'Checks or unchecks the focused card.' }],
  },
  separator: {
    summary:
      'Decorative by default: `role="none"`, so screen readers skip it. With `decorative={false}` it is `role="separator"` with `aria-orientation`. A `label` is plain text either way and is read.',
  },
  sheet: {
    summary:
      'A Radix dialog that slides in from an edge: `role="dialog"` labelled by `title` and described by `description`. The title is required. Opening it moves focus in; while modal (the default) the rest of the page is hidden from screen readers and can’t be reached; closing returns focus to the trigger. The close button and the bottom sheet’s handle are both buttons named "Close".',
    keyboard: [
      { keys: ['Tab', 'Shift+Tab'], action: 'Moves focus through the sheet, staying inside it while it is modal.' },
      { keys: ['Esc'], action: 'Closes the sheet and returns focus to the trigger.' },
    ],
  },
  sidebar: {
    summary:
      '`Sidebar` is a `nav` landmark; name it with `aria-label` when the page has more than one. Items are links; the current page has `aria-current="page"`. A disabled item gets `aria-disabled`, loses its `href` and leaves the tab order. An `iconOnly` item is named by its label (and count) and shows it in a tooltip. Group and sub-group headers are buttons with `aria-expanded` and `aria-controls`; a folded group’s rows are hidden from the tab order and screen readers.',
    keyboard: [
      { keys: ['Tab', 'Shift+Tab'], action: 'Moves through the items and headers, skipping folded rows.' },
      { keys: ['Enter'], action: 'Follows the focused item.' },
      { keys: ['Enter', 'Space'], action: 'On a group or sub-group header: opens or folds it.' },
    ],
  },
  skeleton: {
    summary: 'Every block is `aria-hidden`, so screen readers skip it. Put `aria-busy="true"` on the region that is loading and take it off when the content arrives.',
  },
  slider: {
    summary:
      'A Radix slider with a `slider` role per thumb, `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext` from `formatValue`. One thumb is named by `label` (or `aria-label`); a range’s thumbs are named "From" and "To". The readout and the tooltip are hidden, since the thumbs say the value. The `inputs` are named "Value", or "From" and "To". Inside a `form`, hidden inputs carry the value.',
    keyboard: [
      { keys: ['←', '→', '↑', '↓'], action: 'Moves the focused thumb one `step`.' },
      { keys: ['Page Up', 'Page Down'], action: 'Moves it ten steps; Shift with an arrow does the same.' },
      { keys: ['Home', 'End'], action: 'Moves it to `min` or `max`.' },
      { keys: ['Enter'], action: 'In an input: clamps the typed value, snaps it to `step` and commits it.' },
      { keys: ['Esc'], action: 'In an input: puts the current value back.' },
    ],
  },
  spinner: {
    summary:
      'On its own it is `role="status"` named "Loading" (or `label`). With `label={null}` it is hidden from screen readers, for a spinner inside something that already says it is busy, such as a loading Button.',
  },
  switch: {
    summary:
      'A Radix switch: a `button` with `role="switch"` and `aria-checked`. `label` names it with `aria-labelledby` and `description` adds `aria-describedby`; without a label, pass `aria-label`. Inside a `form` it also renders a hidden input, so the value submits.',
    keyboard: [{ keys: ['Space', 'Enter'], action: 'Turns the switch on or off.' }],
  },
  table: {
    summary:
      'A native `table` named by `label`, with `scope="col"` headers. A sortable header holds a `button` and sets `aria-sort`. With `selectable`, the header checkbox is named "Select all rows" and is `mixed` while some are picked; each row’s checkbox is named "Select row 3", or "Select <name>" with `rowLabel`, which stays right after sorting. With `overflow="scroll"` the table sits in a focusable `region` named "<label>, scrolls sideways", so keyboard users can scroll it; the fade and the scrollbar are hidden.',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'On a sortable header: sorts ascending, then descending, then not at all.' },
      { keys: ['Space'], action: 'On a checkbox: selects or clears the row, or every row.' },
      { keys: ['←', '→'], action: 'Scrolls a scrolling table sideways while its region has focus.' },
    ],
  },
  tabs: {
    summary:
      'Built on Radix Tabs: a `tablist` (named by `aria-label`) of `tab` buttons with `aria-selected`; each `TabsContent` is a `tabpanel` labelled by its tab and focusable. Without panels the tabs drop `aria-controls`. Moving onto a tab selects it. The sliding indicator is hidden.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves into the tab list onto the selected tab, then on to its panel.' },
      { keys: ['←', '→'], action: 'Moves to the previous or next tab and selects it, wrapping at the ends.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or last tab and selects it.' },
    ],
  },
  textarea: {
    summary:
      'A native `textarea`. `label` points at it; the hint, or the error in its place, and the counter are linked with `aria-describedby`, and an error sets `aria-invalid`. The counter reads as "Characters used: 34/120". `maxLength` is not set on the element, so typing past it is allowed and only the counter says so; the grip is hidden.',
  },
  notification: {
    summary:
      'An `article` named by its title and described by its description; the media and the cards stacked behind are hidden from screen readers unless the media names itself (an Avatar with `name`). It is not a live region: announce a new notification from the app, or use Toast. With `href` or `onClick` the title is a link or button named by the title and described by the unread dot ("Unread", `unread` in SatinLabels), the description and the time; its focus ring goes around the whole notification. A read dot (`unread={false}`) is hidden from screen readers. The close button is a 24px `button` named "Dismiss" (`dismiss` in SatinLabels, or `dismissLabel`); it shows on hover and whenever focus is inside the card, and on touch screens always. On a plain row the ⋯ actions and the close button show together on hover, on keyboard focus anywhere in the row and while their menu is open, so tabbing reaches them. In a folded NotificationStack a pointer tap only unfolds it, but Enter or a screen reader\'s activate (a click with no pointer) opens the front card. `actions` and the close button come after the link in tab order.',
    keyboard: [
      { keys: ['Enter'], action: 'On the title link or button, opens the notification (`href` or `onClick`).' },
      { keys: ['Enter', 'Space'], action: 'On the close button, dismisses the notification; on a title button, runs `onClick`.' },
      { keys: ['Tab'], action: 'In a NotificationStack, moving focus into it unfolds it; then Tab goes through every card’s close button. Folded, the cards behind are inert and hidden from screen readers.' },
    ],
  },
  'notification-center': {
    summary:
      'The bell is a `button` named with the count ("Notifications, 3 unread", `notificationCenterTrigger` in SatinLabels); its Badge is hidden from screen readers. The panel is a Popover (non-modal) on wide screens and a bottom Sheet (a modal dialog that traps focus) on narrow ones, both titled "Notifications". In the Popover the title you see is the first row of the list, so it scrolls away; it is hidden from screen readers, and the dialog is named by a header kept for them alone. Opening it moves focus to the selected tab. In the panel the tab order is Mark all as read, the tabs, the rows, then Load more, since Mark all as read comes first in the DOM. The Popover has no close button: the bell, Esc or a press outside closes it. The Popover doesn\'t trap focus: Tab past its last control goes on to what follows the bell (and the Popover closes), Shift+Tab before its first goes back to the bell; the Sheet traps it. The tabs are Radix tabs, and the tab list itself never keeps focus (it hands it to the selected tab). The Unread tab is named "Unread, 3" (`notificationCenterUnreadTab`); its badge is hidden, so the count is read once. Each tab\'s rows are a `group` named "All notifications" (`notificationCenterRegion`; "Notifications" for a tab of yours whose label isn\'t text), a stop after the tabs only when the list overflows, so it can be scrolled with the keys; its focus ring is drawn on the scrolling box. The tab row and Mark all as read stick to the top as the list scrolls, and a row reached with Tab stops clear of them. Each day or type is a labelled `list` named by its header; not `role="feed"`, which may only hold articles, and the headers between the rows would break it. Not grouped, the one list takes no name of its own; the box around it names it. Each row is a Notification: a link or button named by its title and described by the unread dot, the description and the time, then its ⋯ menu ("More options", described by the row\'s title) and its close button, named "Archive". New items are read out politely ("New notification: Acme opened your proposal") from a live region next to the bell, so they are heard with the panel closed; while the modal Sheet is open (it hides the rest of the page) they are read from inside it. The first load, Load more and an item put back are not. After Mark all as read focus goes to the selected tab, after Archive to the next row (else the one before, else the tab; the archived row is `inert` while it slides out, and the dust it leaves is a layer hidden from screen readers with no pointer events), after Load more to the first new row after the ones there were (none came: it stays on Load more). On the Unread tab a row marked read stays, its dot gone, until the tab changes, so focus never loses its place. A read shows at once and the app can\'t turn it down: keeping the item\'s `read` false doesn\'t bring the dot back. The unread count covers the loaded items only. A toast\'s Undo cannot be reached from inside the modal Sheet; offer Undo with the Popover, or another way back.',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'On the bell: opens the panel and focuses the selected tab.' },
      { keys: ['Tab'], action: 'Mark all as read, the tabs, each row\'s link or button, its ⋯ menu and close, then Load more; then on past the Popover, which closes.' },
      { keys: ['←', '→'], action: 'On the tabs: moves between them.' },
      { keys: ['Enter'], action: 'On a row: marks it read and opens it (`onItemClick`, then `href`).' },
      { keys: ['Esc'], action: 'Closes the panel (or the row\'s menu first) and returns focus to the bell.' },
    ],
  },
  toast: {
    summary:
      'Radix toasts in a `region` named "Notifications (F8)". Each toast is read out when it appears: errors and warnings at once (`aria-live="assertive"`), the others politely. Give an action `altText` that says how to do the same without the toast ("Undo with Ctrl+Z"): Radix reads it instead of the button, which a screen reader user may not reach in time; without it the label is used. The close button is named "Close". Hovering or focusing the stack pauses the timers; a swipe to the right dismisses.',
    keyboard: [
      { keys: ['F8'], action: 'Moves focus to the toasts.' },
      { keys: ['Tab', 'Shift+Tab'], action: 'Moves through the toasts and their buttons.' },
      { keys: ['Esc'], action: 'Closes the focused toast.' },
    ],
  },
  'toast-countdown': {
    summary:
      'Read out like any toast. The bar is `aria-hidden` and hidden under reduced motion, so give the action an `altText` with the keyboard way to undo ("Undo with Ctrl+Z"), and make that shortcut work. Hovering or focusing the toasts, or leaving the window, stops the time.',
    keyboard: [
      { keys: ['F8'], action: 'Moves focus to the toasts, which stops the countdown.' },
      { keys: ['Tab', 'Shift+Tab'], action: 'Moves to Undo and the close button.' },
      { keys: ['Esc'], action: 'Closes the focused toast.' },
    ],
  },
  'toast-promise': {
    summary:
      'Read out when it appears (its loading title; the spinner is hidden), and again when it lands, from a live region of its own, since Radix reads a toast only once: the new title and description, at once for an error. Retry is a plain button, named "Retry" (`retry` in SatinLabels); the error toast stays until dismissed, so it can be reached. While the work runs again, focus that was on Retry moves to the toast.',
    keyboard: [
      { keys: ['F8'], action: 'Moves focus to the toasts, to reach Retry.' },
      { keys: ['Enter', 'Space'], action: 'On Retry: runs the work again on the same toast.' },
      { keys: ['Esc'], action: 'Closes the focused toast; work still running settles without it.' },
    ],
  },

  toggle: {
    summary:
      'A Radix toggle: a `button` with `aria-pressed`. An `iconOnly` toggle needs an `aria-label`; keep the label the same whether it is on or off, since `aria-pressed` carries the state.',
    keyboard: [{ keys: ['Enter', 'Space'], action: 'Presses or releases the toggle.' }],
  },
  toolbar: {
    summary:
      'A Radix toolbar: a `div` with `role="toolbar"` and `aria-orientation`; give it an `aria-label` ("Formatting"). It is one tab stop and remembers the item focused last. `ToolbarToggle` is a `button` with `aria-pressed`; keep its `label` the same pressed or not. An icon-only item is named by `label` and shows it in a tooltip on hover and keyboard focus, with `shortcut` as keys and as `aria-keyshortcuts`. `ToolbarSeparator` is a `separator` across the toolbar. Disabled items are skipped by the arrows. With `preventFocusOnPress`, a pointer press leaves focus (and an editor\'s selection) where it was; the keyboard still reaches every item.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves focus into the toolbar, to the item focused last, and out of it.' },
      { keys: ['→', '←'], action: 'Moves to the next or previous item, wrapping at the ends; right to left, the arrows flip. ↓ and ↑ when vertical.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or last item.' },
      { keys: ['Enter', 'Space'], action: 'Runs the focused button, or presses or releases the focused toggle.' },
      { keys: ['Esc'], action: 'Closes an open tooltip.' },
    ],
  },
  tooltip: {
    summary:
      'A Radix tooltip. While open, the trigger is described by it (`aria-describedby`) and a hidden copy with `role="tooltip"` holds the label and the shortcut. It describes the trigger but doesn’t name it, so an icon-only trigger still needs an `aria-label`. The trigger must be focusable.',
    keyboard: [
      { keys: ['Tab'], action: 'Focusing the trigger opens the tooltip at once. It stays open while the trigger has focus, even when the page scrolls the trigger into view.' },
      { keys: ['Esc'], action: 'Closes it.' },
    ],
  },
  'agent-picker': {
    summary:
      'A Button that opens a Radix dropdown menu: the trigger has `aria-haspopup="menu"` and `aria-expanded` and reads the current agent’s name (or "Choose an agent"). The agents are `menuitemradio` rows in a radio group, the current one `aria-checked`; "New agent" is a plain `menuitem`. Avatars and the check are hidden. The menu is not modal: the page behind stays reachable to screen readers.',
    keyboard: [
      { keys: ['Enter', 'Space', '↓'], action: 'On the trigger: opens the menu and focuses the first item.' },
      { keys: ['↑', '↓'], action: 'Moves between agents.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or last item.' },
      { keys: ['A–Z'], action: 'Moves to the next agent whose name starts with the typed letters.' },
      { keys: ['Enter', 'Space'], action: 'Picks the focused agent and closes the menu.' },
      { keys: ['Esc'], action: 'Closes the menu and returns focus to the trigger.' },
    ],
  },
  attachment: {
    summary:
      'The chip is a `button` that runs `onOpen`, named by the file name (and its meta on `lg`); the built-in file icons are hidden. The remove button is named "Remove <name>". A `preview` opens in a hover card on hover or focus, which keyboard and screen-reader users can’t move into, so offer the same content through `onOpen`. Inside `AttachmentPreview` the scroll area is a focusable region named "Preview of <name>", the pager buttons are "Previous section" and "Next section" with a polite page count, and the sheets are a `tablist` named "Sheets".',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'Opens the file, or removes it from the remove button.' },
    ],
  },
  'agent-suggestion': {
    summary:
      'A `section`, labelled by `title` when there is one, so it is a region landmark. In `AgentSuggestionDiff` the old text is a `del` and the new an `ins`, read as "Remove:" and "Add:". `AgentSuggestionChanges` is a description list with the arrows hidden, and `AgentSuggestionMetric`’s bar is a Progress named by `unit`. The actions are your own buttons; name them by what they do ("Send email").',
  },
  'decision-card': {
    summary:
      'A `role="group"` labelled by the title. The answers follow `type`: `radio` is a Radix radio group, `checkbox` a list of Checkboxes, `chips` buttons with `aria-pressed`, `ranking` an ordered list of focusable rows announced as "sortable item" with the hint "Alt and arrow keys to move", and `draft` the text that Rewrite (`aria-pressed`) turns into a textarea named "Draft". After a move, by keyboard or a pointer drop, a polite live region reads the row’s new place ("Budget, position 2 of 4"). The step buttons are named "Previous question" and "Next question" (or `previousStepLabel` and `nextStepLabel`) and the step count is a polite live region; its rolling digits are hidden from screen readers, which read the plain count. The step that leaves is `inert` and `aria-hidden` while it slides out, and under reduced motion steps change without moving. When Continue or Skip moves to another question, focus goes into it (its picked answer, or its first control), so the new question is read out; the step buttons keep focus. In `summary`, Change is named "Change <title>".',
    keyboard: [
      { keys: ['↑', '↓', '←', '→'], action: '`radio`: moves to the previous or next answer and picks it.' },
      { keys: ['Space'], action: '`checkbox`: checks or unchecks the answer. `chips`: picks or drops the chip (Enter works too).' },
      { keys: ['↑', '↓'], action: '`ranking`: moves focus to the row above or below.' },
      { keys: ['Alt+↑', 'Alt+↓'], action: '`ranking`: moves the focused row up or down and reads its new place.' },
      { keys: ['Esc'], action: '`ranking`: during a pointer drag, puts the row back where it was, with no change.' },
    ],
  },
  'agent-loading': {
    summary:
      'A `role="status"` region with `aria-live="polite"`: screen readers read the label ("Thinking…") and read it again when it changes. `time` is hidden from screen readers, so a clock that ticks every second stays quiet. Mount the component before the work starts, or it may not be announced: a live region filled at the moment it appears is the one screen readers miss most. The tetris mark and the bird are hidden, and under reduced motion they stop moving.',
  },
  message: {
    summary:
      'A plain `div`; the `role` prop picks the layout (`user` or `assistant`) and is not an ARIA role, so nothing says who is speaking. Add it yourself (a visually hidden "You said" or the agent’s name), and put the conversation in a `role="log"` region if new turns should be read out. A `source` with `href` is a link. The assistant turn adds a folded Thinking and MessageActions.',
  },
  citations: {
    summary:
      '`Citation` is a link named "Source 2: <title>" (`aria-label` overrides it) that opens its source in a new tab; without `href` it is not focusable. Its preview is a hover card that opens on hover or focus and can’t be reached by keyboard, so keep the quote in the Sources list too. `Sources` is a `button` with `aria-expanded` and `aria-controls` over an ordered list of links; while folded, the list is hidden from the tab order and screen readers.',
    keyboard: [
      { keys: ['Tab'], action: 'Focusing a citation opens its preview after a short delay.' },
      { keys: ['Esc'], action: 'Closes the preview.' },
      { keys: ['Enter', 'Space'], action: 'On Sources: opens or folds the list.' },
    ],
  },
  'message-actions': {
    summary:
      'A row of buttons with no role of its own. Like and dislike are icon buttons named "Good response" and "Bad response" with `aria-pressed`; copy is named "Copy"; Share has a visible label. Each icon button has a tooltip with its name, shown on hover and on keyboard focus. The delivery icon is hidden and replaced by "Sending" or "Delivered" for screen readers. After a copy a polite live region says "Copied", and the Copy tooltip says it too for 1.5 s.',
    keyboard: [{ keys: ['Enter', 'Space'], action: 'Presses the focused button; a pressed thumb is released by pressing it again.' }],
  },
  'prompt-bar': {
    summary:
      'A `form`. The text field is a `textarea` named "Message". The + button is named "Add to conversation" and opens a panel with the same name: a search `combobox` named "Search agents and tools" over a `listbox` named "Agents and tools", and an "Add an agent" button. The model button reads "Model: <name>" and opens a menu of `menuitemradio` rows. Dictation is named "Dictate" or "Stop dictation" with `aria-pressed`; Send is named "Send" and stays disabled until there is text or a file. Attachments are a list named "Attachments", each with a "Remove <name>" button.',
    keyboard: [
      { keys: ['Enter'], action: 'In the field: sends the message (not while an input method is composing, nor while the @ or / menu is open, where it picks the highlighted row).' },
      { keys: ['Shift+Enter'], action: 'In the field: adds a line.' },
      { keys: ['↑', '↓'], action: 'In the + panel’s search: moves the highlight, wrapping at the ends.' },
      { keys: ['Enter'], action: 'In the + panel’s search: runs the highlighted row.' },
      { keys: ['Esc'], action: 'Closes the open panel or menu, the @ or / menu first.' },
    ],
  },
  'prompt-bar-notice': {
    summary:
      'The notice is inside the bar’s `form`, before the field, so it comes first in reading and tab order. An `Alert` keeps its role: `role="alert"` for errors and warnings, read out when it appears, `role="status"` for the rest; a `Banner` has no role and isn’t read out on its own. Each close button is named "Dismiss". When the notice goes while focus is in it, focus moves to the "Message" field instead of dropping to the page.',
    keyboard: [{ keys: ['Enter', 'Space'], action: 'On the action or the close button: presses it.' }],
  },
  'streaming-text': {
    summary:
      'The whole text received is in the DOM from the start (letters not yet written are only transparent), so screen readers get it at once, and the box is `aria-busy` while it streams. It is not a live region, so arriving text isn’t read out on its own. The caret is hidden. Under reduced motion it shows everything received straight away.',
  },
  thinking: {
    summary:
      'The header is a `button` with `aria-expanded` and `aria-controls`, named by the summary ("Thought for 2m 45s"). The steps are an ordered list; folded, they stay mounted but leave the tab order and screen readers. The mark, chevron and rail are hidden, and so is a task’s check.',
    keyboard: [{ keys: ['Enter', 'Space'], action: 'Opens or folds the steps.' }],
  },
  'kanban-board': {
    summary:
      'Each column\'s cards are a list named after the column and its count ("Interview, 6 of 8 cards"; past the limit, "7 cards, over the limit of 6"). Every card is a focusable list item named by `getItemLabel`, described as a "draggable card" with how to move it from the keyboard. Moves are read out from a polite `status` region: "Picked up Tara Mendes. Screening, position 1 of 12.", each step, then "Moved Tara Mendes to Interview, position 2 of 7" or "Move cancelled". Dragging has a single-pointer alternative (WCAG 2.5.7): a card\'s ⋯ menu moves it to another column, or up and down. The Undo toast is read out like any toast. Every word is in SatinLabels (`kanbanBoardLabels`). Give the board an `aria-label` to make it a named region.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through the cards and the buttons in them, column by column.' },
      { keys: ['↑', '↓', '←', '→'], action: 'Moves focus to the card above or below, or to the nearest card in the next column; mirrored right to left.' },
      { keys: ['Home', 'End'], action: 'Moves focus to the first or last card in the column.' },
      { keys: ['Space'], action: 'Picks up the focused card, and drops it where it is.' },
      { keys: ['↑', '↓'], action: 'With a card picked up: moves it one place up or down in its column.' },
      { keys: ['←', '→'], action: 'With a card picked up: moves it to the previous or next column (collapsed ones are skipped); mirrored right to left.' },
      { keys: ['Home', 'End'], action: 'With a card picked up: moves it to the top or bottom of its column.' },
      { keys: ['Esc'], action: 'Puts a picked-up card back where it was, also during a pointer drag.' },
    ],
  },
  'spotlight-tour': {
    summary:
      'The coachmark is a `dialog` named by its title and where it is ("Filters, Step 2 of 4": `stepOf` is read after the title; the step dots in the footer are `aria-hidden`) and described by its body sentence. Each step moves focus to the coachmark, so the new name and description are read; there is no live region. It is modal in effect though not `aria-modal`: Tab and Shift+Tab cycle through the coachmark\'s buttons (and the target\'s controls when the step is `interactive`), the dim takes clicks outside the hole (and a press on it leaves focus in the coachmark), and Escape skips. When the tour ends, by Done, Skip or Escape, focus goes back to the element that had it before it opened, if that is still on the page. The dim and the blocker over the hole are `aria-hidden`. A step whose target is missing or hidden is skipped, and the step dots and the spoken `stepOf` count only the steps that show; with `skipMissing={false}` it still shows its coachmark, centred. The hole\'s glide and the coachmark\'s fade are instant under reduced motion.',
    keyboard: [
      { keys: ['Tab', 'Shift+Tab'], action: 'Cycles through Skip, Previous and Next or Done, and the target\'s controls on an interactive step; focus never leaves the tour.' },
      { keys: ['Enter', 'Space'], action: 'Presses the focused button: Next and Previous change the step and focus the new coachmark, Done finishes, Skip skips.' },
      { keys: ['Esc'], action: 'Skips the tour (`onSkip`) and returns focus to where it was.' },
    ],
  },
  stepper: {
    summary:
      'An ordered list (`role="list"`, so it stays a list without bullets) named by `aria-label`. The current step has `aria-current="step"`. A complete or failed step says so after its label, "Details, Completed" or "CV, Error" (`stepCompleted` and `stepError` in SatinLabels); the circles and their numbers are hidden, since the list gives each step its place. Linear, the steps are plain text; with `linear={false}` each is a `button` named by its label and described by its description, and a disabled step is a disabled button. Narrow, the list gives way to a `progressbar` named by the current step and read as "Step 3 of 4" (`stepOf`).',
    keyboard: [
      { keys: ['Tab'], action: 'With `linear={false}`: moves through the steps that aren’t disabled. Linear steps take no focus.' },
      { keys: ['Enter', 'Space'], action: 'With `linear={false}`: makes the focused step current.' },
    ],
  },
  'agent-undo-log': {
    summary:
      'A `section` named "Agent actions" (`actionLog` in SatinLabels, or your `aria-label`), so it is a region landmark, around a list of runs. Each run\'s header is a `button` with `aria-expanded` and `aria-controls`, read as its name, how many actions and when; a closed run\'s actions leave the accessibility tree. Every Revert is an icon button named after its action and target ("Revert Edited src/routes/auth.ts"), with a tooltip, and stays the one focused button through the revert: busy (`aria-busy`) while it runs, then Restore, or Reverted with `aria-disabled`, or Try again after a failure, whose reason is shown as text. An action that can\'t be reverted has no button (its lock is hidden); its reason is read with "Can\'t be reverted:" before it. The glyphs and the rail are hidden. Failures and restores are read from a polite `status` region; a revert is read out by its toast, whose Undo screen readers hear as "Restore it from the action log", since the row\'s Restore does the same. The button of the run ⌘Z would revert carries `aria-keyshortcuts` and shows the keys as Kbd. Reverted rows are struck through and muted, and say so in their button.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through the run headers, the Revert run buttons and the open runs\' Revert buttons.' },
      { keys: ['Enter', 'Space'], action: 'On a run header: opens or closes its actions. On a button: reverts, restores or tries again.' },
      { keys: ['⌘Z', 'Ctrl+Z'], action: 'Reverts what is left of the newest run and opens it: ⌘Z on Apple, Ctrl+Z elsewhere. Anywhere on the page by default (`shortcut="log"`: only while focus is in the log). Left alone while typing in a field, and when there is nothing left to revert.' },
    ],
  },
  'agent-presence': {
    summary:
      'The edge and the label are hidden from screen readers; what they show is read out from a polite `status` region instead: "Hiring assistant is updating Tara Mendes" as the agent starts on a target or moves to the next, "Hiring assistant, Tara Mendes: Sending…" at each step when it says one (`activity`), "Hiring assistant updated Lena Fischer" when it\'s done, and "Jon Park is editing Omar Haddad; Hiring assistant is waiting" in a conflict (`agentPresenceWorking`, `agentPresenceActivity`, `agentPresenceDone`, `agentPresenceConflict` in SatinLabels). `label` names the target in those sentences, so give it the row\'s or card\'s name. Each state has its own words on the label, so colour is never the only cue, and a conflict\'s edge is dashed. It takes no focus and no pointer, and never changes the target, so nothing moves under it. Under reduced motion it neither fades nor glides and the mark stands still.',
  },
  'data-grid': {
    summary:
      'A `grid` (APG Grid pattern) named by `label`, with `aria-rowcount` and `aria-colcount` and each row and cell numbered, so the count stays right while only the rows on screen exist. One cell at a time is in the tab order; a sortable header holds a `button` and sets `aria-sort`. With `selectable` the grid is `aria-multiselectable` and rows set `aria-selected`; the checkboxes are named "Select <name>" after the first column or `rowLabel`. Each resize handle is a focusable `separator` named "Resize <column>" with its width as `aria-valuenow`. An editor is named after its column. A saving cell is `aria-busy`; a failed one is `aria-invalid` and described by its error. Sorting, saves and views are read out from a polite `status` region. The Columns menu is a menu of `menuitemcheckbox` rows; the view menu says "View: <name>, unsaved changes" when the grid has moved from the view.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves into the grid, onto the cell last focused. From a header, moves on to its resize handle; Tab again leaves the grid.' },
      { keys: ['←', '→', '↑', '↓'], action: 'Moves one cell; ← and → are mirrored right to left. The header row is part of the grid.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or last cell of the row; with ⌃ or ⌘, of the grid.' },
      { keys: ['Page Up', 'Page Down'], action: 'Moves up or down by a screen of rows.' },
      { keys: ['Enter', 'Space'], action: 'On a sortable header: sorts ascending, then descending, then not at all. On a checkbox (Space): selects the row, or every row.' },
      { keys: ['⇧ Space'], action: 'Selects or clears the focused cell’s row.' },
      { keys: ['Enter', 'F2'], action: 'On an editable cell: opens its editor (double click does too). On a cell whose save failed: edits the value that failed.' },
      { keys: ['Enter', 'Tab'], action: 'In an editor: saves. Tab then moves to the next cell, ⇧ Tab to the previous one.' },
      { keys: ['Esc'], action: 'In an editor: cancels. On a cell whose save failed: drops the change.' },
      { keys: ['←', '→'], action: 'On a resize handle: narrows or widens the column by 8px (40px with ⇧); Home and End go to its narrowest and widest. Enter or Esc goes back to the header.' },
      { keys: ['⌥ ↑', '⌥ ↓'], action: 'In the Columns menu: moves the highlighted column up or down.' },
    ],
  },
  'tool-call': {
    summary:
      'The header is a `button` with `aria-expanded` and `aria-controls`, named by the tool, its target and the status ("Find slots calendar.findSlots Running"); the clock that ticks while it runs is hidden. Folded, the body stays mounted but leaves the tab order and screen readers. Each section is named after the tool ("Find slots Input code"), so two cards’ code never shares a name. A call that ends while the card is on screen is read out politely ("Find slots Failed"); Retry hands focus back to the header, since it leaves with the error.',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'On the header: opens or folds the card.' },
      { keys: ['Tab'], action: 'Open, moves through each section’s Copy and code, Show all, and Retry.' },
      { keys: ['←', '→'], action: 'Scrolls long lines while a section’s code has focus.' },
    ],
  },
  'command-pages': {
    summary:
      'Everything CommandMenu has (a Radix dialog, the search as a `combobox` pointing at the highlighted `option`), plus: a `Breadcrumb` above the search on every page (a `nav` named "Breadcrumb", the current page `aria-current="page"`, earlier pages as buttons; on the first page only its title), and a polite `status` region reads out each page\'s name with "Backspace goes back" (`commandPageOpened` in SatinLabels) as it opens, and the page\'s name on the way back. The ask row is an option named \'Ask the agent about "…"\' (`commandAskAbout`) under an "Agent" heading. On the agent\'s page the search stops pointing at a list (`aria-expanded="false"`); the answer is a focusable `region` named after the question, AgentLoading says "Thinking…", and the same status region reads the whole answer once it is complete. The key hints, ⌫ Back included, are hidden from screen readers, which hear the hint with each page instead. A row\'s kind icon (a person, a company) is decorative: its label and the group\'s heading say what it is. A completed command\'s `success` toast is read out by the Toaster\'s polite region after the menu closes and focus is back where it was.',
    keyboard: [
      { keys: ['↑', '↓'], action: 'Moves the highlight, wrapping at the ends.' },
      { keys: ['Enter'], action: 'Runs the highlighted row: opens its page, runs it and closes the menu, or asks the agent. On the agent\'s page, asks the follow-up in the search.' },
      { keys: ['Backspace'], action: 'In the empty search, goes back one page and puts back the search you had there. Held down, it goes back only once.' },
      { keys: ['Tab', 'Shift+Tab'], action: 'Move between the breadcrumb\'s buttons, the search and the answer; focus stays in the menu while it is modal.' },
      { keys: ['Esc'], action: 'Closes the menu from any page and returns focus to where it was; it opens again on the first page.' },
    ],
  },
  'agent-permissions': {
    summary:
      'A `role="group"` named by its title ("Recruiting agent wants to:") and described by `description`. The agent’s tile and the aura behind it are hidden. The scopes are a list; each row is the label of its Checkbox, named by a plain verb and the resource ("Read candidates") and described by its detail, and a scope that sends adds ", Sends as you" to its name. Focus starts on Don’t allow, the safest answer, inside a Dialog (`autoFocus` elsewhere; it never takes focus from someone typing in a chat). While `onAllow` or `onDeny` runs, its button is `aria-busy` and the rest are disabled. The request doesn’t say what happened after an answer: close the Dialog and confirm it (a toast) in the app.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through the scopes’ checkboxes, then Don’t allow, Allow once and its arrow.' },
      { keys: ['Space'], action: 'On a scope: ticks or unticks it.' },
      { keys: ['Enter', 'Space'], action: 'On Don’t allow or Allow once: answers.' },
      { keys: ['Enter', 'Space', '↓'], action: 'On the arrow: opens the menu with Always allow.' },
      { keys: ['↑', '↓'], action: 'Moves in the menu; Enter picks, Esc closes it and returns to the arrow.' },
    ],
  },
  'prompt-mentions': {
    summary:
      'Focus stays in the "Message" `textarea`, which follows the combobox pattern without its role (HTML allows no role on a textarea): it has `aria-autocomplete="list"`, and while the menu shows rows, `aria-controls` names the `listbox` ("Mentions" or "Commands") and `aria-activedescendant` names the highlighted `option`. The text is the field’s own, so a token reads as what it says, "@Tara Mendes", and spelling, selection and input methods work as in any field; the tokens’ fills are a hidden layer under it. A `status` region says how many suggestions there are, "No results for “@zz”", and "@Tara Mendes added" or "removed". While an input method composes, no menu opens and no key is taken. The menu’s rows are hidden from the tab order; the panel is named like its list. The menu lives only while focus is in the field: the + button, the model menu, dictation or Send take focus and close it, and @ or / typed in the + panel’s search is that search’s text. Escape closes the menu alone, not a dialog the bar sits in. A `Mention` with a preview (`avatar` or `name`) is a tab stop with the focus ring; its Tooltip opens on focus and hover and describes it (`aria-describedby`) with the full name, the avatar hidden.',
    keyboard: [
      { keys: ['@', '/'], action: 'At the start or after a space: opens the mentions or the commands. The text typed after it filters them.' },
      { keys: ['↑', '↓'], action: 'In the open menu: moves the highlight, wrapping at the ends.' },
      { keys: ['Enter', 'Tab'], action: 'In the open menu: inserts the highlighted row as a token, followed by a space.' },
      { keys: ['Esc'], action: 'Closes the menu until the next @ or /.' },
      { keys: ['Backspace'], action: 'Right after a token: removes the whole token. Delete does the same just before one.' },
      { keys: ['←', '→'], action: 'Steps over a token in one move.' },
      { keys: ['Enter'], action: 'With the menu shut or empty: sends; a message with a command runs it.' },
    ],
  },
  'time-picker': {
    summary:
      'TimePicker\'s field is a `combobox` named by its label and described by a format hint ("Type a time like 2:30 PM", `timeHint` in SatinLabels) and by the hint or error. Focus stays in it while the `listbox` of times is open; `aria-activedescendant` follows the highlighted time. Each time is an `option`: the picked one `aria-selected`, unavailable ones `aria-disabled`. Typed text that isn\'t an available time sets `aria-invalid` and says why under the field (`timeInvalid`, `timeUnavailable`). The chevron, "Show times", is out of the tab order. DateTimePicker\'s field is a `button` that opens the Calendar (as on Date picker) with the times as a `listbox` named "Time"; picking a day with no time yet moves focus to the times. A pick there sets the value and leaves the panel open, and the focus where it was, so the change is heard as the time becoming selected.',
    keyboard: [
      { keys: ['↓', '↑'], action: 'On the field: opens the list on the picked time, then moves to the next or previous available time.' },
      { keys: ['Alt+↓', 'Alt+↑'], action: 'Opens or closes the list without moving the highlight.' },
      { keys: ['Page Down', 'Page Up'], action: 'Moves an hour on or back.' },
      { keys: ['Home', 'End'], action: 'In TimeList and the date-and-time panel: the first or last available time. In the field they move the caret.' },
      { keys: ['0–9', 'A', 'P'], action: 'Type-ahead: the list jumps to the time typed so far ("14", "2p"). In a TimeList a second\'s pause starts over.' },
      { keys: ['Enter'], action: 'Picks the highlighted time once the arrows or the pointer moved there and closes the list; otherwise reads what was typed ("930", "9:30pm"). In a TimeList, Space picks too. In the date-and-time panel a pick leaves it open; Enter on the time already picked closes it and returns focus to the field.' },
      { keys: ['Esc'], action: 'Closes the list and leaves focus in the field (the date-and-time panel returns it to the field). With the list closed, puts back the time the field showed.' },
      { keys: ['Tab'], action: 'Reads what was typed, closes the list and moves on.' },
    ],
  },
  'csv-import': {
    summary:
      'The steps row is an ordered list named "Import steps" (`csvSteps` in SatinLabels) with `aria-current="step"` on the current step; a done step adds ", Completed" to its label. Any other step is a button named by its label while it can be reached, back or forward as far as Next would go, and plain text otherwise: never while importing or after an import. Under 480px only the current step shows its label; the others keep theirs for screen readers. When focus is in the panel, entering a step moves it there without scrolling: on Upload file to Browse files; on Map columns to the Select to fix first (a field picked twice, else the first column on Don\'t import while a required field has no column, else the first Select); on Review to the selected tab, so "12 Rows with errors" is read as one. Review\'s two tiles are a tablist named "Rows to show" (`csvReviewTabs`) of two tabs, "328 Leads will be imported" and "12 Rows with errors", the errors tab selected while there are errors; the rows under them are the tabpanel, named by its tab, and the table in it is named "Rows to import" or "Rows with errors". With no errors the errors tab stays, and its table says "No rows with errors". Each mapping Select is named after its column, "Maps to, CSV column Firma" (`csvMapsToColumn`). An auto-matched column adds ", Auto-matched" to its name, also a Tooltip on the check. A field picked twice marks both Selects as errors and describes each with "Email is already mapped". The field icons, the arrows and the drop zone\'s picture are hidden. A blocked Next or Import stays focusable with `aria-disabled`. Its reason is visible text in the footer, read through `aria-describedby` and shown in a Tooltip; under 400px the text is visually hidden and the other two stay. An invalid cell in the rows is read with its reason (", Not an email address"), also in a Tooltip. On Review it is a button, read as its value, its reason and ", Edit" (`csvEditCell`); it opens a text field named "Email, row 17" (`csvCellLabel`). When the fix passes, "Row 17 is ready to import" (`csvRowFixed`) is read out and focus moves to the next invalid cell, else the one before, else the errors tab; when it still fails, focus returns to the cell, read with its new reason. One polite live region reads out the file being read, the rows read, a read or a check that failed, the import starting, each quarter of its progress and how it ended. While importing, Import keeps focus as a busy button. A file that can\'t be read moves focus to its Alert. The result\'s title ("Import complete", "Import stopped", "Nothing was imported") takes focus when it appears; Cancel before any row was saved returns focus to the selected tab. The result\'s segments (Imported, Skipped, Not imported) are a group named "Rows to show" (`csvResultFilter`) of radio buttons, each read with its count, and the table under them is named after the segment ("Skipped rows"). The dotted arrow on Upload file pulses in a 1.4s loop, opacity and colour only, with no way to pause it (see Known gaps). Under reduced motion it holds still at a fade toward the app, and the steps don\'t slide. With `inDialog`, each step\'s title and description are the dialog\'s DialogTitle and DialogDescription, so its name follows the step: on Upload file the drop zone\'s title ("Import leads") and lines, then "Map CSV columns", "Review rows", "Importing leads" and the outcome.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through the steps row\'s buttons, then the step: on Upload file Browse files, the file\'s Remove and Download template; on Map columns each Select; on Review the selected tab, its rows table (it scrolls sideways, and each invalid cell is a stop) and the pagination; on the result the segments, Download skipped rows, the table and the pagination. Then Back, Cancel or Import another file, and the primary action in the footer.' },
      { keys: ['Enter', 'Space'], action: 'On a step in the steps row: goes to it. On Browse files: opens the file picker, or runs `onBrowse` when it is set (the demo drops its sample file). On Next or Import: moves on, or does nothing while blocked (the reason is read out). On an invalid cell: opens the field to fix it.' },
      { keys: ['F2'], action: 'On an invalid cell: opens the field to fix it, as in a spreadsheet.' },
      { keys: ['Enter'], action: 'In the field: keeps the fix; the rows are checked again. Leaving the field keeps it too; switching to another window leaves it open. While an IME composes, Enter and Esc go to the IME.' },
      { keys: ['Esc'], action: 'In the field: drops the fix and returns to the cell. In a Dialog, the dialog stays open.' },
      { keys: ['←', '→', 'Home', 'End'], action: 'On Review\'s tabs: moves between Will be imported and Rows with errors, and shows its rows.' },
      { keys: ['↑', '↓'], action: 'In an open mapping Select: moves between the fields and Don\'t import, as on Select.' },
      { keys: ['←', '→'], action: 'On the result\'s segments: moves between Imported, Skipped and Not imported, as on Segmented control.' },
    ],
  },
  'filter-bar': {
    summary:
      'A `group` named "Filters" (`filterBar` in SatinLabels). Each facet is a button with `aria-haspopup` and `aria-expanded`. Idle, it is named by its label ("Stage"); set, by the field and its value in full, "Stage: Lead or Qualified" (`filterFacetValue`), with numbers in words ("Value: over €20,000"). The name lists every pick, so the "+1" a set facet shows is not in it. The shown and the spoken words differ on purpose, which is WCAG 2.5.3 (label in name) territory: "Close: This quarter" is heard as "Close date: This quarter", and "Value: > €20k" as "Value: over €20,000". The name always starts with the field’s full label. The × beside a set facet is named "Clear Stage" (`filterClearField`) and leaves focus on the facet. Options and number facets open a `menu` named after the facet, of `menuitemcheckbox` or `menuitemradio` rows. A date facet opens a `dialog` named after the field, with its presets as a `listbox` that keeps focus while `aria-activedescendant` follows the highlight; Custom range… turns it into a dialog named "Custom range" with the Calendar, and the line over it ("Pick the first day") is a polite live region. Clear filters is an icon button named "Clear filters", there only while a filter applies; it moves focus to the first facet. The count is a polite live region read as a whole ("14 results"); the rolling digits are hidden from screen readers.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through each facet, the × of a set one, then Clear filters. In the date surface: from the list to Clear, or from Back to the calendar.' },
      { keys: ['Enter', 'Space', '↓'], action: 'On a facet: opens its menu, or its date list on the picked row.' },
      { keys: ['↑', '↓'], action: 'In a menu or the date list: moves between rows. The date list wraps.' },
      { keys: ['Home', 'End'], action: 'In a menu or the date list: the first or the last row.' },
      { keys: ['Enter', 'Space'], action: 'On a checkbox row: turns it on or off; the menu stays open. On a number preset: picks it and closes the menu. On Clear: clears the facet and closes.' },
      { keys: ['Enter', 'Space'], action: 'In the date list: picks the highlighted preset and closes; on Custom range…, shows the Calendar, focus on its day. In the calendar: picks a day, and the second applies the range and closes.' },
      { keys: ['←', '→', '↑', '↓'], action: 'In the calendar: moves by day and by week, as on Date picker; Page Up and Page Down move by month.' },
      { keys: ['Esc'], action: 'In the calendar: back to the list. Otherwise closes the menu or the date list, focus back on the facet.' },
    ],
  },
  'agent-plan': {
    summary:
      'A `role="group"` named by the title, around an ordered list named "Plan" (`agentPlan` in SatinLabels). In a draft each step the person can edit is one button, holding its label and its tool’s line, with `aria-expanded` and described as "Alt and arrow keys to move". Pressing it opens a row under it, which it controls, with Rename and "Remove <step>". A step the agent locked (`editable: false`) is plain text. Rename turns the label into a field named "Step 2". After a removal focus goes to the next step, or the one before when it was last, or the list when no step is left, and the live region says "<step> removed". The step’s number is hidden, since the list already gives the position, and dragging it is pointer-only: a pointer that can’t drag has no other way to reorder (see Known gaps). Once it runs, each step says where it is to screen readers ("Done", "In progress", "Not started", "Failed", "Skipped") beside its hidden icon, and the current one has `aria-current="step"`; the AgentLoading in it keeps quiet. One polite live region reads out a step finishing ("Find open slots, done"), a failure, the end ("3 steps done") and a step’s new place after a move. Retry is described by the error. When the focused button goes away (Run, Retry, Skip, Stop), focus moves to the list.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through each step, Rename and Remove under the open one, then Run plan.' },
      { keys: ['Enter', 'Space'], action: 'On a step: opens or closes its Rename and Remove. On Rename: turns the label into a field. On Remove: removes the step.' },
      { keys: ['Alt+↑', 'Alt+↓'], action: 'On a step, or on Rename or Remove under it: moves the step up or down and reads out its new place.' },
      { keys: ['Enter'], action: 'In the rename field: keeps the new name and returns to the step (an empty name keeps the old one). Leaving the field (Tab, or a click away) keeps the new name too.' },
      { keys: ['Esc'], action: 'In the rename field: keeps the old name and returns to the step. On an open step or its Rename and Remove: closes them and returns to the step.' },
    ],
  },
  'sortable-list': {
    summary:
      'An `ol` named by your `aria-label`; each row is an `li`, so the list gives its place and size. Every row\'s handle is a button named "Reorder Screening" (`getItemLabel`), described by "Space or Enter to pick up, arrow keys to move, Space or Enter to drop, Escape to cancel", and a menu button (`aria-haspopup="menu"`, `aria-expanded`). Moving never needs a drag (WCAG 2.5.7): a tap or click on the handle opens a menu of Move up, Move down, Move to top and Move to bottom, only the ones that go somewhere; the moved row keeps focus on its handle when the menu closes. From the keyboard the handle picks the row up and moves it in a preview, instantly, with focus staying on the handle; nothing is committed until the drop. One polite `role="status"` reads every step in a new node, so repeats are read again: "Picked up Screening, position 2 of 6", "Moved to position 3 of 6", "Dropped Screening at position 3", "Cancelled; Screening back at position 2"; a pointer drag reads the same pick-up, drop or cancel. Focus leaving a lifted row (Tab, a click away) puts it back and says so. Escape on a lifted row stays inside the list, so a dialog around it doesn\'t close. The handle\'s grip is text/muted, and its focus ring is the button\'s. It is hidden until hover or focus on a pointer that hovers, so keyboard focus always shows it, and always shown on touch. Under reduced motion rows don\'t slide or settle.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves to each row\'s handle, and to the row\'s own controls (a Switch).' },
      { keys: ['Space', 'Enter'], action: 'On a handle: picks the row up. On a lifted row: drops it where it is.' },
      { keys: ['↑', '↓'], action: 'On a lifted row: moves it one place up or down. On a handle at rest, ↓ opens its menu.' },
      { keys: ['Home', 'End'], action: 'On a lifted row: moves it to the first or the last place.' },
      { keys: ['Esc'], action: 'On a lifted row: puts it back where it was. In the menu: closes it, focus back on the handle.' },
    ],
  },
  'chat-widget': {
    summary:
      'The launcher has `aria-expanded` (true while the window is open and not minimised), `aria-haspopup="dialog"` and `aria-controls`. The window is a `dialog` named by its title (an `h2`), non-modal in the default view, so the page stays usable; in full screen it is `aria-modal` and traps focus (Tab wraps). Minimised it is a `group` named by the title, holding a restore button (`aria-expanded="false"`) and Close. Opening moves focus to the field, Close and Escape move it back to the launcher, minimising moves it to the pill\'s restore button and restoring to Minimise. The width handle is a `separator` (vertical) named "Resize chat", with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and "480 pixels wide" as its text. The move handle is a button "Move chat" over the title, described by "Use the arrow keys to move it"; when the box leaves no room to move, it is not rendered. The conversation is a focusable `group` named "Conversation", so it scrolls from the keyboard. One polite `status` region says "Replying…" when an answer starts working, the whole answer once, when it is written, and "Answer stopped" after a Stop that ended the agent\'s answer; a reply that arrives finished says nothing. Stop stays until the answer is written out; when it goes, focus on it moves to the field, as a starter\'s click does. The AgentLoading inside keeps quiet. Moving needs a drag or the keyboard (see Known gaps). Escape on a header button whose tooltip is showing closes the tooltip first, so it takes a second press to close the window or leave full screen.',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'On the launcher: opens or closes the window, or restores it when minimised. On a starter: sends it.' },
      { keys: ['Escape'], action: 'In the default view: closes the window, focus back to the launcher. In full screen: leaves full screen. A menu inside (the model select) takes it first.' },
      { keys: ['Tab'], action: 'In full screen it wraps inside the window. Elsewhere it moves through the window and on to the page.' },
      { keys: ['←', '→'], action: 'On the resize handle: the arrow pointing away from the window\'s corner widens it (← in left-to-right pages, → in right-to-left), the other narrows it, 16px a press.' },
      { keys: ['Shift+←', 'Shift+→'], action: 'On the resize handle: 64px a press.' },
      { keys: ['Home', 'End'], action: 'On the resize handle: the narrowest and the widest width.' },
      { keys: ['←', '→', '↑', '↓'], action: 'On the move handle: moves the window 16px (64px with Shift), never out of its box.' },
    ],
  },
  'review-queue': {
    summary:
      'A `section` named after its `title` ("Review queue" without one). The item on show is a `group` named after it and its place ("Anna Kowalska, 4 of 12"); when it changes, a polite `status` region reads the new name and place, with the decision before it ("Approved. Jonas Weber, 5 of 12"). If focus was on the item, it moves to the new one, which reads itself instead. Skip, Edit and Approve sit at the foot of the item\'s card, after a decorative Separator, outside the group: they stay put as the item changes, so focus on one stays on it. ‹ and ›, at the end of the title row, name their keys with `aria-keyshortcuts` (ArrowLeft and ArrowRight, swapped right to left) and show them in their tooltips, and Approve names Enter; the Kbd on Approve is hidden. Skip and Edit have no key. On an approved item, or while Approve runs, the actions are `aria-disabled` and keep focus. Edit, an icon button named "Edit" with that name as its tooltip, opens a modal Dialog (`role="dialog"` named "Edit", or `editTitle`, with the item as its description); focus moves into it, the page behind is hidden from screen readers while it is open, and Save, Cancel, Escape or its close button put focus back where it was, on the same item. When all are decided, focus that was in the queue moves to the summary\'s heading, and the summary is a region named "All reviewed". Over its list, a SegmentedControl (radios "Approved 9" and "Skipped 3"; arrow keys move between them, Enter or Space picks) picks what the list shows; the list is named after it ("Approved"), and `itemMedia` beside each name is hidden, since the name says who.',
    keyboard: [
      { keys: ['←', '→'], action: 'Previous or next item, while focus is in the queue; mirrored right to left. Not in a field or a control that uses the arrows itself (radios, tabs or a slider in the item).' },
      { keys: ['Enter'], action: 'With focus on the item or on the queue itself, approves the item and moves on to the next undecided one. Anywhere else Enter is the focused control\'s own: on a button, it presses that button.' },
      { keys: ['Esc'], action: 'Closes the editor Dialog, back on the same item.' },
      { keys: ['Tab'], action: 'Moves through ‹ ›, the item\'s own controls, then Skip, Edit and Approve.' },
    ],
  },
  'table-pro': {
    summary:
      'Table as it is (named by `label`, `aria-sort` on sortable headers, named checkboxes), plus: with sub-rows or groups the `table` takes `role="treegrid"`, and its body rows carry `aria-level`, `aria-posinset`, `aria-setsize`, `aria-expanded` when they open and `aria-selected` when `selectable`. One row is in the Tab order at a time; the row checkboxes stay in it too, as in Table. Each chevron is a button named "Rows under <name>" with `aria-expanded`, left out of the Tab order because the row\'s keys do the same. A group header\'s name is its row header and its count reads "3 rows"; the totals row sits in a `tfoot` with a "Total" row header. The pinned column\'s shadow is decoration.',
    keyboard: [
      { keys: ['↓', '↑'], action: 'Moves to the next or previous row, group headers included.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or last row.' },
      { keys: ['→'], action: 'Opens a closed row or group; on an open one, moves to its first row. Mirrored right to left.' },
      { keys: ['←'], action: 'Closes an open row or group; otherwise moves to the row or group it sits under. Mirrored right to left.' },
      { keys: ['Enter'], action: 'Opens or closes the row or group.' },
      { keys: ['Space'], action: 'With `selectable`, picks or drops the row, or every row of a group.' },
      { keys: ['Enter', 'Space'], action: 'On a sortable header: sorts ascending, then descending, then not at all, inside each group.' },
    ],
  },
  'activity-timeline': {
    summary:
      'The timeline is a `group` named "Activity" (`activity` in SatinLabels), since it has no visible heading; pass `aria-labelledby` when a heading of yours names it. Each day is an ordered list named after the day ("Today"); without days it is one list. Times are `<time>` elements whose text for screen readers is the full date and time, not "5 min ago". A folded run is a `button` with `aria-expanded` and `aria-controls`, named by its summary ("Agent made 4 changes"). Revert is named after the change ("Revert salary range change", from the entry\'s `label`), or after the entry\'s sentence without one; while it runs the entry is `aria-busy`. Once reverted, focus moves to the entry, which says "Reverted by you", and the toast with Undo is read out like any toast. Avatars and the rail are hidden from screen readers: the sentence names the actor. New entries are not announced; when they arrive live, say so from your own status region.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through the run buttons and Revert buttons, newest first.' },
      { keys: ['Enter', 'Space'], action: 'On a run: opens or folds its entries. On Revert: reverts the change.' },
      { keys: ['F8'], action: 'Moves to the toast after a revert, to reach Undo (the Toaster\'s hotkey).' },
    ],
  },
  'change-history': {
    summary:
      'The card is a `region` named by its title and the count: "Change history, 3 changes" (`changeCount` in SatinLabels); the badge itself is hidden, so the number is read once. The title is an `h3` (`titleAs` for another level). The entries are an ordered list (`role="list"`, so Safari keeps it a list), newest first, each a list item that reads the actor\'s name, the time, the label and the value; the time is a `<time>` element with the ISO date in `dateTime`. Avatars, the rail and its markers are hidden; the name says who, and the first entry\'s ring is decoration. The Dot is decorative, so a tone is never the only cue: the value says it in words. A folded list ends with a button, "Show all 6 changes" or "Show less", with `aria-expanded` and `aria-controls` pointing at the list; focus stays on it as the list opens and folds. When the open list scrolls, its window is a `group` named by the title and takes focus, so the keyboard can scroll it. Under reduced motion the list takes its size at once. An old value is a `<del>`, struck out, and read with the new one as "Stage: from Interview to Offer" (`changeFrom`, `changeTo`).',
    keyboard: [
      { keys: ['Tab'], action: 'Moves to the scrolling list, when it scrolls, then to Show all or Show less.' },
      { keys: ['Enter', 'Space'], action: 'On the button: opens or folds the list.' },
      { keys: ['↑', '↓'], action: 'On the scrolling list: scrolls it.' },
    ],
  },
  'connect-apps': {
    summary:
      'In a Dialog the panel is a modal `dialog` named by its title and described by a hidden "Browse, search and connect apps and skills"; it traps focus, opening it puts focus in the search, and closing it returns focus to the trigger. In the bottom Sheet focus goes to the panel itself when it opens (not the grip\'s Close button or the search), so a phone\'s keyboard doesn\'t cover the sheet. In place (`trigger={null}`) it is a `region` named by its heading; with `onOpenChange` its header ends in the same "Close" button as the Dialog\'s, which reports the close and leaves showing the trigger again, and focus with it, to the app. The search is a `searchbox` named "Search across apps and skills" with `aria-keyshortcuts="/"`; the "/" drawn in it is hidden. The chips are a `radiogroup` named "Categories", each a `radio` with `aria-checked`, the picked one the only tab stop (All when the pick is in More, including a pick that moved there because the line got too narrow). The chips stay on one line: those that don\'t fit leave the radiogroup for More\'s menu, and an invisible measuring copy of them is `aria-hidden` and `inert`. More is a menu button (`aria-haspopup="menu"`, `aria-expanded`) whose rows are `menuitemradio`s; with one of them picked the chip reads "Storage selected". While anything is connected, the first radio is the connected pill, named "3 connected: Notion, GitHub, Figma"; its logos are hidden, and the divider after it is decorative. Picked, it stays (at "0 connected" if the last app disconnects) until another chip is picked, so the tab stop doesn\'t vanish. Each section\'s list is a `ul` named by its heading, View all is named "View all, This Mac" and, as it goes, hands focus to the first row it showed. Logos are hidden; each row\'s button names the app: "Connect Google Drive", "Connecting Google Drive" (`aria-busy` while it spins, and focus stays on it), "Connected, Google Drive" (a menu button with Manage and Disconnect), "Retry connecting Dropbox" (described by the failure shown in the row) and "Open settings for Location". The panel\'s own polite `status` region reads the result count 400 ms after the search or the filter changes ("12 apps", "No apps found"), only when it changed, and "Connected Google Drive" or "Disconnected Google Drive"; failures are read from an assertive region. While loading, the list is `aria-busy`. Descriptions are muted text at 4.5:1. Reduced motion drops the fade on rows View all adds.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through the search, the toolbar action, the chip group (one stop, the connected pill first in it), More, each View all and each row\'s button.' },
      { keys: ['←', '→', '↑', '↓'], action: 'In the chips: moves focus to the previous or next chip, wrapping at the ends; it doesn\'t pick. ← and → follow the reading direction.' },
      { keys: ['Home', 'End'], action: 'In the chips: moves focus to the first chip (the connected pill, or All) or to the last.' },
      { keys: ['Enter', 'Space'], action: 'On a chip: picks it. On More: opens its menu, where ↑ and ↓ move and Enter picks a category. On a row\'s button: connects, retries, opens settings, or opens the Connected menu.' },
      { keys: ['/'], action: 'Anywhere in the open panel but a text field or a menu: moves focus to the search.' },
      { keys: ['Esc'], action: 'Closes an open menu first, focus back on its button. In the search with text in it: clears the text, and the panel stays open. Otherwise closes the Dialog or the Sheet, focus back on the trigger; in place it does nothing.' },
    ],
  },
  'comments-thread': {
    summary:
      'The threads are a list named "Comments" (`comments` in SatinLabels), replies a nested list under their root. Each comment is an `<article>` with `tabIndex={-1}`, named by its author and full date, "Comment by Marta Nowak, Monday, November 16, 2026 at 9:40 AM"; the visible time is Free\'s RelativeTime, whose short text is hidden from screen readers. Avatars are hidden; the name says who. An agent\'s "Agent" badge is text, read after its name. A mention is a tab stop; its tooltip, opened on focus or hover, describes it with the full name (the avatar in it hidden). Edit is a button next to Reply on your own comments, and "(me)" after your name is read with it. The ⋯ button is named "Actions for comment by Marta Nowak" and opens a menu with Delete. With `title` the thread is a region named by its heading, and the count in the Badge is read as "5 comments". The composer\'s field is named "Comment" (a reply\'s "Reply to Jon Park"); Send stays `aria-disabled` while it is blank. The formatting toolbar sits inside the field at its bottom, with Send at the other end: Free\'s Toolbar (`role="toolbar"`, "Formatting"), one tab stop; its icon buttons are named Bold, Italic, Code, Bulleted list and Link, with `aria-keyshortcuts` and a tooltip with the keys, and a press keeps focus and the selection in the field. Formatting is markdown in the text, so a screen reader reads the marks as written. Its @ menu is the Prompt bar\'s: focus stays in the field, which has `aria-autocomplete="list"`, `aria-controls` and `aria-activedescendant` while rows show, and a status region counts the suggestions. A comment being sent is `aria-busy`, with a Spinner named "Sending". After a failed send focus moves to Retry, described by "Not sent"; after Discard it goes back to the composer. After Delete focus moves to the next comment, or the composer; the toast with Undo is read out like any toast, and Undo puts focus on the restored comment. A failed edit reopens the field with its error under it, `aria-invalid`, and the error describes the field (`aria-describedby`). New comments fade in 4px; reduced motion turns it off. New comments are not announced; when others\' comments arrive live, say so from your own status region.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through mentions, Reply and Edit, the ⋯ buttons, Retry and Discard, the composer, its formatting toolbar and Send.' },
      { keys: ['Ctrl+Enter', '⌘Enter'], action: 'In a composer or the edit field: sends, or saves the edit.' },
      { keys: ['⌘B', '⌘I', '⌘E', '⌘K'], action: 'In a composer: wraps the selection in bold, italic or code marks, or as a link with its address selected (Ctrl off Apple).' },
      { keys: ['←', '→'], action: 'In the formatting toolbar: moves between its buttons.' },
      { keys: ['Enter'], action: 'In a composer: a new line. With the @ menu open: inserts the highlighted person.' },
      { keys: ['@'], action: 'At the start or after a space: opens the mentions menu; the text typed after it filters it.' },
      { keys: ['↑', '↓'], action: 'In the @ menu: moves the highlight, wrapping at the ends.' },
      { keys: ['Tab'], action: 'In the @ menu: inserts the highlighted person.' },
      { keys: ['Backspace'], action: 'Right after a mention: removes all of it.' },
      { keys: ['Esc'], action: 'Closes the @ menu first; then closes a reply composer (focus back on Reply) or cancels an edit.' },
      { keys: ['Enter', 'Space'], action: 'On the ⋯ button: opens the menu with Delete; Enter picks it.' },
      { keys: ['F8'], action: 'Moves to the toast after a delete, to reach Undo (the Toaster\'s hotkey).' },
    ],
  },
  'people-picker': {
    summary:
      'Combobox\'s roles, with people in them: each option is named by the person and their role, "Marta Nowak, Hiring manager" (a hidden comma joins them; the avatar is hidden). Recent and every titled group are `group`s named by their headers. While a search runs the last results stay, narrowed by the query; one that takes longer than 300 ms marks the list `aria-busy`. "Searching…", "No one matches" or a failed search are read out from a `status` region. A disabled person is `aria-disabled`. Each chip has a "Remove <name>" button; after a removal focus moves to the chip that takes its place, or to the field. The "+N" chip is a button named "Show N more"; it shows the rest and moves focus to the first of them. With `allowEmails`, the list ends with an option named "Add “…”" for a typed address; a pasted or typed list is added at once and "Added 3 people. 1 address isn\'t valid." is read from a `status` region. An invalid address\'s chip is red and read as "…, not a valid email address", so colour is never the only cue; a chip\'s adornment (an "External" badge) is read with its name. With `variant="input"` the field itself is the `combobox` (an `input` with `aria-autocomplete="list"`, `aria-expanded`, `aria-controls` and `aria-activedescendant`), so the caret never leaves it: typing opens the `listbox` under it, picked people leave the list, and Escape closes the list without closing a Dialog around it.',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'On the field: opens the list and focuses the search.' },
      { keys: ['A–Z'], action: 'In the search: filters by name, role and email, ignoring accents, or runs `search` after a pause. With `variant="input"`, typing in the field opens the list.' },
      { keys: [',', ';'], action: 'With `variant="input"` and `allowEmails`: after an address, adds it as a chip. Without an `@` the comma is typed.' },
      { keys: ['⌫'], action: 'With `variant="input"`, in the empty field: removes the last chip; focus stays in the field.' },
      { keys: ['⌘V', 'Ctrl+V'], action: 'With `allowEmails` and `multiple`: a pasted list of addresses is added as chips at once.' },
      { keys: ['↑', '↓'], action: 'Moves the highlight across the groups, wrapping at the ends.' },
      { keys: ['Enter'], action: 'Picks the highlighted person and, with `multiple`, drops one already picked; a single pick closes the list.' },
      { keys: ['Esc'], action: 'Closes the list and returns focus to the field.' },
      { keys: ['Tab'], action: 'Out of the field, through the chips\' remove buttons and the "+N" chip.' },
    ],
  },
  'tag-picker': {
    summary:
      'Combobox\'s roles, with tags in them: each option is named by the tag and its description, "Bug, Something isn\'t working" (a hidden comma joins them); the badge is plain text, so its colour is never the only cue. Recent and every titled group are `group`s named by their headers. While a search runs the last results stay, narrowed by the query; one that takes longer than 300 ms marks the list `aria-busy`. "Searching…", "No tags match" or a failed search are read out from a `status` region. A disabled tag is `aria-disabled`. With `onCreate` the list ends with an option named "Create tag “…”"; while the tag is being made it is `aria-busy`, and a failure is read once from a `status` region and shown under the row, which stays to try again. Each badge in the field has a "Remove <name>" button; after a removal focus moves to the remove button of the badge that takes its place, or to the field. The "+N" badge is a button named "Show N more"; it shows the rest and moves focus to the first of them. A disabled field disables every button in it.',
    keyboard: [
      { keys: ['Enter', 'Space'], action: 'On the field: opens the list and focuses the search.' },
      { keys: ['A–Z'], action: 'In the search: filters by name and description, ignoring accents, or runs `search` after a pause.' },
      { keys: ['↑', '↓'], action: 'Moves the highlight across the groups and the create row, wrapping at the ends.' },
      { keys: ['Enter'], action: 'Picks the highlighted tag and, with `multiple`, drops one already picked; a single pick closes the list. On the create row, makes the tag and picks it.' },
      { keys: ['Esc'], action: 'Closes the list and returns focus to the field.' },
      { keys: ['Tab'], action: 'Out of the field, through the badges\' remove buttons and the "+N" button.' },
    ],
  },
  'product-card': {
    summary:
      'The card is a `group` named by the product\'s title (the title is a `p`, so it doesn\'t break the page\'s heading order; with `href` it holds a link). The image\'s alt is "<title>, <colour>" (`productImageAlt`). Colour and Size are each a `radiogroup` (Radix) named "Colour" and "Size", with one tab stop each. A swatch is named by its colour ("Black"); a size by its label, with the stock when it is low ("M, only 3 left"). Sold-out behaviour, chosen and the same everywhere: a sold-out colour or size stays in its group, focusable, `aria-disabled`, drawn crossed through and named "XL, sold out" (`productOptionSoldOut`); selecting it is refused, so neither a click nor the arrow keys move the choice there, and it never reaches `onSelect`. A size the chosen colour doesn\'t come in is handled the same way and named "S, not available in this colour" (`productOptionUnavailable`). Nothing is a silently disabled control: the reader always hears why. While the choice can\'t be added, Add to cart stays focusable with `aria-disabled` and is described by the line under it that says why ("Sold out", "Not available in this colour", "Choose a size"). While it adds, the button is `aria-busy`, then says "Done". If `onAdd` fails, "Couldn\'t add to cart" is read from a polite `status`. After a choice, the new price is read once from a polite live region ("€59, was €79"); it is not read on first render and not animated. On a sale the old price is struck through on screen and read "was €79". Quick view is a modal Dialog titled by the product: it traps focus, Esc closes it, and focus returns to the Quick view (or Choose options) button. A compact card has no sizes or Add to cart of its own: with `quickView` or `onQuickView`, Choose options leads to them; with neither, there is no button and the title link (`href`) is the route to the product. `loading` sets `aria-busy` and names the card "<title> Loading"; `disabled` sets `aria-disabled` and disables every control.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through the title link, the Colour group (to the chosen swatch), the Size group (to the chosen size, or the first), Add to cart and Quick view.' },
      { keys: ['←', '→', '↑', '↓'], action: 'In a group: moves to the previous or next option and selects it, wrapping at the ends; ← and → follow the reading direction. On a sold-out or unavailable option focus lands but the choice stays where it was.' },
      { keys: ['Space'], action: 'Selects the focused option, unless it is sold out or unavailable.' },
      { keys: ['Enter', 'Space'], action: 'On Add to cart: adds the chosen variant. On Quick view or Choose options: opens Quick view.' },
      { keys: ['Esc'], action: 'Closes Quick view and returns focus to the button that opened it.' },
    ],
  },
  'rich-text-editor': {
    summary:
      'The editable area is a `div` with `contenteditable`, `role="textbox"` and `aria-multiline`, named by the label through `aria-labelledby` (a FormField\'s label too; with neither, `aria-label` or "Text editor", `richTextEditor` in SatinLabels). Clicking the label focuses it. The hint or the error and the count describe it (`aria-describedby`); an error sets `aria-invalid`, a required FormField `aria-required`. The placeholder is its `aria-placeholder`, and the visible one is hidden from screen readers. Headings, lists, quotes, tables and links are real elements, so a screen reader moves through them as on a page. A mention reads as its text, "@Tara Mendes". Read-only stays in the tab order with `aria-readonly`, and its text can be selected and copied; disabled leaves the tab order and is `aria-disabled`. The focus ring is drawn on the field while the editable area has focus. The formatting toolbar is Free\'s Toolbar (`role="toolbar"`, "Formatting"), one tab stop before the text, its toggles with `aria-pressed` that follow the selection; the text has `aria-keyshortcuts="Alt+F10"` to reach it. The bubble over a selection is a toolbar too, out of the tab order, shown for pointer selections; ⌥F10 opens it from the keyboard when there is no fixed toolbar. With `mentions` or `commands` the editable area has `aria-autocomplete="list"`; while the menu lists rows it points at the listbox with `aria-controls` and at the highlighted option with `aria-activedescendant`, and focus stays in the text. A polite status region says how many suggestions there are, "No results", and which mention went in or out. An input method\'s text (Japanese, Chinese, Korean) never opens a menu, and its Enter confirms the composition, not a pick. The bubble and the link popover are popover layers, so inside a modal Dialog they take presses and focus and Escape closes them first; the bubble never takes focus on its own, the link popover moves it to its address field. They fade in; reduced motion turns that off. Known gap: inside a table, Tab moves between cells, listed on the Accessibility page.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves focus to the toolbar, then the text, then out. In a table, moves to the next cell instead; ⇧Tab to the previous one.' },
      { keys: ['⌥F10'], action: 'In the text: moves to the toolbar\'s first item, or opens the selection bubble when there is no toolbar.' },
      { keys: ['→', '←', 'Home', 'End'], action: 'In a toolbar: ← and → move between its items, wrapping at the ends; Home and End go to the first and the last.' },
      { keys: ['Esc'], action: 'In the bubble or the link popover, or with the bubble up: closes it and goes back to the text with its selection; a Dialog around the editor stays open. In the formatting toolbar: goes back to the text, except inside a Dialog, where it closes the Dialog as Escape does on any control in one.' },
      { keys: ['⌘B', '⌘I', '⌘⇧X', '⌘E'], action: 'Bold, italic, strikethrough, inline code on the selection or what is typed next. Ctrl for ⌘ off Apple.' },
      { keys: ['⌘⇧8', '⌘⇧7'], action: 'A bullet or a numbered list.' },
      { keys: ['⌘K'], action: 'Opens the link popover under the selection; Enter applies the address.' },
      { keys: ['⌘Z', '⌘⇧Z'], action: 'Undoes and redoes the last edits.' },
      { keys: ['Enter'], action: 'A new paragraph, or a new list item; on an empty list item, leaves the list.' },
      { keys: ['⇧Enter'], action: 'A line break in the same paragraph.' },
      { keys: ['@', '/'], action: 'At a block\'s start or after a space: opens the mentions or the commands menu.' },
      { keys: ['↑', '↓'], action: 'Menu open: moves the highlight, wrapping.' },
      { keys: ['Enter', 'Tab'], action: 'Menu open: inserts the highlighted mention, or runs the highlighted command.' },
      { keys: ['Esc'], action: 'Menu open: closes it until the next trigger. With no menu open the editor doesn\'t take it, so a Dialog around it closes.' },
      { keys: ['⌫'], action: 'Right after a mention: removes all of it.' },
    ],
  },
  'diff-viewer': {
    summary:
      'The lines sit in a `region` named after the file ("satin.config.ts changes"); in the split code view, two regions, "satin.config.ts before" and "… after". In code mode each region is focusable (it scrolls sideways) and draws the 2px action/focus-ring edge inside. Line numbers and the "+" / "−" signs are hidden from screen readers; an added or removed line starts with a visually hidden "added" or "removed", so the change is never colour alone. Marked words are a tint only: the line already says it changed. The "+8 −3" badges are hidden and read once as "8 additions, 3 deletions". A collapsed run is a `button` named "Show 12 unchanged lines"; pressed, it is replaced by the lines and focus moves to the first of them (programmatically focusable, no scroll), so nothing is lost. It sits in the DOM between the lines around it (in split, inside the Before region), so it is read and tabbed to in place. Over the input cap each side shows its first 200 lines and a "Show 200 more lines" button that works the same way. Between precomputed hunks, "14 unchanged lines" is plain text, read in place. The view switch is a SegmentedControl named "Diff view"; under 560px wide the Split segment is `aria-disabled`, stays in the arrow-key order, is described by "Too narrow for side by side" (`aria-describedby`) and shows it in a Tooltip on keyboard focus and hover; it takes no hover or pressed fill, keyboard focus keeps the ring. Copy is a button whose label turns to "Copied" for 1.5 s in a polite live region, as in CodeBlock. Word tint: text/default on it is 12.7:1 (added) and 12.5:1 (removed) in Light, 11.3:1 and 11.7:1 in Dark (checked by hand from the tokens). New rows fade in; under reduced motion they appear at once.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves to the view switch, Copy, then each scrolling region followed by its own "Show unchanged lines" rows, in reading order.' },
      { keys: ['←', '→'], action: 'In a focused region: scrolls the code sideways (in split, both sides together). On the view switch: moves between Unified and Split.' },
      { keys: ['Enter', 'Space'], action: 'Selects the focused view, copies, or opens a collapsed run and moves focus to its first line.' },
    ],
  },
  'date-availability': {
    summary:
      'Calendar\'s grid, one tab stop, with each day a `button` named by its full date and what it offers: "Thursday, November 26, 2026, 3 free slots", or why it can\'t be picked ("…, Fully booked", or the app\'s `reason`). A full day has `aria-disabled` instead of `disabled`, so the arrow keys reach it and its tooltip opens there; Enter and clicks do nothing. The dots are hidden from screen readers, and the tooltip isn\'t added as a description, since the name already says it. Few slots read as a ring, not only a colour. Translate the words with `availabilitySlots`, `availabilityFreeSlots`, `availabilityFull` and `availabilityDay` in SatinLabels.',
    keyboard: [
      { keys: ['←', '→'], action: 'Moves a day back or forward, onto full days too, turning the month when needed; mirrored right to left.' },
      { keys: ['↑', '↓'], action: 'Moves a week back or forward.' },
      { keys: ['Page Up', 'Page Down'], action: 'Moves a month back or forward.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or the last day of the week (from the locale, or `weekStartsOn`).' },
      { keys: ['Enter', 'Space'], action: 'Picks the focused day if it has free slots.' },
      { keys: ['Esc'], action: 'Closes the open tooltip; in AvailabilityDatePicker, a second Esc closes the calendar and returns focus to the field.' },
    ],
  },
  resizable: {
    summary:
      'Each handle is a focusable `separator` (`aria-orientation` across the group\'s direction) named "Resize Navigation" after the panel before it (its `label`, else its `id`; `resizePanel` in SatinLabels, or the handle\'s own `label`). Its value is that panel\'s size in % of the group, with `aria-valuemin` (its folded size when collapsible, else its `minSize`) and `aria-valuemax`, both as far as the panel after the handle lets it go, so End lands on the maximum; and `aria-controls` points at it. Everything a drag does works from the keys too. A collapsed panel has `data-collapsed`, and is `inert` at size 0 so nothing hidden takes focus. The panels have no role of their own: give each a landmark or a heading inside (a `nav`, an `aside`).',
    keyboard: [
      { keys: ['Tab'], action: 'Moves to the next handle, in page order.' },
      { keys: ['←', '→'], action: 'Horizontal group: shrinks or grows the panel before the handle by 1% of the group; mirrored right to left. Shift: 10%.' },
      { keys: ['↑', '↓'], action: 'Vertical group: shrinks or grows the panel above the handle by 1%. Shift: 10%.' },
      { keys: ['Home', 'End'], action: 'Takes the panel before the handle to its minimum or its maximum (as far as the next panel allows).' },
      { keys: ['Enter'], action: 'Folds the collapsible panel beside the handle (the one before it, else the one after), and opens it again at the size it had.' },
    ],
  },
  'tree-view': {
    summary:
      'A WAI-ARIA `tree` named by its `aria-label` or `aria-labelledby`, of `treeitem`s with `aria-level`, `aria-setsize` and `aria-posinset`; a folder has `aria-expanded` and holds its rows in a `group`. Each row is named by its label and count only, not the rows inside it. The tree is one tab stop (roving tabindex), landing on the selected row or the last one focused. Single selection sets `aria-selected`; multiple sets `aria-checked` (`true`, `false` or `mixed`) on each row, whose checkbox is drawn only (no focus, hidden from screen readers), so there is no control inside a control. A folded folder\'s rows are `inert`, and folding a folder with focus inside moves focus onto it. Disabled rows are `aria-disabled`: reachable, not selectable. Checking a folder leaves its disabled rows as they are, so a folder with a disabled unchecked row stays `mixed`; that is by design, since the folder isn\'t all checked. The focus ring is drawn inside the focused row in `action/focus-ring`.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves into the tree, onto the selected or last focused row, and on out.' },
      { keys: ['↑', '↓'], action: 'Moves to the row above or below.' },
      { keys: ['→'], action: 'Opens a folded folder; on an open one, moves to its first row. Mirrored right to left.' },
      { keys: ['←'], action: 'Folds an open folder; elsewhere, moves to the parent folder. Mirrored right to left.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or the last row on screen.' },
      { keys: ['Space'], action: 'Selects the row, or checks and unchecks it (a folder with everything in it).' },
      { keys: ['Enter'], action: 'Runs `onAction`; without it, opens or folds a folder, and selects (or checks) a file.' },
      { keys: ['*'], action: 'Opens every folder at the focused row\'s level.' },
      { keys: ['a–z'], action: 'Moves to the next row whose name starts with the letters typed.' },
    ],
  },
  'api-keys': {
    summary:
      'A `table` named by `label` ("API keys" by default, or the `title` when it is a string), with a column header per column; the Revoke column\'s header ("Actions") is for screen readers only. The masked key\'s bullets are hidden; it is read as "Key starts with sat_live_4f2a". Expiry Badges say it in words ("Expires in 5 days", "Expired"), so colour is never the only cue. Each Revoke is a button named "Revoke Production CI"; while its request runs it is `aria-busy` and doesn\'t open again. Narrow, the rows are a `list` with the same name and the same controls. Create key opens a `dialog` named "Create API key", focus on Name: the Name field is `required`; Scopes is a `group` named by its legend; errors show on submit, mark the field `aria-invalid` (the fieldset points `aria-describedby` at its error) and focus the first to fix. Create is `aria-busy` while the key is on its way; until it settles the dialog stays open: Cancel is `aria-disabled`, the close button is gone and Escape does nothing. The reveal step renames the dialog ("Copy your new key"), describes it with the key\'s name, focuses the secret (a `textbox` with `aria-readonly` that wraps, so the whole key is in view; it selects itself on focus and is described by the note to store it) and reads out "Key created". Copy announces "Copied" from a live region in the button; a refused clipboard selects the key and says how to copy it. A click outside doesn\'t close this step. On close (Escape, the close button, Done) focus returns to Create key. Revoke opens an `alertdialog` named "Revoke “Production CI”?", focus on Cancel; while the revoke runs it stays open the same way (Cancel `aria-disabled`, no close button); after it, focus goes to the next row\'s Revoke (or the one before, or Create key) and "Production CI revoked" is read out from the page\'s `status` region once the dialog has gone. One `status` region speaks at a time: the open dialog\'s (a modal dialog hides the page) or the page\'s, the same words again in a new node so they are read again. The new row\'s highlight is opacity only and doesn\'t show under reduced motion; the dialog\'s steps swap with a fade, instant under reduced motion.',
    keyboard: [
      { keys: ['Tab'], action: 'Through Create key and each row\'s Revoke; in a dialog, through its fields and buttons; focus stays in the dialog.' },
      { keys: ['Space'], action: 'On a scope: ticks or unticks it.' },
      { keys: ['Enter'], action: 'In Name: submits the form. On a button: presses it.' },
      { keys: ['Esc'], action: 'Closes the dialog, unless a request is on its way. On the reveal step it closes and forgets the secret.' },
    ],
  },
  'share-dialog': {
    summary:
      'A `dialog` named by its title. The People picker is named "People to invite"; it is a text field you type into (a `combobox` input whose list opens as you type, so focus never leaves it). A picked outsider\'s chip reads "External" with the name, and an invalid address marks the field `aria-invalid`; either note sits under the whole invite row and describes the picker (`aria-describedby`). After a pick the query clears, so the next name can be typed at once. Once someone is picked the footer\'s Done reads Send; it is the same button, so focus on it is kept. While an address is invalid Send is `aria-disabled` and described by the note; while the invite is on its way it is `aria-busy`. After sending, focus goes back to the picker and the button reads Done again; the dialog stays open. "People with access" is a list named by its heading; each member\'s role control is a menu button named "Role for Theo Park: Editor", its menu holds the roles as `menuitemradio`s (`aria-checked`) and a separate "Remove access" `menuitem`. The owner\'s row has no control. A busy role change or removal marks the button `aria-busy` and its menu stays shut until it settles; a failure is shown under the row and points `aria-describedby` at it. After a removal focus moves to the next row\'s menu button (or the one before, or Undo, or Done) and "Theo Park no longer has access. Undo is in their place in the list." is read out; Undo is a button named "Undo removing Theo Park", and after it focus returns to that person\'s menu button. Undo stays inside the dialog because a Toast is hidden and unreachable behind a modal dialog. General access is a menu button like each person\'s role, named by the heading and the current choice ("General access Restricted") and described by the summary sentence; its menu is a radio group, and so is the link role\'s next to it; switching access reads the new sentence out from the `status` region (the sentence itself isn\'t a live region, so a removal isn\'t read twice); the link icon\'s amber tone is never the only cue. Copy link announces "Copied" or "Couldn\'t copy. Try again." from a live region in the button. Invites, role changes, removals, restores and access changes are read out from one `status` region, the same words again in a new node so they are read again. Requests that settle after the dialog closed are dropped.',
    keyboard: [
      { keys: ['Tab'], action: 'Through the picker, the invite role, the message, each member\'s menu button, general access, the link role, Copy link and Done (or Send); focus stays in the dialog.' },
      { keys: ['Enter', 'Space'], action: 'On a member\'s button: opens the role menu.' },
      { keys: ['↑', '↓'], action: 'In the role menu: moves between the roles and Remove access.' },
      { keys: ['Enter'], action: 'In the role menu: picks the role or removes access. In the picker: picks the highlighted person or adds the typed address.' },
      { keys: [',', ';'], action: 'In the picker, after an address: adds it as a chip.' },
      { keys: ['⌫'], action: 'In the empty picker: removes the last chip.' },
      { keys: ['⌘V', 'Ctrl+V'], action: 'In the picker: a pasted list of addresses is added at once.' },
      { keys: ['Esc'], action: 'Closes the open menu or the picker\'s list (the dialog stays), then the dialog, returning focus to the Share button.' },
    ],
  },
  'permissions-matrix': {
    summary:
      'A `grid` named by `label` ("Permissions" by default), with `aria-rowcount` and `aria-colcount`. The header row holds a `columnheader` per role named with its member count ("Manager 5 members"; the description is its Tooltip); each permission row starts with a `rowheader` holding its name and description, and each group row with a button named by the group with `aria-expanded`, followed by a summary cell per role whose "3 of 5" is read to screen readers only. Every cell is a Checkbox named "Manager: Delete projects". A changed cell is described as "Unsaved change" (the dot is hidden from screen readers), and the footer\'s text says how many there are. A locked cell is `aria-disabled` (cursor not-allowed) and stays focusable, its reason as its description and its Tooltip (on the box\'s keyboard focus too); a cell granted because another permission needs it is described "Included with Manage payment methods" and can still be unchecked. When a toggle grants or revokes another cell through `requires`, a polite `status` region says what changed and for which role; it also reads out "Changes saved", a failed save\'s message and "Changes discarded". Reset and Save changes stay focusable (`aria-disabled`) when there is nothing to do, so focus never drops after a save; Save is `aria-busy` while saving. Below `sm` the first column narrows to 140px and the permission\'s name and description ellipse; the row header still reads them whole, and a Tooltip shows them on hover and keyboard focus. The unsaved dot is text/muted, over 3:1 on the card in both themes. Rows a group shows fade in; under reduced motion they appear at once.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves into the grid, onto the last cell focused, then to Reset and Save changes. The grid is one tab stop.' },
      { keys: ['←', '→', '↑', '↓'], action: 'Moves one cell, through column headers, row headers, group buttons and summaries; mirrored right to left. Focus scrolls clear of the sticky header and column.' },
      { keys: ['Home', 'End'], action: 'The first or last cell of the row; with Ctrl or ⌘, the first or last cell of the grid.' },
      { keys: ['Page Up', 'Page Down'], action: 'Moves about a screenful of rows up or down.' },
      { keys: ['Space'], action: 'On a checkbox: grants or revokes, with what `requires` brings along. A locked cell doesn\'t change.' },
      { keys: ['Enter', 'Space'], action: 'On a group\'s button: folds or opens the group; focus stays on the button.' },
    ],
  },
  'onboarding-checklist': {
    summary:
      'The checklist is a `region` named by its title, not a dialog: nothing is trapped and the page stays usable around it. "2 of 5 completed" is the label of a `progressbar` whose value reads the same. Each step is an Accordion header, a button with `aria-expanded`; a done step\'s name ends in "done" (the strike through its title is only for the eye), a skipped one shows "Skipped", an optional one carries an "Optional" badge. The circle is decoration, hidden from screen readers and not a control: a step is done with "Mark as done" (or "Skip"), and undone with "Mark as not done". When the open step gets done, the next step not done opens and its header takes focus (only if focus was in the checklist, so an action that went elsewhere keeps it), and a polite `status` region reads "Invite your team done. 3 of 5 completed." (each time in a new node, so the same words are read again). An action that returns a promise keeps its button focused and `aria-busy` while it runs. Finishing reads "You\'re all set" and moves focus to Dismiss. Dismissing removes the checklist with the focus in it, so `onDismiss` should move focus somewhere that stays (the demo moves it to Reset demo, which brings the checklist back). Done circles use the focus ring\'s blue, 3:1 on the card in both themes. The minimise button (a dash; a chevron down while folded) is named "Collapse checklist" or "Expand checklist" with `aria-expanded`; floating, the panel and the pill swap, the hidden one `inert` and `aria-hidden`, and focus moves to whichever shows. Under reduced motion the steps open and fold, the panel and pill swap and the finish check appears at once.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through the ⋯ menu, the minimise button, each step header and the open step\'s buttons.' },
      { keys: ['↑', '↓'], action: 'Between step headers; Home and End to the first and last.' },
      { keys: ['Enter', 'Space'], action: 'On a header: opens the step, or folds it. On the minimise button: collapses or expands the checklist (floating: into the pill and back). On the pill: opens the panel.' },
    ],
  },
  'file-preview': {
    summary:
      'The preview is a modal `dialog` named by the file name, so opening it and changing files both read the name. On open, focus goes to the preview itself, a focusable `region` named "Preview of Brief — Q1 launch.pdf", so the arrow keys scroll and switch at once and no tooltip pops up; it is focused with `preventScroll`, so a scrollable `container` never moves. One polite `status` reads "2 of 4, Brief — Q1 launch.pdf" as files change, and the new zoom ("150%") after a zoom button or key, not after the wheel, which would flood it; the same words twice are read twice. Each picture has its `alt` (the name by default); a document\'s pages read "Brief — Q1 launch.pdf, Page 2". While a picture loads the region is `aria-busy` and the Spinner is hidden from screen readers. Previous file and Next file stay focusable at the ends with `aria-disabled`. The zoom group is a `group` named "Zoom": Zoom out and Zoom in turn `aria-disabled` at 25% and 400%, the zoom between them is plain text (the status reads it out), and Fit is a toggle (`aria-pressed`) that is on while the picture fits. The document pager reuses Attachment preview\'s: Previous section and Next section (`aria-disabled` at the first and last page, so focus stays), and "Page 2 of 6" as a polite live text. Escape and Close give focus back to the element that opened the preview. The previewer is dark in both themes: its text and icons use the dark tokens on a solid scrim of the dark canvas, so nothing of the page reads through (text 4.5:1, icons and the focus ring 3:1). The new file fades in, opacity only; a zoom from a button eases with a transform, keys and the wheel are instant, and under reduced motion nothing moves.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through the top bar (zoom, Download, Close), the preview, Previous and Next, and the document pager.' },
      { keys: ['←', '→'], action: 'Previous and next file (swapped right to left). While a zoomed preview can still scroll sideways and has focus, they pan it instead.' },
      { keys: ['↑', '↓'], action: 'In the preview: scroll it; Page Up, Page Down, Home and End too.' },
      { keys: ['+', '='], action: 'Zoom in one step.' },
      { keys: ['−'], action: 'Zoom out one step.' },
      { keys: ['0'], action: 'Fit to the screen (a document: to the width).' },
      { keys: ['Ctrl', 'Wheel'], action: 'Zoom at the pointer (⌘ on a Mac; a trackpad pinch too).' },
      { keys: ['Esc'], action: 'Closes the preview and returns focus to what opened it.' },
    ],
  },
  'pricing-table': {
    summary:
      'Each plan is a Card, a `group` named by the plan and its badges ("Pro Recommended", "Starter Current plan"). The billing switch is a SegmentedControl named "Billing period", its segments radios; the savings Badge sits next to it as text. The rolling price digits are hidden from screen readers, and an `sr-only` line reads the price whole ("$12 per seat per month"); the line under it ("Billed yearly, $192") is plain text. One polite `role="status"` for the whole table reads the edited card\'s new total as the seats change ("$90 a month for 6 seats"), in a new node each time, so the same words are read again. The seats field is a spinbutton named "Seats" by `aria-label` (the word "seats" after it is hidden from screen readers), with its limits as `aria-valuemin` and `aria-valuemax` and the range ("3–50 seats") as its description. Each button says what it does with the plan\'s name ("Upgrade to Team", "Downgrade to Starter", "Contact sales"); the current plan\'s, "Current plan", is `aria-disabled`: it does nothing but stays in the tab order, so its name is still found. "Compare all features" is a button with `aria-expanded` (and `aria-controls` while open). The comparison is a `table` captioned "Compare all features": a `columnheader` per plan, a `rowheader` (`scope="rowgroup"`) per group and per feature, and a check or a dash read as "Included" or "Not included". A term with a `tooltip` is a button that shows it on hover and on keyboard focus; the Tooltip stays open while Tab scrolls the term into view (Radix closes tooltips on scroll otherwise), and closes on blur or Escape. Under 480px wide the table shows one plan: a Select labelled "Plan" above it picks which, and the table keeps its headers (Feature, the plan\'s name). The table fades in as it opens; under reduced motion it appears at once.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through the billing switch, each card\'s Seats field and button, Compare all features, then (narrow) the Plan select and the terms with a tooltip in the table.' },
      { keys: ['←', '→', '↑', '↓'], action: 'On the billing switch: moves focus between Monthly and Annual. It doesn\'t select.' },
      { keys: ['↑', '↓'], action: 'In Seats: one seat more or fewer; Page Up and Page Down by ten, Home and End to the plan\'s limits.' },
      { keys: ['Enter', 'Space'], action: 'Selects the focused billing segment, chooses a plan, or opens and closes the comparison.' },
    ],
  },
  'usage-meter': {
    summary:
      'Each row is a `group` named by its label, so an action such as "Upgrade" is heard inside "Monthly runs". The bar is Free Progress, a `progressbar` named by the label with `aria-valuenow` and `aria-valuemax` in the metric\'s own units; past the limit the bar is clamped to it, but `aria-valuetext` reads the real amount and the status: "115% of Seats used, 23 of 20 seats, Over by 3 seats", "84% of AI credits used, 8,420 of 10,000 credits, Nearing limit, resets Jan 1". The status is never colour alone: the amber and red fills come with a "Nearing limit", "Limit reached" or "Over limit" Badge (a tone fg on its own tone bg) and the "90% used" or "Over by 3 seats" line in text/muted. An unlimited metric has no progressbar; "Unlimited" is plain text. The action is the app\'s own control, named by its words, and shows only from nearing on; the row itself takes no click, so nothing in it works by mouse alone. The compact meter is the trigger of a Tooltip with the full numbers and the reset date, which opens on hover and on keyboard focus: with `href` a link and with `onClick` a button, named by the label and described by the full reading (a link\'s content would put the bar\'s value into its name); otherwise a focusable `group` named by the label, holding the progressbar. Its focus ring is the 2px action/focus-ring outline, 2px off. The group is a Card, a `group` named by its title, with a decorative hairline between meters. Nothing is announced: usage changes are the app\'s to announce. The bar\'s slide and colour fade are Progress\'s; under reduced motion they are instant.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves to each row\'s action (from nearing on), the group\'s footer, and the compact meter, which shows its Tooltip.' },
      { keys: ['Enter'], action: 'Compact meter as a link or a button: follows it or runs `onClick`.' },
      { keys: ['Esc'], action: 'Closes the compact meter\'s Tooltip.' },
    ],
  },
  'inline-edit': {
    summary:
      'At rest the value is a `button` named by `label`, the shown text (or the placeholder, or "empty") and "Edit": "Title, Northwind renewal. Edit". It sits inside a heading or a description list as phrasing content, so an `h1` around it stays a valid heading. Editing, it is a bare `input` (`textarea` with `multiline`) named by `label`, focused with the caret at the end. Once the value changes, two icon buttons show inside the field at its end, "Save" (a check, status green) and "Cancel" (a cross, muted, destructive red on hover), doing what Enter and Escape do; a click on them leaves focus in the editor, and while a save runs they give way to the spinner. Their names carry the meaning, not the colours; keyboard focus on them draws the 2px action/focus-ring inside the square. An invalid value or a failed save sets `aria-invalid` and points `aria-describedby` at the message under the field; a failed save adds "Enter to try again, Escape to undo" for screen readers, and the multiline editor is described by its keys. While a save runs the editor is `readOnly` (not disabled, so focus stays) and `aria-busy`. One polite `role="status"` reads out "Saved", a failed save\'s message, or the validation message when a save is blocked; it empties after a few seconds. Leaving the field (Tab out, a click outside) cancels like Escape and puts back the previous value, without pulling focus back; tabbing between the editor and its check and cross isn\'t leaving. Focus goes back to the text after Escape or a save only if it was still in the editor. With `submitOnBlur`, leaving saves instead, and an invalid value keeps the editor open without trapping focus. `disabled` renders plain text, out of the tab order. The focus ring at rest is the base ring around the box; editing, the field\'s 2px border/focus edge (action/destructive/bg when invalid). Under reduced motion the saved check doesn\'t show; "Saved" is still read out.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves to the text at rest. Editing a changed value: on to Save and Cancel, then out (saving it).' },
      { keys: ['Enter', 'Space'], action: 'At rest: opens the editor.' },
      { keys: ['Enter'], action: 'Single line: saves (after a failed save, tries again). Ignored while an IME is composing. Multiline: adds a line.' },
      { keys: ['⌘Enter', 'Ctrl+Enter'], action: 'Multiline: saves (after a failed save, tries again).' },
      { keys: ['Escape'], action: 'Cancels: back to the saved value, focus on the text. Does nothing while a save runs. Never closes an enclosing Dialog or Popover while editing.' },
    ],
  },
  scheduler: {
    summary:
      'Day and Week are a `grid` named after the period and the time zone ("November 15 – 21, 2026, Central European Standard Time"): a column header per day (today with `aria-current="date"`), a row header per slot, and a `gridcell` per slot named with its day and time, "busy" or "free", and the events in it; picked slots are `aria-selected`. The time column\'s header gives the zone\'s long name. Month is a `grid` of day cells named with the date and how many events. Events are `button`s named with their title and full time, described by their attendees and how to move them; they sit in their slot, reached from the grid with Enter. Moves, resizes, picks and period changes are read out from a polite `status` region. Dragging works from the keyboard too (Alt and the arrows), so no move needs a pointer.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves into the grid, onto the last slot (or day) focused, and on out.' },
      { keys: ['←', '→'], action: 'Grid: the slot on the previous or next day, paging past the period\'s ends; mirrored right to left.' },
      { keys: ['↑', '↓'], action: 'Grid: the previous or next slot (the all-day row above the first); Month: the week before or after.' },
      { keys: ['Home', 'End'], action: 'Grid: the first or last day shown (Ctrl: the all-day row, the last slot).' },
      { keys: ['Page Up', 'Page Down'], action: 'Grid: the previous or next week, day or month.' },
      { keys: ['Shift+↑', 'Shift+↓'], action: 'Grid: stretches a pick over more slots of the day; Enter picks them.' },
      { keys: ['Enter', 'Space'], action: 'Grid: on an empty slot, picks it (`onSlotSelect`, and `slotPopover`); on an event\'s slot, moves to the event. Shift+Enter always picks. On an event: opens it (`onEventOpen`, and `eventPopover`).' },
      { keys: ['Alt+←', 'Alt+→'], action: 'Event: moves it a day earlier or later, at the same time.' },
      { keys: ['Alt+↑', 'Alt+↓'], action: 'Event: moves it a slot earlier or later (Month: a week).' },
      { keys: ['Alt+Shift+↑', 'Alt+Shift+↓'], action: 'Event: ends it a slot earlier or later, never shorter than one slot.' },
      { keys: ['↑', '↓'], action: 'Event: the previous or next event that day (Month: and "3 more").' },
      { keys: ['Esc'], action: 'Event: back to its slot in the grid. Grid: clears the pick. While dragging: puts the event back.' },
    ],
  },
  'agent-changes-review': {
    summary:
      'A DecisionCard: a `role="group"` labelled by the title, with the step count ("2/3") a polite live region and the step buttons named "Previous change" and "Next change" (`previousFieldChange`, `nextFieldChange`). Under a `title`, the change is its own `role="group"` named by its field. Skip and Accept are named after the change ("Skip Stage change", "Accept Stage change", `skipFieldChange` and `acceptFieldChange` in SatinLabels; their visible text "Skip" and "Accept" starts the names; a change whose `field` isn\'t a string needs a `label`). Both are new buttons on each step and focus stays on the one pressed, so the next change\'s name is read. A change you come back to says how it was decided in text ("Accepted", "Skipped"), never colour alone; a skipped value turns text/muted, a Badge grey, so its text keeps its contrast. A change\'s source is a `q`, so its quotation marks follow the page\'s language; the logo is decorative. The old value is a `del`, the arrow hidden. "Applying changes…" is read out from a polite `status` region; while applying, the button pressed is `aria-busy` (it keeps focus) and the other is disabled. Once applied, the card leaves: focus goes to `returnFocus()`, or to the page\'s body when the app gives none, the card turns `inert`, and "2 changes applied" is read out from a polite `status` region on the body, which outlives it. Under reduced motion the step just changes, with no slide or rolling count, and the card goes at once.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves through the step buttons, then Skip and Accept.' },
      { keys: ['Enter', 'Space'], action: 'On Accept or Skip: decides the change and moves to the next pending one; on the last, finishes the review. On a step button: shows the previous or next change.' },
    ],
  },
  resizable: {
    summary:
      'Each handle is a focusable `separator` (`aria-orientation` across the group\'s direction) named "Resize Navigation" after the panel before it (its `label`, else its `id`; `resizePanel` in SatinLabels, or the handle\'s own `label`). Its value is that panel\'s size in % of the group, with `aria-valuemin` (its folded size when collapsible, else its `minSize`) and `aria-valuemax`, both as far as the panel after the handle lets it go, so End lands on the maximum; and `aria-controls` points at it. Everything a drag does works from the keys too. A collapsed panel has `data-collapsed`, and is `inert` at size 0 so nothing hidden takes focus. The panels have no role of their own: give each a landmark or a heading inside (a `nav`, an `aside`).',
    keyboard: [
      { keys: ['Tab'], action: 'Moves to the next handle, in page order.' },
      { keys: ['←', '→'], action: 'Horizontal group: shrinks or grows the panel before the handle by 1% of the group; mirrored right to left. Shift: 10%.' },
      { keys: ['↑', '↓'], action: 'Vertical group: shrinks or grows the panel above the handle by 1%. Shift: 10%.' },
      { keys: ['Home', 'End'], action: 'Takes the panel before the handle to its minimum or its maximum (as far as the next panel allows).' },
      { keys: ['Enter'], action: 'Folds the collapsible panel beside the handle (the one before it, else the one after), and opens it again at the size it had.' },
    ],
  },
  'tree-view': {
    summary:
      'A WAI-ARIA `tree` named by its `aria-label` or `aria-labelledby`, of `treeitem`s with `aria-level`, `aria-setsize` and `aria-posinset`; a folder has `aria-expanded` and holds its rows in a `group`. Each row is named by its label and count only, not the rows inside it. The tree is one tab stop (roving tabindex), landing on the selected row or the last one focused. Single selection sets `aria-selected`; multiple sets `aria-checked` (`true`, `false` or `mixed`) on each row, whose checkbox is drawn only (no focus, hidden from screen readers), so there is no control inside a control. A folded folder\'s rows are `inert`, and folding a folder with focus inside moves focus onto it. Disabled rows are `aria-disabled`: reachable, not selectable. Checking a folder leaves its disabled rows as they are, so a folder with a disabled unchecked row stays `mixed`; that is by design, since the folder isn\'t all checked. The focus ring is drawn inside the focused row in `action/focus-ring`.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves into the tree, onto the selected or last focused row, and on out.' },
      { keys: ['↑', '↓'], action: 'Moves to the row above or below.' },
      { keys: ['→'], action: 'Opens a folded folder; on an open one, moves to its first row. Mirrored right to left.' },
      { keys: ['←'], action: 'Folds an open folder; elsewhere, moves to the parent folder. Mirrored right to left.' },
      { keys: ['Home', 'End'], action: 'Moves to the first or the last row on screen.' },
      { keys: ['Space'], action: 'Selects the row, or checks and unchecks it (a folder with everything in it).' },
      { keys: ['Enter'], action: 'Runs `onAction`; without it, opens or folds a folder, and selects (or checks) a file.' },
      { keys: ['*'], action: 'Opens every folder at the focused row\'s level.' },
      { keys: ['a–z'], action: 'Moves to the next row whose name starts with the letters typed.' },
    ],
  },
  'permissions-matrix': {
    summary:
      'A `grid` named by `label` ("Permissions" by default), with `aria-rowcount` and `aria-colcount`. The header row holds a `columnheader` per role named with its member count ("Manager 5 members"; the description is its Tooltip); each permission row starts with a `rowheader` holding its name and description, and each group row with a button named by the group with `aria-expanded`, followed by a summary cell per role ("3 of 5"). Every cell is a Checkbox named "Manager: Delete projects". A changed cell is described as "Unsaved change" (the dot is hidden from screen readers), and the footer\'s text says how many there are. A locked cell is `aria-disabled` (cursor not-allowed) and stays focusable, its reason as its description and its Tooltip (on the box\'s keyboard focus too); a cell granted because another permission needs it is described "Included with Manage payment methods" and can still be unchecked. When a toggle grants or revokes another cell through `requires`, a polite `status` region says what changed and for which role; it also reads out "Changes saved", a failed save\'s message and "Changes discarded". Reset and Save changes stay focusable (`aria-disabled`) when there is nothing to do, so focus never drops after a save; Save is `aria-busy` while saving. Below `sm` the first column narrows to 140px and the permission\'s name and description ellipse; the row header still reads them whole, and a Tooltip shows them on hover and keyboard focus. The unsaved dot uses the focus ring\'s colour, 3:1 on the card in both themes. Rows a group shows fade in; under reduced motion they appear at once.',
    keyboard: [
      { keys: ['Tab'], action: 'Moves into the grid, onto the last cell focused, then to Reset and Save changes. The grid is one tab stop.' },
      { keys: ['←', '→', '↑', '↓'], action: 'Moves one cell, through column headers, row headers, group buttons and summaries; mirrored right to left. Focus scrolls clear of the sticky header and column.' },
      { keys: ['Home', 'End'], action: 'The first or last cell of the row; with Ctrl or ⌘, the first or last cell of the grid.' },
      { keys: ['Page Up', 'Page Down'], action: 'Moves about a screenful of rows up or down.' },
      { keys: ['Space'], action: 'On a checkbox: grants or revokes, with what `requires` brings along. A locked cell doesn\'t change.' },
      { keys: ['Enter', 'Space'], action: 'On a group\'s button: folds or opens the group; focus stays on the button.' },
    ],
  },
}
