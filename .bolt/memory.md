# Project memory

## Product intent & audience

- **CircuitLens**: PWA-ready, responsive, mobile-friendly web app for B.Tech EEE students.
- Detects electronic components from uploaded/camera circuit, PCB, or motherboard photos; places clickable numbered markers; shows pinout/polarity warnings and dynamic shopping links.
- Core flow: upload JPG/PNG/WebP → server-side Gemini Vision call → JSON (max 10 visible components with name, category, rating, role, polarity warning, substitutes, search_query, x/y percentage coords) → interactive board UI.
- Also supports part-sourcing workflow: confidence assessment, datasheet lookup, and a persistent Bill of Materials (BOM).

## Brand personality & voice

- Educational, plain-English, student-friendly tone; practical lab-bench helper vibe.
- Safety-cautious: uncertainty is surfaced explicitly (confidence badges, "verify with a DMM" prompts) rather than hidden.

## Visual design & UX direction

- Clean "Lab-Bench" light theme: slate-50 background, white cards, teal accent, amber warning boxes, emerald substitute badges, rose for high-risk/verify states.
- Mobile-first; markers stay aligned to image bounds via aspect-matched wrapper / bounding calculation.
- Pulsing numbered circular markers; "Tap Pins" vs "Show All Labels" toggle; "Clear & Edit Pins" mode for manual add/rename/remove.
- Inspection card: color-coded confidence badge (emerald High / amber "Check value" Medium / rose "Verify w/ DMM" Low, with % when available), amber "Confirm w/ DMM" prompt for Medium/Low, "Datasheet PDF ↗" button, "Add to BOM" ↔ "In Parts List" toggle.
- Header "Parts List" button with live total-quantity badge; slide-out drawer (right) with per-item quantity steppers (min 1), delete, "Buy on Robu.in" link, Copy List (with copied confirmation), Export CSV, Clear Parts List.
- Filter chips (All/Active/Passive/Power/Connector) below board; filter state persisted in URL.
- Scanning animation overlay during analysis; graceful error/empty/zero-detection states with retry, manual tagging, open-sample options.

## Decisions, constraints & rationale

- Framework: Vite + React; tooling via Bun (`bun.lock`; npm crashes on it). Bun install may need re-running between sessions (earlier install didn't persist once).
- Gemini Vision API called via server-side route/proxy; API key in `.env` (see `.env.example`), never exposed client-side.
- Vision JSON schema includes `confidence` ("high"|"medium"|"low") and `confidence_pct` (0–100); malformed replies handled as errors. Sample relay PCB demo has mixed confidence values to showcase all badge states.
- Datasheet lookup: new-tab search for `<component name> datasheet pdf` (shared URL-builder pattern with shopping links).
- **BOM persistence is now two-tier**: `localStorage` (wrapped in try/catch) for instant load + Supabase DB table for durability across cleared browser data and devices. Sync pattern: show local copy immediately, then load DB list on start; push changes up on every mutation. If DB unreachable, app silently continues on local copy; changes sync on next connected mutation. Table created with access rules; credentials stay in env config.
- Since there's no sign-in, the Supabase parts list is single-tenant/shared (one list for all users). Per-student lists would require an auth feature.
- CSV export columns: Part Name, Category, Rating, Quantity, Robu.in Search URL. Robu URL builder shared to avoid duplication.
- Shopping links built with `encodeURIComponent(search_query)` for Robu.in, ElectronicsComp, Amazon.in.
- Images auto-shrunk before analysis; file type/size validation with clear errors.
- Service worker caches the app shell (registered production-only); PWA manifest in place. AI features require connectivity.
- Quality gates: unit tests (18), production build, and lint all pass after the DB sync work; detection, markers, filters, shopping links unchanged.

## Open questions & assumptions

- Shared (non-authenticated) Supabase parts list: any visitor sees/edits the same list; per-user lists are a possible future auth-gated feature.
- Assumes Indian retailers (Robu.in, ElectronicsComp, Amazon.in); other regions unaddressed.
- Confidence is model-reported, not verified; manual pin editing and DMM prompts are the mitigations.
- Max 10 components per image; microscopic SMD parts intentionally ignored — "recognizable" thresholds not user-tuned.
- Offline AI analysis not possible; PWA limited to app-shell caching.
