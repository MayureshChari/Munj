# Frames photo backend

A small local server that runs on your Windows 11 laptop. It reads photos and videos from a folder on your SSD, builds thumbnails, remembers capture times in SQLite, and serves them to the Frames website.

- Express + better-sqlite3 + Sharp + Exifr
- Originals are **never** modified, compressed, uploaded or exposed as a folder listing
- No admin dashboard and no upload page: you copy files into a folder, the backend finds them
- Face search on this laptop (OpenCV YuNet + SFace); selfies are never saved

```
photo-backend/
├── photos/        <- you copy photos and videos here (sub-folders are fine)
├── thumbnails/    <- generated automatically (grid thumbnails + viewer previews)
├── data/          <- gallery.db (SQLite) and the maintenance token
├── src/           <- code
├── scripts/       <- "npm run scan" / "npm run status"
├── .env.example
└── server.js
```

---

## 1. Install (one time)

1. Install **Node.js 20 or newer (LTS)** from https://nodejs.org. Check in Command Prompt:
   ```bat
   node -v
   npm -v
   ```
2. Install the backend packages:
   ```bat
   cd C:\path\to\Frames\photo-backend
   npm install
   ```
3. Create your settings file (defaults are fine for local use):
   ```bat
   copy .env.example .env
   ```
4. *(Optional, recommended for videos)* Install **ffmpeg** so videos get a real poster frame. Without it a neutral "play" placeholder is used. Easiest:
   ```bat
   winget install Gyan.FFmpeg
   ```
   Close and reopen Command Prompt afterwards. Or download ffmpeg and set `FFMPEG_PATH=C:\ffmpeg\bin\ffmpeg.exe` in `.env`.

## 2. Start the backend

```bat
cd C:\path\to\Frames\photo-backend
npm start
```

Leave this window open. You should see `Frames photo backend running at http://localhost:4000`. Stop it with `Ctrl+C`.

For development with auto-restart on code changes: `npm run dev`.

From the project root you can also run `npm run backend`.

## 3. Add photos

Copy your photos and videos into `photo-backend\photos\` (you can keep your own sub-folders):

```bat
xcopy "D:\Munj Photos" "C:\path\to\Frames\photo-backend\photos" /E /I /Y
```

Supported: `.jpg .jpeg .png .webp .heic .heif .mp4 .mov`. Other files are ignored. Originals stay exactly where you put them.

Capture time is read from the photo's EXIF "date taken" (or the video's creation time). If missing, the photo is shown without a time. All photos are listed under `EVENT_DATE`. Times are shown as venue time (`PHOTO_TIMEZONE`, default `Asia/Kolkata`), the same for every visitor.

> **HEIC/HEIF:** Sharp's standard Windows build cannot decode HEIC, so the backend uses the optional pure-JavaScript `heic-decode` package (installed by `npm install`). It works but is slower on large batches. If a HEIC file cannot be read it is listed as failed (see "Check status") instead of breaking the scan. Browsers cannot show HEIC originals, so the viewer shows the preview image and "Download original" gives you the real HEIC file.

## 4. Scan for new photos

The backend scans **when it starts** and then **every 15 minutes** (`SCAN_INTERVAL_MINUTES`, `0` turns this off). To scan right now, open a second Command Prompt:

```bat
cd C:\path\to\Frames\photo-backend
npm run scan
```

A scan adds new files, re-processes changed files, removes deleted files from the gallery (and deletes their thumbnails) and skips unchanged files. Running it twice never creates duplicates. If a folder can't be read (for example the drive was unplugged), nothing is removed.

## 5. Check backend status

Public health check (this is what the website uses):

```bat
curl http://localhost:4000/api/health
```
Expected: `{"status":"ok"}`

Counts, scan progress, last scan result and files that failed:

```bat
npm run status
```

## 6. Test the API

(`curl.exe` ships with Windows 11. In Command Prompt use `curl`.)

```bat
curl http://localhost:4000/api/health
curl http://localhost:4000/api/timeline
curl "http://localhost:4000/api/photos?limit=5"
curl "http://localhost:4000/api/photos?limit=5&cursor=5"
curl "http://localhost:4000/api/photos?date=2026-11-28&hour=10&limit=120"
```

Original download (use an `id` from `/api/photos`):

```bat
curl -OJ http://localhost:4000/media/original/PASTE_ID_HERE
curl -I -H "Range: bytes=0-99" http://localhost:4000/media/original/PASTE_VIDEO_ID_HERE
```
The second command should answer `206 Partial Content`.

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | `{ "status": "ok" }` |
| `GET /api/timeline` | `{ total, days: [{ date, count, hours }] }` |
| `GET /api/photos?date=&hour=&limit=&cursor=` | oldest first; `limit` 1-300 (default 120); invalid values return `400` |
| `GET /media/thumbnails/<id>.webp`, `<id>_preview.webp` | generated images |
| `GET /media/original/<id>` | the untouched original (`Content-Disposition: attachment`, Range supported) |
| `POST /api/match` | selfie upload -> matching photos |
| `POST /maintenance/scan`, `GET /maintenance/status` | local only, token required (used by `npm run scan` / `status`) |

## 7. Connect the frontend locally

In a **second** Command Prompt, in the project root (the folder that contains `photo-backend`):

```bat
cd C:\path\to\Frames
npm install
copy .env.example .env.local
npm run dev
```

Open http://localhost:5173. `.env.local` contains:

```env
VITE_USE_MOCK=false
VITE_API_BASE_URL=http://localhost:4000
VITE_API_PREFIX=/api
```

So you run two windows: the backend (`npm start` in `photo-backend`) and the frontend (`npm run dev` in the root). The backend allows `http://localhost:5173` by default (`SITE_ORIGIN`).

