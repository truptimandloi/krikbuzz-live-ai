# Krikbuzz Live

Real-time cricket application featuring a continuous demo match simulator, live WebSocket ball feed with gap-free reconnect replay, authenticated over predictions with leaderboard, moderated fan chat, asynchronous AI commentary, and grounded Ask the Match Q&A.

## Features

- **Live Scoreboard & Ball-by-Ball Feed:** authoritative score, overs, run rate, innings, target, cycle tracking, and automatic real-time updates over Socket.IO.
- **Continuous Demo Match Simulator:** generates realistic deliveries (`0`, `1`, `2`, `3`, `4`, `6`, wickets, wides, no-balls, byes, leg-byes) every 3 seconds with proper cricket scoring, strike/bowler rotation, innings transitions, and multi-cycle rollover preserving historical balls and globally unique `seq` numbers.
- **Reconnect Replay:** Socket.IO clients connect on `/ws?matchId=demo&since=<seq>` and replay missed deliveries strictly in ascending order with per-socket buffering so zero balls are missed or duplicated.
- **Authentication & RBAC:** JWT (`HS256`) + `bcrypt` hashing, default `"fan"` signup role (privilege escalation blocked), `protect` / `adminOnly` middleware, and an environment-driven admin seed script.
- **Over Predictions & Leaderboard:** authenticated users predict `"0-5"`, `"6-10"`, or `"11+"` runs for upcoming overs; completed overs (6 legal balls, including extras) score idempotently (`+10` points) and feed a privacy-safe cycle-scoped leaderboard (no emails or passwords exposed).
- **Fan Chat + Moderation:** persistent match-room chat over Socket.IO and REST, `5 messages / 10 seconds` rate limiting per user, duplicate detection, and layered abuse moderation (deterministic filter + optional Gemini AI classifier) rejecting abusive content with `422` / `chat:error`.
- **AI Commentary & Grounded Ask the Match:** non-blocking Gemini commentary saved per ball and emitted on `ball:commentary` (with fact-validation and deterministic fallback), plus authenticated `POST /api/matches/:id/ask` strictly grounded in persisted `Match` and `Ball` records.
- **Responsive Next.js Frontend:** Home match hub (`/`), live Match Centre (`/match/[id]`), Login (`/login`), Signup (`/signup`), and Profile (`/profile`).

## Architecture & Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, `socket.io-client`
- **Backend:** Node.js (ESM, `>=20`), Express 5, Socket.IO, Mongoose 9, `bcrypt`, `jsonwebtoken`, `helmet`, `cors`, `dotenv`
- **Database:** MongoDB (WiredTiger persistent storage)
- **AI:** Optional Google Gemini REST API (`fetch` with strict `AbortController` timeout + deterministic grounded fallbacks)

```text
krikbuzz/
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/          # env validation & Mongoose connection
│       ├── controllers/     # auth, health, match, prediction, chat, ask
│       ├── data/            # India vs Australia demo lineups
│       ├── middlewares/     # protect/adminOnly, requireDatabase, notFound, errorHandler
│       ├── models/          # User, Match, Ball, Prediction, ChatMessage
│       ├── routes/          # index, health, auth, matches
│       ├── scripts/         # seedAdmin.js, seedDemoMatch.js
│       ├── services/        # scoreEngine, deliveryGenerator, ballPersistence, ballSimulator,
│       │                    # ballEvents, commentaryEvents, chatEvents, socketService,
│       │                    # predictionService, chatRateLimiter, moderationService,
│       │                    # chatService, geminiClient, commentaryService, askMatchService
│       └── utils/           # AppError, jwt, validators
├── frontend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app/             # /, /match/[id], /login, /signup, /profile
│       ├── components/      # layout, ui, auth, match, scoreboard, ball-feed, predictions, chat, ask-match
│       ├── context/         # AuthContext
│       ├── lib/             # api/client, api/auth, api/matches, socket/matchSocket, cricket, env
│       └── types/           # api, auth, match, socket
├── scripts/                 # dev.mjs, start.mjs
├── .gitignore
├── package.json
└── README.md
```

## Local Setup

```bash
# 1. Install dependencies
npm run install:all

# 2. Copy environment templates
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local

# 3. Edit backend/.env with your MONGODB_URI and a strong JWT_SECRET
#    (Optional) Set GEMINI_API_KEY for live Gemini AI features

# 4. Seed the demo match (idempotent)
npm --prefix backend run seed:demo

# 5. (Optional) Seed an admin user after setting ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD
npm --prefix backend run seed:admin

# 6. Run backend (http://localhost:5000) and frontend (http://localhost:3000)
npm run dev
```

