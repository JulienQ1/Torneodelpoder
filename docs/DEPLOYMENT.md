# Deployment

Torneo del Poder runs **Next.js + Socket.IO in one long-lived Node process**
(`server/index.ts`). It needs a host that keeps a persistent server with
WebSocket support — **not** a serverless platform.

| Platform | Works? | Why |
| --- | --- | --- |
| Railway, Render, Fly.io, any VPS | ✅ | Persistent Node process + WebSockets |
| Netlify, Vercel | ❌ (as-is) | Serverless: no long-lived WebSocket server or shared in-memory room state. Would require moving realtime to a managed service (Ably/Pusher) or a separate socket server + Redis. |

The repo ships a production **`Dockerfile`** that any of the supported hosts can
build, plus a **`railway.json`** for Railway.

---

## Deploy to Railway (recommended)

1. **Create the project**
   - Push this repo to GitHub (already done).
   - On [railway.app](https://railway.app): **New Project → Deploy from GitHub repo** → pick `Torneodelpoder`.
   - Railway detects the `Dockerfile` and `railway.json` and builds automatically.

2. **Networking**
   - In the service’s **Settings → Networking**, click **Generate Domain**.
   - Railway injects `PORT`; the server already reads `process.env.PORT` and binds `0.0.0.0`, so no change is needed.
   - WebSockets work over the generated HTTPS domain out of the box.

3. **(Optional) Postgres for history + saved playlists**
   - **New → Database → Add PostgreSQL**.
   - **Link it to the app service**: open the app service → **Variables** → **New
     Variable** → add `DATABASE_URL` with value `${{Postgres.DATABASE_URL}}`
     (Railway offers it as a reference). This is what connects the app to the DB.
   - **Schema is applied automatically**: on start, `npm start` runs
     `prisma db push` whenever `DATABASE_URL` is set — no manual step. (You can
     still run `npm run db:push` yourself, e.g. via the Railway CLI:
     `railway run npm run db:push`.)
   - Without `DATABASE_URL` the app runs fine; `/history` and saved playlists
     just aren't available.

4. **(Optional) Playlist import keys** — set as service variables (see
   [Getting free API keys](#getting-free-api-keys) below for step-by-step):
   - `YOUTUBE_API_KEY` (reliable, paginated YouTube playlist import — without it
     a best-effort keyless scrape is used instead)
   - `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` (Spotify playlist import)

That’s it — open the generated domain, create a room, and share the **invite
link** (the room header’s “Copy invite link” button) so others join with one
click.

---

## Deploy anywhere with Docker

```bash
docker build -t torneo .
docker run -p 3000:3000 \
  -e NODE_ENV=production \
  # -e DATABASE_URL=postgres://...        # optional: enables /history
  # -e YOUTUBE_API_KEY=...                # optional: YouTube playlist import
  # -e SPOTIFY_CLIENT_ID=... -e SPOTIFY_CLIENT_SECRET=...
  torneo
# ▶ http://localhost:3000
```

The same image runs on Render (Web Service → Docker), Fly.io (`fly launch`
against the Dockerfile), or any container host / VPS.

---

## Getting free API keys

Both are **free** and unlock reliable playlist import. Single-track import and
the whole live tournament work without them.

### YouTube Data API key (`YOUTUBE_API_KEY`)

Enables official, paginated YouTube playlist import (without it, a best-effort
keyless page scrape is used, which can be rate-limited from cloud IPs). No
billing/credit card required — it's covered by the free daily quota (~10,000
units/day; a playlist import costs only a few units).

1. Go to the **Google Cloud Console**: <https://console.cloud.google.com>
2. Top bar → project selector → **New Project** (name it e.g. `Torneo`) →
   **Create**, and make sure it's the selected project.
3. Menu ☰ → **APIs & Services → Library** → search **"YouTube Data API v3"** →
   open it → **Enable**.
4. Menu ☰ → **APIs & Services → Credentials** → **+ Create credentials** →
   **API key**. Copy the key (starts with `AIza…`).
5. *(Recommended)* Click the key → under **API restrictions** choose
   **Restrict key → YouTube Data API v3** → **Save**. (It's used server-side, so
   application restrictions can stay off.)
6. Add it to your host as `YOUTUBE_API_KEY` (on Railway: service → **Variables**
   → **New Variable**), or to a local `.env`:
   ```
   YOUTUBE_API_KEY=AIza...your_key
   ```

Keep the key secret — never commit it; an environment variable is the right home.

### Spotify credentials (`SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET`)

Enables Spotify playlist import and richer track metadata. Also free.

1. Go to the **Spotify Developer Dashboard**:
   <https://developer.spotify.com/dashboard> and log in.
2. **Create app** → give it any name/description. For **Redirect URI** enter any
   valid URL (e.g. `http://localhost:3000`) — this app uses the Client
   Credentials flow and doesn't rely on it. Accept the terms → **Save**.
3. Open the app → **Settings** → copy the **Client ID** and **Client secret**.
4. Add them as environment variables (Railway **Variables**, or local `.env`):
   ```
   SPOTIFY_CLIENT_ID=...your_client_id
   SPOTIFY_CLIENT_SECRET=...your_client_secret
   ```

---

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | provided by host | Port to listen on (defaults to 3000) |
| `DATABASE_URL` | optional | Enables tournament history and saved/shareable playlists |
| `YOUTUBE_API_KEY` | optional | Full YouTube playlist import |
| `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` | optional | Spotify playlist import + richer metadata |
| `ADMIN_TOKEN` | optional | Site-owner key that unlocks deleting tournaments from `/history` (≥ 12 chars) |

Single-track import (YouTube/Spotify) and the entire live tournament work with
**no keys and no database**.

## Deleting tournament history (site admin)

The room admin changes with every room, so deleting the **global** history is
guarded by a secret only the site owner knows:

1. Generate a long random value, e.g. `openssl rand -base64 32`.
2. Add it as `ADMIN_TOKEN` in your host's variables (Railway: service →
   **Variables**). Never commit it. Values shorter than 12 characters are ignored.
3. Open `/history`, click **🔒 Admin**, paste the key → **Déverrouiller**.
   Each tournament gets a **🗑 Supprimer** button, plus **Tout supprimer**.

The key is remembered in that browser's `localStorage` until you click
**Verrouiller**. While it is, every room you join from that browser shows a
**👁 Vision admin** panel with each player's vote (and the unhidden tally),
even in rooms you didn't create. The room sends the key once per connection
(`admin:auth` socket event); other players never receive individual ballots. Without `ADMIN_TOKEN` set, the Admin button doesn't appear and
the delete endpoints answer `503`.

Deleting a tournament removes its room, bracket, rounds, matches and votes. The
song catalogue and saved playlists (`/p/<code>`) are kept.

API (for scripting), all with `Authorization: Bearer <ADMIN_TOKEN>`:

| Method | Path | Effect |
| --- | --- | --- |
| `POST` | `/api/admin/verify` | `200` if the key is valid, `401` otherwise |
| `DELETE` | `/api/history/<roomId>` | Delete one finished tournament (`404` if unknown) |
| `DELETE` | `/api/history` | Delete every finished tournament → `{ "deleted": n }` |

## Scaling note

Live room state is in-memory in a single process, so run **one instance** (no
horizontal autoscaling) until state is externalised. To scale out later: move
room state to Redis and add the Socket.IO Redis adapter — the transport-agnostic
`RoomManager` makes that an additive change (see `docs/ARCHITECTURE.md`).
