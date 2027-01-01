# CircuitLens upgrade roadmap

From the user's "master upgrade" list. Rules that apply to all of it: never invent identities,
values, prices or stock; label sample data; keep the lab-bench look; Gemini key stays server-side.

## Done
- Scanner: upload / camera / drag-drop, multi-angle board views, `circuit_type`, "Find more parts" additional-region scan, scan animation, errors + retry, reference designators, confidence
- Interactive board: pins, labels toggle, manual add / rename / delete
- Inspector: rating, role, pinout, polarity guard, substitutes, shop + datasheet links, breadboard guide
- Inspector "Specs" tab: AI spec sheet at Beginner / Student / Engineer level, marked vs typical vs unverified
- "Replace" tab: spec-by-spec comparison, four replacement classes
- Explain my circuit (3 levels), Circuit Doctor
- Trace the Circuit: functional blocks, likely vs visible vs confirmed connections, manual correction
- BOM & Shopping (`/bom` + drawer): reference + substitute columns, manual add, purchased toggle, CSV, Excel (`.xls`), and PDF/Print export, dynamic Robu.in / ElectronicsComp / Amazon.in links (cost, stock and delivery are not shown: no verified source)
- Datasheet Intelligence (`/datasheet`): PDF upload, structured pinout/ratings/characteristics extraction, interactive Q&A with page references
- PCB-to-Schematic Assistance (`/schematic`): front & back PCB photo upload, visible vs inferred netlist, editable interactive SVG diagram, JSON netlist export
- Component Knowledge Library (`/library`): searchable 17-category reference database
- Learn Electronics (`/learn`): beginner-to-advanced tutorials, inline SVG circuit diagrams, lab experiments, interactive quizzes
- Project Workspace (`/projects`): save, edit notes, reopen into Scanner, and delete projects locally (IndexedDB + localStorage fallback)
- Unified responsive navigation header across all sections

## Not planned
- Rate limiting in the app (not supported on this hosting setup)
- Vercel / Netlify deploy is documented in the README but untested
