---
'@uisatin/ui': minor
'@uisatin/pro': patch
---

Notification: a plain treatment for rows in a list, and the slots a notification list needs.

- `variant="plain"` drops the card's surface, edge and shadow (12px by 10px padding, radius-lg) and lets the title and the description each wrap to two lines (a 380px panel or a phone has no room for one-line titles next to a badge and a time). Its `actions` and close button are one cluster laid over the end of the row, on the row's hover colour, while the row is hovered, has keyboard focus or has its menu open, so the title keeps the row's width the rest of the time; on touch screens and with `dismissVisibility="always"` they stay on and the row makes room. `stacked` is ignored on it. `variant="card"` is the default and looks as before.
- `dismissLabel` names the close button for what it does here ("Archive"); it defaults to `dismiss` in SatinLabels.
- `time` sits at the end of the title row, after the badge: pass a `RelativeTime`.
- `unread` adds an 8px sky Dot named "Unread" (the new `unread` word in SatinLabels) at the end of the title row, after the time. `unread={false}` keeps its place, invisible and hidden from screen readers, and mutes the title, so marking a row read fades the dot out and read rows step back; leave it out for no dot. In `variant="plain"` the time is 12px on the title's line.
- `href` makes the title a link and `onClick` (without `href`) a button, each stretched over the whole notification with hover and pressed colours and the focus ring around it. They are named by the title and described by the dot, the description and the time.
- `actions` is a slot after the text for controls of their own, such as a ⋯ DropdownMenu.

Changed: `onClick` used to sit on the `article`. It now goes to the title's button (or link, with `href`), so the event's target is that element, and clicks on the close button or `actions` no longer reach `onClick`. In a folded `NotificationStack`, the first tap unfolds the stack and doesn't run the front card's `onClick` or follow its link; a click with no pointer (Enter, a screen reader's activate) still does, and an `onClickCapture` of yours runs as well.

Popover and Sheet: their header and body carry `data-slot` (`popover-header` and `popover-body`; `sheet-header` and `sheet-body`), so a panel whose content runs edge to edge can change their insets from its `className`. Nothing else changes.

Relative time: `daysBetween(a, b)` and `dayName(day, now, locale)` ("Today", "Yesterday", "Monday, November 16") are exported from `@uisatin/ui/relative-time`. Satin Pro's Activity timeline now uses them instead of its own copies; nothing changes in what it shows.
