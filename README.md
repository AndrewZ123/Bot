# Hermes Companion

A Next.js App Router web application and installable Progressive Web App (PWA) for your self-hosted [Nous Research Hermes Agent](https://github.com/NousResearch/hermes-agent) gateway.

## Architecture & Security

- **Server-Side Proxy**: All requests to the Hermes Agent gateway (`/health`, `/v1/models`, `/v1/capabilities`, `/v1/chat/completions`, `/v1/runs/*/stop`, `/v1/runs/*/approval`, `/api/profiles`, `/api/sessions`, `/api/jobs`, `/api/skills`, `/api/approval/pending`) run exclusively through Next.js API routes under `/app/api/hermes/*`. `HERMES_GATEWAY_URL` and `HERMES_API_KEY` never leave the server.
- **Single-Password Gate**: Protected by `APP_PASSWORD` (verified server-side with `scrypt` + `crypto.timingSafeEqual`) and an HMAC-signed `httpOnly` cookie (`hermes_session`), with same-origin CSRF checks on mutations.
- **Private Tailscale HTTPS**: Binds cleanly to `127.0.0.1:3000` for Tailscale Serve without public tunnels.

## Environment Variables

Copy `.env.example` to `.env` and fill in your values:

| Variable | Purpose |
| --- | --- |
| `HERMES_GATEWAY_URL` | Base URL of your Hermes Agent API server (e.g., `http://127.0.0.1:8642` or `http://host.docker.internal:8642`). |
| `HERMES_API_KEY` | Bearer token matching your Hermes `API_SERVER_KEY`. |
| `APP_PASSWORD` | Password required to unlock the web UI. If omitted on first launch, the sign-in screen prompts you to claim a password once. |
| `SESSION_SECRET` | Random 32+ character secret used to sign `httpOnly` session cookies. |
| `APP_URL` | Your Tailscale HTTPS origin (e.g., `https://hermes-ui.tailnet.ts.net`). |

## Run Locally (`npm run build && npm start`)

```bash
npm install
npm run build
npm start
```

The server listens on port `3000`.

## Run with Docker / Docker Compose

```bash
cp .env.example .env
# Edit .env with your Hermes gateway URL, API key, APP_PASSWORD, and SESSION_SECRET
docker compose up -d --build
```

`docker-compose.yml` binds `127.0.0.1:3000:3000` and enables `host.docker.internal` if Hermes runs on the Docker host.

## Serve Privately Over Tailscale HTTPS

On your host machine running Tailscale:

```bash
tailscale serve --bg 3000
```

This exposes your local port `3000` strictly to devices on your tailnet over a valid Tailscale HTTPS certificate (`https://<machine>.<tailnet>.ts.net`), enabling service worker registration and PWA installation without any public internet exposure.

## Install as an App (PWA)

### iPhone / iPad (iOS Safari)
1. Open your Tailscale HTTPS URL in **Safari**.
2. Sign in with your workspace password.
3. Tap the **Share** button in Safari's toolbar.
4. Scroll down and tap **Add to Home Screen**.
5. Launch **Hermes** from your Home Screen for full-screen standalone mode with notch/home-bar safe-area support.

### Desktop (Chrome / Edge / Safari on macOS & Windows)
- **Chrome / Edge**: Open **Settings → General → Install App** inside the app (or click the browser address bar install icon).
- **Safari (macOS)**: Click **File → Add to Dock...**.

## Hermes Gateway Notes

- **Supported Gateway Features**: Multi-profile routing (`/api/profiles` and `/p/<profile>/...` with single-profile fallback), real-time token/reasoning/tool-progress streaming (`/v1/chat/completions`), run cancellation (`/v1/runs/{id}/stop`), pending tool approvals (`/v1/runs/{id}/approval`), conversation history (`/api/sessions` & `/api/sessions/{id}/messages`), scheduled routines (`/api/jobs`), skills (`/api/skills`), and image attachments.
- **Not Exposed by Hermes Gateway**: Live remote-desktop/VNC streaming and profile creation/teammate billing endpoints are not part of Hermes Agent's API server and are intentionally omitted from the UI rather than mocked.
