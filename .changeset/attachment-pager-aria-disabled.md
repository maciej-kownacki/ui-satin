---
'@uisatin/ui': patch
---

AttachmentPreviewPager: at the first and last page, Previous section and Next section are `aria-disabled` instead of `disabled`, so focus stays on the button that reached the end rather than dropping to the page.
