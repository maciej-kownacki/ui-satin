---
'@uisatin/pro': minor
---

Permissions matrix (`@uisatin/pro/permissions-matrix`): `PermissionsMatrix` sets what each role in a workspace may do. Roles are columns (name, member count, description in a Tooltip) under a sticky header; permissions are rows in groups that fold, each with an optional icon before its name, with a sticky first column and a "3 of 5" summary per role. Cells are Checkboxes named "Manager: Delete projects". Toggles change a draft: changed cells carry a dot, and a footer says how many with Reset and Save changes (`onSave` may return a promise; a rejection keeps the draft and shows its message). `requires` grants what a permission needs and revokes what needs a revoked one, both read out; `locked` keeps a cell as it is, focusable, with its reason. One tab stop with arrow keys, as in Data grid. Its words join `SatinLabels`.
