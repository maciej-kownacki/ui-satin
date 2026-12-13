---
'@uisatin/pro': minor
---

People picker: `allowEmails` takes email addresses as well as people. A query with an `@` ends the list with an `Add “…”` row (text without one, "Kowalski, Jan", stays a search, typed or pasted), and with `multiple` a pasted list (commas, semicolons or new lines; "Name <address>" too) is added at once, with how many read out. Each address becomes the listed person with that `email`, or a person from the new `emailPerson(address)` (`isEmailPerson` tells them apart, `parseEmails` reads a list); an address that isn't valid is added as a red chip with `invalid: true`. `chipAdornment(person)` draws something after a chip's name, such as an "External" badge. Nothing changes without the new props.
