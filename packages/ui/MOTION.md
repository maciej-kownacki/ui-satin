# Motion

Satin supports a few motion rules and nothing else. They follow Emil Kowalski's approach to interface animation:
motion should make an interface feel responsive, never make anyone wait for it.
The tokens live in `src/styles/motion.css`.

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Everything the user triggers: press, open, select, enter |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | Something already on screen moving to a new place |
| `--ease-spring` | `linear(0, 0.4, 0.67, …, 1.027, …, 1)` | A dragged card dropping into its place; nothing else |
| `--duration-fast` | 150 ms | Hover, press, colour changes |
| `--duration-base` | 200 ms | Toggles, a section opening, a code block swapping its content |
| `--duration-slow` | 250 ms | Sheets, popovers; the upper limit for anything else |
| `--duration-slower` | 300 ms | The dialog arriving, the one thing that takes the whole screen |

## The rules

1. **Animate transform and opacity.** They don't trigger layout, so they stay smooth. Colour and shadow transitions
   are fine for state changes. A layout property (height, width, max-height, top and left, margin, padding, gap,
   line height, font size, border widths, grid tracks) moves only through `pixel-motion.tsx` (`easeSize`,
   `pixelKeyframes`) or one of the exceptions below. pixel-motion measures layout sizes unrounded and unscaled, holds
   every step on the device-pixel grid counted from the end value, and starts and ends on the exact layout values, so
   the box isn't resampled on the way and doesn't snap at the end. Line heights are whole pixels (13px text on a 20px
   line), so content heights end on whole pixels and a box easing to them doesn't hop at the end. Only with `freeze`
   does it also hold the content at its size while the box moves; without it the content is laid out again at every
   step. Never ease between `offsetHeight`, `offsetWidth` or `offsetLeft` values: they round to whole pixels, so the
   content snaps the rest of the way when the animation ends. The one place Satin moves something from them is the
   sliding pill's fallback: while its list is scaled (a dialog zooming in) or the selected item is moved inside it
   (Pagination's strip), rects count the transform and offsets are the only measure that doesn't, so for as long as
   the transform lasts the pill lands on whole CSS pixels. `npm run check:motion` fails on anything else; each
   exception carries a `motion-allow: <reason>` comment where it happens. The exceptions, each for a reason:
   - The sliding pill (Segmented control, Tabs, Pagination) animates `width` along with `transform`, and Avatar
     group's tooltip its bubble's width, so their corners don't stretch. The pill runs 300 ms on its own gentler
     curve, `cubic-bezier(0.32, 0.72, 0, 1)`: on `--ease-out` it covered half the way in two frames and then crept,
     which read as a snap.
   - The hover glide (`hover-glide.tsx`, under Chat widget's starters in Satin Pro) animates `width` and `height` with
     its `transform` as it slides from row to row, for the same reason, on the pill's 300 ms and curve.
   - The CSS expanders: `.satin-expand`, the Accordion and the Activity timeline's fold (Satin Pro). The browser lays
     out the height (grid rows 0fr to 1fr, Radix's measured height) and the content inside doesn't move. They stay on
     CSS because a script version changes what is mounted when (`forceMount`), content that streams in while it's
     open, and groups inside groups. Two of them take their own curve (rule 5).
   - Toast and Notification stacks: a card's height eases between its own and the one in front as the stack opens
     and closes, and the toast viewport follows the stack; a scale would stretch text and corners. The heights come
     from computed style, unrounded, since the cards behind are scaled.
   - Button swap (Satin Pro) blurs its labels up to 5px as they cross (`filter`, not a layout property), so the
     two words don't read as one while they overlap. Under reduced motion it keeps a 150 ms opacity crossfade on
     `--ease-out` (rule 7's one fade): the label changes meaning, and a cut on hover reads as a flicker.
   - Agent presence (Satin Pro): the layer's width and height glide with its transform to the next target, since an
     edge can't be scaled without stretching its line and corners. Not yet on the pixel grid; to revisit.
2. **Ease-out for anything the user starts.** It moves fast at first, so the interface answers the click at once.
   Never use ease-in for UI: it starts slowly and feels late.
   No springs and no overshoot, with two exceptions. First, a card dropped from a pointer drag (Decision card's
   ranking rows, Satin Pro's Agent plan steps and Kanban cards) lands on `--ease-spring` over `--duration-base`, passing its place by about 3% and
   coming back, transform only (translate, rotate, scale). It still starts fast; a drop is the one moment the hand
   lets go of something, and the short spring makes it land rather than stop. Keyboard moves stay instant (rule 6),
   and under reduced motion it doesn't play.
   Satin Pro's Sortable list is the one drag that doesn't spring: a dropped row settles from where it was let go into
   the gap on `--ease-out` over `--duration-base`, transform only, with no overshoot and no lean (it lifts 2px with a
   shadow instead). Its rows are settings people put in a precise order, often several in a row, and a row that
   passes its place and comes back reads as landing one slot off; the rows it passes slide out of its way on the same
   curve and duration. Keyboard moves are instant, and under reduced motion nothing slides or settles.
   Second, one that follows the pointer rather than a click: the chart tooltip's glide (`useGlide` in `chart.tsx`).
   As the pointer moves across a Line, Area, Bar or Channel chart (and Satin Pro's Stat card sparkline), the tooltip,
   with the dot and the drop line where there are any, chases the hovered point on a critically damped spring that
   looks settled in about 200 ms (stiffness ≈ 685, damping ≈ 52, no bounce) and snaps exactly onto the point at
   rest. A spring, not a curve, because the target moves while it travels: it keeps its speed and catches up
   smoothly when the pointer moves fast, where a restarted ease-out would jerk. Transform only, written per frame,
   no React render. It jumps when it first appears, on the keyboard (rule 6) and under reduced motion (rule 7); the
   x label and the live text change at once.
   The hover glide follows the pointer too, with no spring: each move to a new row is one 300 ms run on the sliding
   pill's curve, started from wherever it is, and its lean towards the pointer (4px across, 2px up or down, the CSS
   `translate` property) rides a CSS transition on that curve, back to 0 on leave. It jumps on the keyboard (rule 6)
   and under reduced motion, where it doesn't lean.
3. **Stay under 250 ms.** Most transitions are 150–200 ms. Anything longer starts to feel like waiting. The longer
   ones, all of them:
   - The dialog rises over 300 ms (`--duration-slower`) with its scrim, so a whole-screen change doesn't read as a cut.
   - The sliding pill (rule 1) and the Activity timeline's fold (rule 5): 300 ms on the pill's gentler curve.
     Pagination's strip of pages moves with the pill, so it takes the same 300 ms, on `--ease-out`.
   - The hover glide (rule 2): 300 ms on the pill's curve from row to row, and its lean on the same; it fades in and
     out over 150 ms.
   - Progress: the bar slides to a new value over 300 ms on `--ease-out`. It follows work, not a click; nobody waits
     for it.
   - The step slide (`step-slide.tsx`: Decision card's questions; in Satin Pro, Command pages, CSV import's steps,
     Review queue's items and Profile menu's tips): the old and new content cross on one track a whole frame wide while their box eases to the
     new height, 360 ms on `cubic-bezier(0.22, 1, 0.36, 1)`, since the content trades places across the full width
     rather than settling a few pixels. It moves in whole device pixels (keyframes held at each one, from and to exact
     layout values) and holds the moving parts at their measured size, so only the box's height is laid out on the way
     and no icon is resampled or snaps when it lands.
   - Toast and Notification stacks: whole cards move over 500 ms on `--ease-out` as they come, go and re-stack, and
     the toast viewport's height follows. A card travels its own height or more; `--ease-out` covers more than four
     fifths of it in the first 150 ms, so the stack answers at once and the rest only settles it.
   - Decision card's count rolls its changed digits over 350 ms, an odometer turning one line (transform only).
   - Profile menu's tip bar (Satin Pro) fills over the tip's whole time (6 s by default), linear, transform only: a
     clock, not a transition, so it shows the time left to the frame and stops in place while the banner is hovered or
     focused. Under reduced motion it doesn't run and tips change only when asked.
   - The changed highlight on a Kanban card (Satin Pro) fades in over 150 ms on `--ease-out`, holds about a second
     and fades out over 250 ms, opacity only: it marks something the agent or a teammate changed, found by the eye;
     nobody waits for it. Under reduced motion it doesn't show; the card's status and an announcement still say it.
   - Inline edit's saved check (Satin Pro) is the Kanban card's changed flash: in over 150 ms, a second's hold, out
     over 250 ms, 1.4 s in all, opacity only: it confirms a save after the editor has closed; nobody waits for it.
     Under reduced motion it doesn't show; "Saved" is still read out.
   - API keys' new row (Satin Pro) takes the same flash (`satin-kanban-changed`) as its create dialog closes: it shows
     where the key landed, under the row's text; nobody waits for it. Under reduced motion it doesn't show; "Key
     created" was already read out and focus is back on Create key.
   - The dust an archived row leaves in Satin Pro's Notification center: 26 specks (1.5–4px, `--text-muted`) drift
     toward the end of the line, rise 10–32px and fade out over 350–600 ms on `--ease-out`, each after up to 60 ms,
     transform and opacity only, in a fixed layer on `document.body` (no pointer events, hidden from screen readers)
     that is removed after 800 ms. A decorative trail, not a transition: the row itself slides and fades within
     `--duration-base` and is gone, focus has already moved on, and nobody waits for the specks. Under reduced motion
     there is no dust.

   Loops that show something is going on (Spinner, the shimmer, Skeleton, Progress without a value, Prompt bar's
   recording wave, the dotted arrow in CSV import's drop zone in Satin Pro, opacity and colour only) aren't transitions and keep their own pace.
4. **Pressing gives feedback.** Buttons scale to 0.97 while held (`active:scale-[0.97]`).
5. **Nothing grows from zero.** Elements that appear start from opacity 0 and a few pixels of offset (or scale 0.95),
   never from `scale(0)`. Collapsible content fades and settles in; where its height moves, it moves through rule
   1's CSS expanders, and two of them take their own curve. A body that folds inside a bordered card (Tool call)
   grows its height on the sliding pill's
   gentler curve, in Accordion's times: the card's edge moves with it, and on `--ease-out` it
   dropped most of the way in two frames and then crept, which read as a cut. Its content fades
   right out (in over 250 ms, out in 150 ms, so the folding edge never cuts a visible icon), and
   the fade sits on the content, whose size never changes, not on the clip that grows: a layer
   that changes size every frame is rastered again every frame, and on the GPU its icons smeared. In the Activity
   timeline (Satin Pro) a run's entries and "Reverted by you" open and close in height, so the rows
   below glide instead of jumping: grid rows go 0fr ↔ 1fr over 300 ms on the sliding pill's curve,
   and the content fades in once the move has started.
   A list that opens step by step (Thinking's steps) staggers its rows 35 ms apart: each fades up from 0 over 150 ms
   and settles 2px down over 250 ms, on `--ease-out`, transform and opacity only, on top of the expander's height and
   fade. WAAPI, started by the opening, so it never replays when an ancestor is hidden and shown; not on the first
   render, not under reduced motion, and folding has none.
   A new row in Satin Pro's Notification center fades in from 4px above its place over `--duration-base` on
   `--ease-out`, and an archived one slides 24px toward the end of the line (right in LTR, left in RTL) and fades out
   over the same before it is taken away, leaving a pinch of dust (rule 3); opacity and transform only, the rows around
   them move at once. Load more and an item put back don't fade in. Under reduced motion none of it plays. Scrolled, its
   title row goes up with the scroll and fades out over `--duration-base` on `--ease-out` (opacity only) while the tab
   row sticks to the top: the scroll moves them, nothing animates layout; under reduced motion the title goes without a fade.
   Satin Pro's Spotlight tour fades its dim in over `--duration-slow`, and between steps the hole in it glides to the
   next target: a `clip-path` path drawn with the same commands every time (so the browser interpolates it), over
   `--duration-slow` on `--ease-in-out`, since the hole is already on screen and moves to a new place; the hairline
   around the hole is a second layer clipped to a 1px band and moves on the same transition; no layout property moves. Following a scroll or a resize it moves at once. Each step's coachmark fades in where it lands over
   `--duration-base` on `--ease-out` (`satin-fade-in`, opacity only, so it is 8px off the hole on every frame). Under reduced motion all of it is instant.
   Satin Pro's Heatmap lens fades up from 4px below over `--duration-fast` on `--ease-out` when it appears (opacity and
   transform, WAAPI on mount), and from cell to cell the circle and the magnified grid inside it glide together on one
   120 ms `--ease-out` transform transition, so the cell under the pointer stays on the lens's centre through the move.
   The Heatmap tooltip, lens or not, follows magnetically: it fades in and glides from cell to cell on a
   240 ms `--ease-out` transform transition, twice the lens's, so it trails a beat behind and settles. It goes at once on leave, blur, Escape and scroll. Under reduced motion it appears and moves at once.
   Satin Pro's Diff viewer opens a collapsed run in place: the lines take the button's row at once and fade in over
   `--duration-base` on `--ease-out` (`satin-fade-in`, opacity only), so nothing below slides; a change of view or file
   dissolves the rows in the same way, as Code block does. Under reduced motion they appear at once.
6. **Leave frequent, keyboard-driven actions alone.** Anything people do hundreds of times a day (typing, arrow keys,
   shortcuts) gets no motion.
   Satin Pro's File preview follows it: ← and → change files with only the new one fading in over `--duration-base`
   (opacity), and its zoom keys (+, −, 0) and Ctrl or ⌘ with the wheel resize the picture at once. Only a zoom from a
   button eases: the picture takes its new size at once (its scroll box has to know it) and a transform from the old
   scale to none runs over 200 ms on `--ease-out`, about the point that stays put. Under reduced motion neither plays.
7. **Respect reduced motion.** `prefers-reduced-motion: reduce` turns transitions and animations off.
