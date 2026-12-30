# Project memory

## Product intent & audience

- **CircuitLens**: PWA-ready, responsive, mobile-friendly web app for B.Tech EEE students.
- Detects electronic components from uploaded/camera circuit, PCB, or motherboard photos; places clickable numbered markers; shows pinout/polarity warnings and dynamic shopping links.
- Core flow: upload JPG/PNG/WebP → server-side Gemini Vision call → JSON (max 10 visible components with name, category, rating, role, polarity warning, substitutes, search_query, x/y percentage coords) → interactive board UI.
- Now also supports part-sourcing workflow: confidence assessment, datasheet lookup, and a persistent Bill of Materials (BOM).

## Brand personality & voice

- Educational, plain-English, student-friendly tone; practical lab-bench helper vibe.
- Safety-cautious: uncertainty is surfaced explicitly (confidence badges, "verify with a DMM" prompts) rather than hidden.

## Visual design & UX direction

- Clean "Lab-Bench" light theme: slate-50 background, white cards, teal accent, amber warning boxes, emerald substitute badges, rose for high-risk/verify states.
- Mobile-first; markers stay aligned to image bounds via aspect-matched wrapper / bounding calculation.
- Pulsing numbered circular markers; "Tap Pins" vs "Show All Labels" toggle; "Clear & Edit Pins" mode for manual add/rename/remove.
- Inspection card now includes: color-coded confidence badge (emerald High / amber "Check value" Medium / rose "Verify w/ DMM" Low, with % when available), amber "Confirm w/ DMM" prompt inside the Rating/Spec box for Medium/Low, "Datasheet PDF ↗" button below the shopping buttons, and an "Add to BOM" ↔ "In Parts List" toggle.
- Header has a "Parts List" button with live total-quantity badge; opens a slide-out drawer (from right) with per-item quantity steppers (min 1), delete, "Buy on Robu.in" link, plus Copy List (with copied confirmation), Export CSV, and Clear Parts List actions.
- Filter chips (All/Active/Passive/Power/Connector) below board; filter state persisted in URL.
- Scanning animation overlay during analysis; graceful error/empty/zero-detection states with retry, manual tagging, and open-sample options.

## Decisions, constraints & rationale

- Framework: Vite + React; tooling via Bun (`bun.lock`; npm crashes on it).
- Gemini Vision API called via server-side route/proxy; API key in `.env` (see `.env.example`), never exposed client-side.
- Vision JSON schema extended with `confidence` ("high"|"medium"|"low") and `confidence_pct` (0–100); malformed replies handled as errors. Sample relay PCB demo updated with mixed confidence values to showcase all badge states.
- Datasheet lookup: new-tab search for `<component name> datasheet pdf` (shared URL-builder pattern with shopping links).
- BOM persisted in `localStorage` wrapped in `try/catch` (survives reloads; not account-tied — Supabase DB noted as a future option). CSV export columns: Part Name, Category, Rating, Quantity, Robu.in Search URL. Robu URL builder shared to avoid duplication.
- Shopping links built with `encodeURIComponent(search_query)` for Robu.in, ElectronicsComp, Amazon.in.
- Images auto-shrunk before analysis; file type/size validation with clear errors.
- Service worker caches the app shell (registered production-only); PWA manifest in place. AI features require connectivity.
- Quality gates: unit tests (16, up from 9 after new logic tests), production build, and lint all pass. Existing detection, markers, filters, and shopping links preserved.

## Open questions & assumptions

- BOM lives only in browser localStorage; clearing browser data resets it. Cross-device/account persistence (via existing Supabase DB) is an unbuilt option.
- Assumes Indian retailers (Robu.in, ElectronicsComp, Amazon.in); other regions unaddressed.
- Confidence is model-reported, not verified; manual pin editing and DMM prompts are the mitigations.
- Max 10 components per image; microscopic SMD parts intentionally ignored — "recognizable" thresholds not user-tuned.
- Offline AI analysis not possible; PWA limited to app-shell caching.
