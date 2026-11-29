# ACDC Safety & DMR

A mobile-first Progressive Web App for construction safety officers: record the daily manpower roster, activities, safety inspections and DOLE incident reports, then generate the **Daily Manpower Report (DMR)** as formatted text or PDF.

Works offline once installed, syncs to Firestore when signed in, and mirrors state to a JSON file on the server so records survive a reload without an account.

## Features

| Tab | What it does |
| --- | --- |
| Workers (`attendance`) | Per-worker attendance, trade, contractor and man-hours for the shift |
| Activities | Activity log with automatic safety-topic mapping and text formatting |
| Calendar & Hours | Compact month board of historical DMR shifts, monthly hour totals, analytics and snapshot/restore |
| Incident Report | DOLE Rule 1050 incident entry with validation and PDF output |
| Officer Notes | Free-form site notes carried into the report |
| DMR Preview | Composed report text with copy-to-clipboard |

Other pieces:

- Live site weather (Open-Meteo, MET Norway and a station observation, fused server-side) with an offline cache fallback.
- 6-digit approval PIN gating incident reports, snapshot/restore and server sync. Read-only browsing works while locked.
- Installable PWA: manifest, service worker, app shortcuts (`?tab=calendar`, `?tab=attendance`, `?tab=incidents`) and an in-app install button.
- Firebase Auth + Firestore cloud sync with `persistentLocalCache`, so the app keeps working offline and merges when back online.

## Tech stack

React 19, TypeScript, Vite 8, Tailwind CSS 4, Express (dev/prod server + API), Firebase (Auth, Firestore), `vite-plugin-pwa` / Workbox, Recharts, jsPDF, lucide-react.

## Getting started

Requires Node.js 20 or newer (Bun 1.x also works).

```bash
npm install          # or: bun install
cp .env.example .env # fill in the values you need
npm run dev          # or: bun run dev
```

The Express server starts on <http://localhost:3000> and mounts Vite in middleware mode, so the SPA and `/api/*` routes share one port and hot reload is on.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Express + Vite dev server on `0.0.0.0:3000` (`tsx server.ts`) |
| `npm run build` | Production bundle into `dist/` (`vite build`) |
| `npm start` | Serve `dist/` with Express — set `NODE_ENV=production` |
| `npm run preview` | `vite preview` of the built assets |
| `npm run lint` | Type check (`tsc --noEmit`) |
| `npm run clean` | Remove `dist/` and a stale `server.js` |

### Tests

The suite uses the Node test runner through `tsx` (no test script is defined in `package.json`):

```bash
npx tsx --test 'src/**/*.test.ts' firestore.rules.test.ts
```

## Configuration

Copy `.env.example` to `.env`. Only the values you actually use are required.

| Variable | Used for |
| --- | --- |
| `SYNC_APPROVAL_PIN` | Fallback 6-digit PIN for server sync when no PIN is stored (default `133702`) |
| `NODE_ENV` | `production` serves the built `dist/` instead of mounting Vite |
| `GEMINI_API_KEY` | Not read by the current code — kept from the original template |
| `APP_URL` | Not read by the current code — documents the public deployment URL |

The `MYSQL_*` keys in `.env.example` are leftovers from an earlier cPanel MySQL setup; the app stores records in `astra_records.json` and Firestore instead.

Notes:

- Firebase settings live in `firebase-applet-config.json` and are loaded by `src/firebase.ts`; replace that file with your own project config.
- The server reads and writes `astra_records.json` in the project root. Treat it as runtime data, not source.
- Changing the PIN in the UI updates the stored value; the server falls back to `133702` when nothing valid is stored.

## API

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/records/status` (alias `/api/mysql/status`) | GET | Store mode, last sync time, PIN-approved flag |
| `/api/records` (alias `/api/mysql/state`) | GET | Last synced payload |
| `/api/records/save` (alias `/api/mysql/sync`) | POST | Save `{ pin?, targetPin?, payload }`; `401` on a wrong PIN |
| `/api/weather/live` | GET | Fused live weather for `lat`/`lon`/`name`; `503` when every provider is unreachable |

`astra_records.json` keeps the newest payload by `payload.savedAtMs`, so an older tab cannot overwrite newer data.

## Deployment

**Static host (cPanel, Apache, Netlify)** — run `npm run build`, upload the contents of `dist/`. `public/.htaccess` is copied into the build and rewrites unknown paths to `index.html`, sets the `.webmanifest` MIME type and disables directory indexing.

**Node host (Render, Cloud Run, VPS)** — build, then run with `NODE_ENV=production npm start`; Express serves `dist/` and the API on port 3000. The server host must be able to write `astra_records.json` if you want server-side persistence.

## Troubleshooting

- **Blank page on a non-root path** — the SPA rewrite is missing; check `.htaccess` or the host's fallback rule.
- **Install prompt never appears** — it needs HTTPS (or `localhost`) and a load of the registered service worker; the in-app install button reports the browser's current state.
- **Weather shows the offline cache** — `/api/weather/live` returns `503` when all three providers are unreachable, usually a blocked network or no outbound access on the host.
- **PDF export looks wrong** — only the incident report has a PDF (`src/utils/dolePdfGenerator.ts`); it lays out a fixed 2-page DOLE form, so long text is clipped rather than paginated. The DMR itself is copied as text.

## Project layout

```
server.ts               Express server: API routes, Vite middleware, static dist
src/App.tsx             App shell, tab routing, PIN lock, cloud sync
src/components/         One component per tab plus shared modals
src/utils/              Pure logic (DMR, DOLE incidents, calendar, offline sync, weather) with tests
src/hooks/usePWAInstall.ts  Install prompt state
firestore.rules         Default-deny security rules (see firestore.rules.test.ts)
firebase-blueprint.json Schema limits for the Firestore documents
```
