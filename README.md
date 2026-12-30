# CircuitLens

Snap or upload a photo of a circuit, PCB or motherboard. CircuitLens asks Google Gemini to spot
up to 10 recognisable components, drops numbered pins on them, and shows each part's rating, role,
polarity/pinout warning, lab substitutes and shopping links (Robu.in, ElectronicsComp, Amazon.in).

A built-in sample 5 V relay module works without any API key, and you can always tag parts by hand
with **Edit pins**.

## How the API key is kept safe

The browser never sees the key. The page calls a server function (`src/lib/scan.functions.ts`),
which reads `GEMINI_API_KEY` on the server (`src/lib/scan.server.ts`) and calls Gemini from there.

## Run locally

Needs [Bun](https://bun.sh) (or Node 20+ with npm).

```sh
bun install
cp .env.example .env          # then paste your key from https://aistudio.google.com/apikey
set -a; source .env; set +a   # make the key available to the dev server
bun run dev                   # http://localhost:8080
bun run test                  # unit tests
```

Optional: set `GEMINI_MODEL` to use a different Gemini vision model (default `gemini-flash-latest`).

## Deploy

- **Lovable:** add `GEMINI_API_KEY` under Project Settings → Secrets, then Publish.
- **Vercel / Netlify (free tier):** the app is a TanStack Start project built with Nitro, whose
  default target here is Cloudflare. Import the repo, set the build command to `bun run build`,
  add the environment variables `GEMINI_API_KEY` and `NITRO_PRESET=vercel` (or
  `NITRO_PRESET=netlify`), and deploy. This path has not been tested from this project, so
  check the first deploy's scan request before sharing the link.

## Project map

| Path                            | What it holds                                                  |
| ------------------------------- | -------------------------------------------------------------- |
| `src/routes/index.tsx`          | The single page: upload, board, details, list                  |
| `src/components/`               | Board canvas with pins, details card, pin editor, upload panel |
| `src/lib/circuit.ts`            | Types, reply parsing, shopping links, sample board data        |
| `src/lib/scan.server.ts`        | Gemini prompt and request (server only)                        |
| `public/sample-relay-board.svg` | Sample board illustration                                      |
| `public/manifest.webmanifest`   | Home-screen install details                                    |
