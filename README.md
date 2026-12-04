# Frames · Munj Photo Gallery (Frontend)

A mobile-first photo gallery. Everyone sees the same single album, sorted by time. Visitors can browse by **day and hour**, or scan their face to see **only the photos they are in**. Photos carry **no names or captions**.

Frontend only. It runs on **demo data** (420 generated placeholder photos over two days) until you connect the laptop backend.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # -> dist/
```

URL switches: `?offline=1` shows the offline screen, `?mock=0|1` turns demo data off/on.

## Screens
1. **Gallery (`/`)**: all photos in justified rows (like Google/Samsung Photos), grouped under hour headings. Day chips + hour chips filter by time (shareable URLs like `/?date=2026-11-28&hour=10`). Pinch, Ctrl+scroll or − / + changes photo size. Loads more as you scroll.
2. **Find me (`/scan`)**: consent → live camera (or phone camera fallback) → review → search.
3. **Your photos (`/my-photos`)**: matches only, with the same time filters, photo/video filter, multi-select and **Download all as ZIP**. Held in memory only.
4. **Viewer**: full-screen, swipe / arrow keys, download original, share.

## Backend contract (`src/api/index.js`)
| Method | Path | Response |
|---|---|---|
| GET | `/api/health` | `{ "status": "ok" }` |
| GET | `/api/timeline` | `{ "total": 420, "days": [{ "date": "2026-11-28", "count": 210, "hours": { "7": 24, "8": 40 } }] }` |
| GET | `/api/photos?date=&hour=&limit=120&cursor=` | `{ "photos": Media[], "total": 210, "nextCursor": "120" \| null }` oldest first; `date`, `hour` optional |
| POST | `/api/match` | multipart `selfie` (JPEG) → `{ "matches": Media[], "total": 420 }` |

```jsonc
// Media
{ "id": "a1b2", "type": "photo",            // or "video"
  "thumbUrl": "...", "previewUrl": "...", "originalUrl": "...",
  "filename": "IMG_2041.JPG", "width": 4000, "height": 6000,
  "takenAt": "2026-11-28T10:42:00+05:30" }  // read from the photo's EXIF time
```
`takenAt` is shown as the venue's wall-clock time, so every visitor sees the same hour. Allow CORS for the site origin on `/api/*` and on media (ZIP download uses `fetch`). Send originals with `Content-Disposition: attachment`.

## Config
`.env.example` lists `VITE_USE_MOCK`, `VITE_API_BASE_URL`, `VITE_API_PREFIX`, timeouts, `VITE_ROUTER` (`browser` for Vercel, `hash` for static hosts), `VITE_SITE_NAME`, `VITE_STUDIO_NAME`, `VITE_STUDIO_PHONE`. Deploy to Vercel with build `npm run build`, output `dist`. The camera needs HTTPS.
