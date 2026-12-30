# Project memory

## Product intent & audience

- **CircuitLens**: PWA-ready, responsive, mobile-friendly web app for B.Tech EEE students.
- Detects electronic components from uploaded/camera circuit, PCB, or motherboard photos; places clickable numbered markers; shows pinout/polarity warnings and dynamic shopping links.
- Core flow: upload JPG/PNG/WebP → server-side Gemini Vision call → JSON (max 10 visible components with name, category, rating, role, polarity warning, substitutes, search_query, x/y percentage coords) → interactive board UI.

## Brand personality & voice

- Educational, plain-English, student-friendly tone (e.g., "what it does" explanations, "tag-myself" options).
- Practical lab-bench helper vibe: safety-cautious (warnings highlighted) but approachable.

## Visual design & UX direction

- Clean "Lab-Bench" light theme: slate-50 background, white cards, teal accent, amber warning boxes, emerald substitute badges.
- Mobile-first; markers must stay aligned to image bounds on resize (aspect-matched wrapper / bounding calculation).
- Pulsing numbered circular markers; toggle between "Tap Pins" (dots only) and "Show All Labels" (name badges).
- "Clear & Edit Pins" mode: click image to manually add/rename/remove markers.
- Marker click → inspection card (name, category badge, rating, role, amber Polarity & Pinout Guard, substitute badges, new-tab shopping links).
- Shopping links built with `encodeURIComponent(search_query)` for Robu.in, ElectronicsComp, Amazon.in.
- Filter chips (All/Active/Passive/Power/Connector) below board; filter state persisted in URL.
- Scanning animation overlay during analysis; graceful error/empty/zero-detection states with retry, manual tagging, and open-sample options.

## Decisions, constraints & rationale

- Framework: Vite + React.
- Gemini Vision API called via a server-side route/proxy; `GEMINI_API_KEY` in `.env` (see `.env.example`) — never exposed client-side.
- Sample demo fallback: built-in 5 V relay module PCB with 9 pre-loaded components, works without an API key.
- Images auto-shrunk before analysis; file type/size validation with clear errors.
- Strict JSON schema from the vision model; malformed replies handled as errors.
- Added a service worker caching the app shell (registered production-only) so the sample board works offline; PWA manifest in place.
- Tooling: Bun (project uses `bun.lock`; npm crashes on it); 9 unit tests, production build, and lint all pass.
- Deployment target: free tier on Vercel or Netlify; setup documented in README.

## Open questions & assumptions

- Assumes Indian retailers (Robu.in, ElectronicsComp, Amazon.in) are the right shopping destinations; other regions unaddressed.
- Max 10 components per image; microscopic SMD parts intentionally ignored — thresholds for "recognizable" not user-tuned.
- Marker detection accuracy depends on the vision model; manual pin editing is the mitigation.
- PWA installability beyond app shell caching (e.g., offline AI analysis) not built — AI features require connectivity.