## 8. Deploy the frontend to Vercel (later)

Only the **frontend** goes to Vercel. Photos, thumbnails and the database stay on your laptop. `photo-backend/photos`, `thumbnails` and `data` are git-ignored; don't force-add them.

1. Push the project to GitHub and import it in Vercel (Framework: Vite, build `npm run build`, output `dist`).
2. In Vercel > Project > Settings > Environment Variables add:
   ```
   VITE_USE_MOCK=false
   VITE_API_BASE_URL=https://photos.your-domain.com
   VITE_API_PREFIX=/api
   ```
   (use your Cloudflare Tunnel URL from the next step; no trailing slash), then redeploy.
3. Add the Vercel address to the backend's `.env` so the browser is allowed to call it, then restart the backend:
   ```env
   SITE_ORIGIN=http://localhost:5173,https://your-site.vercel.app
   ```
   Add your custom domain too if you use one. Separate several with commas.

## 9. Cloudflare Tunnel (later)

The tunnel gives your laptop a public HTTPS address without opening any router ports. The backend keeps listening only on `127.0.0.1`.

**Quick test (temporary random URL, no account):**
```bat
winget install Cloudflare.cloudflared
cloudflared tunnel --url http://localhost:4000
```
It prints a `https://something.trycloudflare.com` address. Put it in Vercel as `VITE_API_BASE_URL`. The address changes every time you restart it, so this is for testing only.

**Permanent URL (needs a free Cloudflare account and a domain on Cloudflare):**
```bat
cloudflared tunnel login
cloudflared tunnel create frames
cloudflared tunnel route dns frames photos.your-domain.com
```
Create `C:\Users\YOUR_NAME\.cloudflared\config.yml`:
```yaml
tunnel: frames
credentials-file: C:\Users\YOUR_NAME\.cloudflared\TUNNEL-ID.json
ingress:
  - hostname: photos.your-domain.com
    service: http://localhost:4000
  - service: http_status:404
```
Run it:
```bat
cloudflared tunnel run frames
```
Keep both the backend and the tunnel running while visitors use the site. When your laptop sleeps or is off, the site shows its "Photo server is offline" screen and recovers by itself when you're back. In Windows Power settings, set "Sleep" to Never while the event gallery is live.

The maintenance endpoints refuse any request that arrives through the tunnel, so `npm run scan` only works from the laptop itself.

## Settings (`.env`)

| Name | Default | Meaning |
|---|---|---|
| `PORT` | `4000` | backend port |
| `PHOTO_DIR` | `./photos` | where originals live |
| `THUMBNAIL_DIR` | `./thumbnails` | generated images |
| `DATABASE_PATH` | `./data/gallery.db` | SQLite file |
| `EVENT_DATE` | `2026-12-25` | day every photo is listed under; `off` uses each photo's own date |
| `FACE_MATCH_THRESHOLD` | `0.38` | raise (e.g. 0.45) if strangers appear in results, lower (e.g. 0.33) if photos are missed |
| `SITE_ORIGIN` | `http://localhost:5173,http://127.0.0.1:5173` | websites allowed to call the API |
| `PHOTO_TIMEZONE` | `Asia/Kolkata` | venue time zone |
| `THUMB_SIZE` / `PREVIEW_SIZE` | `480` / `1920` | thumbnail short side / preview long side (px) |
| `SCAN_ON_STARTUP` / `SCAN_INTERVAL_MINUTES` | `true` / `15` | automatic scanning |
| `FFMPEG_PATH` | `auto` | `auto`, `off`, or a full path |
| `ADMIN_TOKEN` | auto | token for the local maintenance endpoint (auto-generated into `data/.admin-token`) |

If you change `PHOTO_TIMEZONE`, `THUMB_SIZE` or `PREVIEW_SIZE`, the next scan re-processes everything automatically.

## Troubleshooting

- **Gallery says "Photo server is offline"**: is `npm start` running? Does `curl http://localhost:4000/api/health` work? Is the frontend's `VITE_API_BASE_URL` right?
- **Browser console shows a CORS error**: add the exact website address to `SITE_ORIGIN` and restart.
- **A photo is missing**: run `npm run status` and look at `failedFiles` for the reason.
- **"Port 4000 is already in use"**: change `PORT` in `.env` (and `VITE_API_BASE_URL`).
- **Wrong hours**: check `PHOTO_TIMEZONE`. Photos without a camera time zone are treated as venue time.
