# DESIGN

White, minimal, light theme only (add dark later). Reference image: add it to docs/reference/ and match its spacing and tone.

## Tokens
- Background #FFFFFF, surface #FAFAFA, border #E5E5E5
- Text #111111, muted #6B6B6B
- One accent: #111111 for buttons, with status shown by a small colored dot plus gray text
- Font: Inter. Sizes 13/14/16/24. Radius 8px. No shadows, no gradients, no animations.

## Layout
Left sidebar (Dashboard, Jobs, Applications, Resumes, Emails, Settings, Logs). Content max width 1200px. Dense tables, sticky header, sort and filter on every table.

## Pages (MVP first)
1. Dashboard: 6 number cards (discovered, matched, applied, pending approval, interviews, rejections) from real DB counts.
2. Jobs: table with score, company, title, location, comp, type, status, link. Row click opens a drawer with reasons.
3. Applications: table plus status filter. Status changes are persisted.
4. Settings: contact email, thresholds, locations, mode, daily limit, big Pause button.
Later: Resumes (diff view), Emails, Logs.

Empty states say what to run, for example "No jobs yet. Run npm run discover."