Generate a strong `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

## Environment Variables

### Backend (`backend/.env`)

| Variable | Default | Required | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | `development` | No | `development` or `production` |
| `PORT` | `5000` | No | HTTP + Socket.IO server port |
| `MONGODB_URI` | — | **Yes (prod)** | MongoDB connection string (local or Atlas) |
| `CORS_ORIGIN` | `http://localhost:3000` | **Yes (prod)** | Comma-separated allowed frontend origins |
| `JWT_SECRET` | — | **Yes (prod)** | Secret key for signing `HS256` JWTs (never hardcode) |
| `JWT_EXPIRES_IN` | `7d` | No | JWT expiration window |
| `ADMIN_NAME` | `Admin` | Seed only | Display name for `seedAdmin.js` |
| `ADMIN_EMAIL` | — | Seed only | Email for `seedAdmin.js` |
| `ADMIN_PASSWORD` | — | Seed only | Strong password for `seedAdmin.js` |
| `SIMULATOR_ENABLED` | `true` | No | Set `false` to disable the demo ball simulator |
| `SIMULATOR_INTERVAL_MS` | `3000` | No | Delivery interval in milliseconds |
| `GEMINI_API_KEY` | — | No | Optional Gemini API key (falls back safely if unset) |
| `GEMINI_MODERATION_MODEL` | `gemini-2.0-flash` | No | Model for chat moderation |
| `GEMINI_COMMENTARY_MODEL` | `gemini-2.0-flash` | No | Model for async ball commentary |
| `GEMINI_ASK_MODEL` | `gemini-2.0-flash` | No | Model for grounded Ask the Match |
| `GEMINI_TIMEOUT_MS` | `4000` | No | Request timeout for Gemini API calls |

### Frontend (`frontend/.env.local`)

| Variable | Default | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:5000` | Public backend base URL (no trailing slash) |

> Never put secrets (`JWT_SECRET`, `GEMINI_API_KEY`, `MONGODB_URI`, `ADMIN_PASSWORD`) in `NEXT_PUBLIC_*` variables.

## REST API Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns exactly `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | Public | Registers a `"fan"` user, returns `{ token, user }` |
| `POST` | `/api/auth/login` | Public | Authenticates user, returns `{ token, user }` |
| `GET` | `/api/auth/me` | Bearer JWT | Returns `{ user }` |
| `GET` | `/api/auth/admin-check` | Admin JWT | Verifies backend admin RBAC |
| `GET` | `/api/matches` | Public | Lists available matches `{ matches }` |
| `GET` | `/api/matches/:id` | Public | Match details by `matchId` or `ObjectId` `{ match }` |
| `GET` | `/api/matches/:id/balls?since=<seq>&cycle=<n>` | Public | Ascending deliveries `{ balls }` |
| `POST` | `/api/matches/:id/predictions` | Bearer JWT | Submit `{ innings, over, bucket }` for upcoming over |
| `GET` | `/api/matches/:id/leaderboard?cycle=<n>` | Public | Privacy-safe ranked leaderboard (no email/password) |
| `GET` | `/api/matches/:id/chat?limit=<1..100>` | Public | Recent chat history (oldest → newest) |
| `POST` | `/api/matches/:id/chat` | Bearer JWT | Moderated, rate-limited chat post (`422` abuse, `429` rate limit, `409` duplicate) |
| `POST` | `/api/matches/:id/ask` | Bearer JWT | Grounded Q&A `{ question }` → `{ answer }` |

## Socket.IO Events

Attached to the existing HTTP server on path `/ws`:

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', {
  path: '/ws',
  query: { matchId: 'demo', since: '0' },
  auth: { token: jwtToken }, // optional; omit for read-only guest mode
});
```

- **Server → Client `ball`:** `{ type: "ball", seq, id, matchId, cycle, innings, over, ball, batsman, bowler, runs, extras, extraType, wicket, deliveryType, commentary, timestamp, ... }`
- **Server → Client `ball:commentary`:** `{ type: "ball:commentary", matchId, ballId, seq, cycle, innings, over, ball, commentary, commentarySource, updatedAt }`
- **Client → Server `chat:send`:** `{ message, clientMessageId?, matchId? }` with optional ack callback `(res) => {}`
- **Server → Client `chat:message`:** `{ id, user, userName, matchId, message, createdAt, updatedAt }`
- **Server → Client `chat:error`:** `{ error, statusCode, code, retryAfterMs? }`

## Testing & Verification Commands

```bash
# Frontend checks
npm run typecheck:frontend
npm run lint:frontend
npm run build

