---
'@uisatin/ui': patch
'@uisatin/pro': patch
---

Menu separators are a step stronger: the rules between groups in DropdownMenu, Select, Combobox and ContextMenu, and FilterBar's, are border/default instead of bg/muted, drawn as a border so every rule lands on the same device pixel. The rules inside the panels match them: under the search row and over the footer in Combobox and CommandMenu, DatePicker's presets column and footer, TimePicker's column, and SearchBar's results footer.

Combobox takes `listClassName` for its scrolling list, to change the 240px cap. TagPicker uses it for 280px, so the fold cuts a row in half instead of landing on a group's rule.
