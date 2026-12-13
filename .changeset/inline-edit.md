---
'@uisatin/pro': minor
---

Inline edit (`@uisatin/pro/inline-edit`): `InlineEdit` shows a value as text in the surrounding type and edits it in place on the same box, in a bare input or, with `multiline`, a textarea that grows. Enter saves (multiline: ⌘ or Ctrl+Enter), Escape cancels, blur saves (`submitOnBlur`), and an unchanged value closes without saving. `validate` shows its message under the field and blocks the save; `onSave` may return a promise (read-only with a spinner, then a check and "Saved" read out; a rejection keeps the typed text and the error, Enter retries, Escape reverts). `format` gives the shown text while the editor holds the raw value; `placeholder`, `disabled` (plain text) and `label` for the accessible name. Its words join `SatinLabels`.
