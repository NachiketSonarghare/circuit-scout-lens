# CircuitLens upgrade roadmap

From the user's "master upgrade" list. Rules that apply to all of it: never invent identities,
values, prices or stock; label sample data; keep the lab-bench look; Gemini key stays server-side.

## Done
- Scanner: upload / camera / drag-drop, scan animation, errors + retry, reference designators, confidence
- Interactive board: pins, labels toggle, manual add / rename / delete
- Inspector: rating, role, pinout, polarity guard, substitutes, shop + datasheet links, breadboard guide
- Inspector "Specs" tab: AI spec sheet at Beginner / Student / Engineer level, marked vs typical vs unverified
- "Replace" tab: spec-by-spec comparison, four replacement classes
- Explain my circuit (3 levels), Circuit Doctor
- Parts list: add, quantities, copy, CSV, saved on device (user's choice, no sign-in)

## Open (in the list's order)
- Scanner: circuit type, several photos of one board, "analyse another region" beyond 10 parts
- Trace the Circuit: functional blocks, likely connections (clearly marked as unconfirmed), manual correction
- Parts list: reference + substitute columns, manual add, purchased tick, Excel and PDF export
  (cost, stock and delivery are not shown: no verified source)
- Datasheet PDF upload with questions answered by page
- PCB-to-schematic help from front + back photos
- Component library (searchable) and Learn Electronics (tutorials, quizzes)
- Project workspace: save and reopen boards, results, notes (on device unless the user asks for accounts)
- Navigation across the sections above

## Not planned
- Rate limiting in the app (not supported on this hosting setup)
- Vercel / Netlify deploy is documented in the README but untested