# Backend syntax checks
node --check backend/src/server.js

# Production start
npm run start
```

Automated integration tests (Steps 2–10) were executed against an isolated temporary MongoDB instance (WiredTiger disk-backed restart test in Step 10) covering auth, match/ball APIs, score engine, continuous cycle rollover, Socket.IO replay & 50-client fanout, predictions/leaderboard, chat/moderation/rate limits, and AI commentary/Ask the Match.

## Deployment Instructions

1. **Database:** Provision a persistent MongoDB database (e.g., MongoDB Atlas) and copy its connection string.
2. **Backend (Render / Railway / Fly.io / VM):**
   - Build/start: `npm --prefix backend install` → `npm --prefix backend run start`
   - Set env vars: `NODE_ENV=production`, `PORT`, `MONGODB_URI`, `CORS_ORIGIN=https://<your-frontend-domain>`, `JWT_SECRET`, `SIMULATOR_ENABLED=true`, optional `GEMINI_API_KEY`.
   - Run `npm --prefix backend run seed:demo` once against production MongoDB.
   - Verify `GET https://<your-backend-domain>/api/health` returns `{"status":"ok"}`.
3. **Frontend (Vercel / Netlify / Node host):**
   - Root directory: `frontend`, build command: `npm run build`, output: `.next`.
   - Set `NEXT_PUBLIC_API_URL=https://<your-backend-domain>`.
   - Ensure the deployed frontend origin matches backend `CORS_ORIGIN` exactly.

## Known Limitations

- **Single-process rate limiters & simulator lock:** chat/ask rate limiters and the simulator singleton guard live in memory; horizontal scaling requires Redis (for rate limits + Socket.IO adapter) and a distributed leader lock for the simulator.
- **No standalone MongoDB transactions:** consistency writes `Ball` first with unique `(matchId, seq)` and reconciles `Match` from the `Ball` stream on error/restart.
- **Frontend `postcss` advisory:** `npm --prefix frontend audit` reports 2 advisories (1 moderate, 1 high) in `postcss` bundled transitively inside `next@15.5.31`; the automated fix requires a major upgrade to `next@16.5.3`.
- **Optional Gemini API:** if `GEMINI_API_KEY` is unset, moderation, commentary, and Ask the Match run safely using deterministic fallbacks.

## 20-Minute Walkthrough Outline

1. **Architecture Overview (3 min):** monorepo split (`frontend/`, `backend/`), Express + Socket.IO single HTTP server, Mongoose schemas (`User`, `Match`, `Ball`, `Prediction`, `ChatMessage`), decoupled event buses (`ballEvents`, `commentaryEvents`, `chatEvents`).
2. **Live Feed & Continuous Simulator (4 min):** `scoreEngine.js` rules (extras, strike/bowler rotation, innings transitions), monotonic `cycle` + globally unique `seq`, crash recovery via deterministic replay from `Ball` records.
3. **WebSocket Reconnect Replay (3 min):** `/ws?matchId=demo&since=<seq>`, per-socket replay buffering preventing missed or duplicate deliveries across the replay-to-live handoff, 50-client fanout.
4. **Predictions & Leaderboard (3 min):** unique compound index `(user, matchId, cycle, innings, over)`, pre-over lock (even after a wide), atomic idempotent `{ isScored: false }` scoring, privacy-safe MongoDB aggregation.
5. **Fan Chat & Moderation (3 min):** shared REST + Socket.IO service, sliding-window `5/10s` rate limiter, duplicate prevention, baseline + Gemini moderation returning `422` / `chat:error`.
6. **Grounded AI Commentary & Ask the Match (2 min):** non-blocking `setImmediate` commentary with hallucination checks and `ball:commentary` updates; Ask Match strictly grounded in `Match` + active-cycle `Ball` facts with explicit refusals and safe fallbacks.
7. **Production Scaling & Next Steps (2 min):** Redis adapter & distributed rate limits/leader lock, MongoDB replica set transactions, Next.js 16 upgrade, automated CI/E2E browser tests.
# krikbuzz-live-ai
