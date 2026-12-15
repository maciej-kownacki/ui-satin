---
'@uisatin/pro': minor
---

Color picker (`@uisatin/pro/color-picker`): `ColorPicker` is a Button with the colour and its swatch name or hex that opens a Popover titled by `label`; `ColorPickerPanel` is its body on its own. A saturation and brightness area (one slider thumb, arrows and Shift for 10%), hue and, with `alpha`, opacity over a checker, a hex field that takes pasted `#abc`, `abc`, `#aabbcc` or `rgb(…)` and keeps the last good colour on anything else, then the named swatches under a "Recent" header (16 by default, a radio group the arrow keys move through and pick, a check in black or white by luminance on the picked one, an inner ring so white stays visible), the sections 8px apart. Values are `#RRGGBB`, or `#RRGGBBAA` below full opacity; the hue survives grey and black. `onChange` is live, `onCommit` once a change settles. `parseColor`, `formatHex`, `rgbToHsv` and `hsvToRgb` are exported; its words, the swatch names too, join `SatinLabels`.
