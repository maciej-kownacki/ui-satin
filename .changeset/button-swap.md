---
'@uisatin/pro': minor
---

Button swap (`@uisatin/pro/button-swap`): a Button whose `label` swaps for `swapLabel` on hover at the same width. Both labels share one grid cell, so the button fits the wider one with nothing measured. On hover the label slides down and fades out while the next slides in from above, blurred up to 5px as they cross (220 ms in, 160 ms back, on CSS transitions, so leaving mid-swap turns back). Only fine pointers swap on hover; keyboard focus shows the next label at once. Labels wrap with balanced lines, so the button grows taller in a narrow column instead of clipping them. Pressing, or holding Space, squeezes it to 0.97. Under reduced motion the labels crossfade over 150 ms with no slide, blur or squeeze. The button keeps one `aria-label` (the label when it is a string) and hides both labels from screen readers. Every Button prop works except `asChild`, `iconOnly` and `children`.
