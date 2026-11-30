---
'@uisatin/ui': minor
---

PasswordStrength (`@uisatin/ui/password-strength`): a field for choosing a password. Under a PasswordInput, a bar of pills, one per requirement, fills as they are met and a list checks each one as you type (12 characters, a special character, a capital letter, a number by default; `requirements` and `minLength` change them, `passwordRequirements()` gives the defaults to extend). A "Generate password" button under the list fills the field with a random password from `crypto.getRandomValues` (16 characters, or `minLength` if longer) that meets the requirements and shows it (`generatePassword()` is exported too). Its words are in `SatinLabels`.


PasswordInput's show / hide button is now disabled inside a disabled FormField, as the field already was.
