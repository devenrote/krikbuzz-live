# Krikbuzz Live — AI-Powered Real-Time Cricket Match Centre

Full-stack real-time cricket dashboard built for the **India AI Open Round 2 Full Stack Developer** challenge.

Features end-to-end **Node.js + Express + Prisma + PostgreSQL + Socket.IO/WebSocket + Google Gemini AI + React (Vite + Tailwind)** with gapless reconnection recovery, live over predictions, database-aggregated leaderboard, rate-limited & moderated fan chat, non-blocking AI commentary, and strictly fact-grounded match Q&A.

---

## Project Structure

```text
krikbuzz-live/
├── docker-compose.yml              # Local PostgreSQL 16 service
├── render.yaml                     # Render backend + managed PostgreSQL blueprint
├── .env.example                    # Combined env var reference
├── package.json                    # Convenience workspace scripts
├── backend/
│   ├── package.json
│   ├── vitest.config.js
│   ├── .env.example
│   ├── prisma/
│   │   ├── schema.prisma           # Normalized PostgreSQL schema
│   │   ├── migrations/             # Initial SQL migration
│   │   └── seed.js                 # Seeds ADMIN user & "demo" match
│   ├── src/
│   │   ├── server.js               # HTTP + WS server bootstrap & auto-simulator
│   │   ├── app.js                  # Express app factory
│   │   ├── config/                 # env.js, constants.js, prisma.js
│   │   ├── middleware/             # auth.js, validate.js, rateLimiter.js, errorHandler.js
│   │   ├── utils/                  # cricket.js, commentary.js, moderation.js
│   │   ├── services/               # auth, match, simulator, realtime, prediction, leaderboard, chat, ai
│   │   ├── controllers/            # REST controllers
│   │   ├── routes/                 # health, auth, match routes
│   │   └── ws/attachRealtime.js    # Dual Socket.IO + raw WebSocket dispatcher on /ws
│   └── tests/
│       ├── helpers/createTestPrisma.js
│       ├── unit/cricket.test.js
│       └── integration/
│           ├── api.test.js
│           └── websocket.test.js
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── vercel.json                 # SPA rewrite rules for Vercel
    ├── .env.example
    └── src/
        ├── services/               # api.js (Axios), socket.js (Socket.IO on /ws)
        ├── context/                # AuthContext.jsx, MatchContext.jsx
        ├── components/             # Logo, Navbar, MobileBottomNav, ScoreboardCard, BallPill, etc.
        └── pages/                  # Landing, Login, Signup, LiveMatch, Predictions,
                                    # Leaderboard, FanChat, AskAI, AdminDashboard, Profile
```

---

## Local Setup Instructions

### Prerequisites
- Node.js 20+ (tested on Node 24)
- PostgreSQL 14+ (or Docker Desktop)

### 1. Start PostgreSQL
Using Docker:
```bash
docker compose up -d
```
Or point `DATABASE_URL` in `backend/.env` to any running local or hosted PostgreSQL instance.

### 2. Configure Environment Variables
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Update `JWT_SECRET`, `DATABASE_URL`, and optionally `GEMINI_API_KEY`.

### 3. Install Dependencies
```bash
npm run install:all
```

### 4. Generate Prisma Client, Run Migrations & Seed
```bash
cd backend
npx prisma generate
npx prisma migrate deploy
npm run db:seed
```
(For creating new migrations during development, run `npx prisma migrate dev`.)

### 5. Run Backend & Frontend
Terminal 1 (Backend on `http://localhost:5000`, demo simulator starts automatically):
```bash
npm run dev:backend
```
Terminal 2 (Frontend on `http://localhost:5173`):
```bash
npm run dev:frontend
```

Default seeded Admin account (override via `backend/.env`):
- Email: `admin@krikbuzz.live`
- Password: `AdminPassword@123`

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | HTTP & WebSocket server port |
| `NODE_ENV` | No | `development` | `development`, `production`, or `test` |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string |
| `JWT_SECRET` | **Yes** | — | Secret key used to sign/verify JWTs |
| `JWT_EXPIRES_IN` | No | `7d` | JWT expiration window |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` | Comma-separated allowed CORS origins |
| `SIMULATOR_INTERVAL_MS` | No | `3000` | Interval between simulated balls (ms) |
| `AUTO_START_SIMULATOR` | No | `true` | Auto-start `demo` match simulator on boot |
| `ADMIN_NAME` | No | `Match Admin` | Seeded admin display name |
| `ADMIN_EMAIL` | No | `admin@krikbuzz.live` | Seeded admin login email |
| `ADMIN_PASSWORD` | No | `AdminPassword@123` | Seeded admin password |
| `GEMINI_API_KEY` | No | `""` | Google Gemini API key (deterministic fallbacks used if absent) |
| `GEMINI_MODEL` | No | `gemini-2.0-flash` | Gemini model identifier |
| `REDIS_URL` | No | `""` | Optional hook for multi-instance Redis Pub/Sub scaling |

### Frontend (`frontend/.env`)
| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_URL` | No | `http://localhost:5000` | Deployed backend base URL |
| `VITE_WS_URL` | No | `http://localhost:5000` | Deployed WebSocket/Socket.IO origin |

---

## API Endpoint Documentation

### Health
- `GET /api/health` → `{ "status": "ok" }`

### Authentication
- `POST /api/auth/signup` — Body: `{ name, email, password }` → `201 { token, user: { id, name, email, role } }`
- `POST /api/auth/login` — Body: `{ email, password }` → `200 { token, user: { id, name, email, role } }`
- `GET /api/auth/me` *(Auth)* → `200 { user }`

### Matches & Balls
- `GET /api/matches` → `200 { matches: [...] }`
- `GET /api/matches/:id` → `200 { match: { ...activeInnings, inningsList, ... } }`
- `GET /api/matches/:id/balls?since=<seq>` → `200 { balls: [...] }` (ascending `seq > since`)

### Realtime (`/ws`)
Supports **both**:
- Socket.IO client: `io(BASE_URL, { path: '/ws', query: { matchId: 'demo', since: 0 } })`
- Raw WebSocket client: `ws://BASE_URL/ws?matchId=demo&since=0`

Each ball event payload contains:
```json
{
  "type": "ball",
  "seq": 1,
  "matchId": "demo",
  "runs": 4,
  "wicket": false,
  "commentary": "FOUR! Cracking shot by Rohit Sharma off Mitchell Starc to the boundary."
}
```
Reconnecting clients automatically receive all missed balls (`seq > since`) in ascending order while buffering any concurrent live events, then flush and deduplicate before continuing live delivery.

### Predictions & Leaderboard
- `GET /api/matches/:id/predictions` *(Auth)* — User's prediction history & current over lock status.
- `POST /api/matches/:id/predictions` *(Auth)* — Body: `{ bucket: "0-5" | "6-10" | "11+", over?: number }`
  - Enforces one prediction per user per over (`409` on duplicate).
  - Enforces lock once the over begins (`409 OVER_LOCKED`).
  - Scoring on over completion: **10 pts** exact, **3 pts** adjacent, **0 pts** incorrect.
- `GET /api/matches/:id/leaderboard` → `200 { matchId, leaderboard: [{ rank, userId, name, totalPoints, correctPredictions, totalPredictions }] }`

### Fan Chat & AI Moderation
- `GET /api/matches/:id/chat` *(Auth)* → `200 { matchId, messages: [...] }`
- `POST /api/matches/:id/chat` *(Auth)* — Body: `{ text }`
  - Rate limit: **5 messages per 10 seconds per user** (`429`).
  - Abuse detection (local filter + optional Gemini check) returns **HTTP `422`**.

### Ask the Match (Grounded AI)
- `POST /api/matches/:id/ask` *(Auth)* — Body: `{ question }` → `200 { answer, source, matchId }`
  - Retrieves live match facts from PostgreSQL first.
  - Passes only retrieved JSON facts to Gemini with anti-hallucination & prompt-injection guardrails.
  - Falls back to a deterministic fact-grounded engine if Gemini is unconfigured or unavailable.

### Admin Controls (RBAC: `ADMIN` only)
- `POST /api/matches/:id/simulate` *(Admin)* — Body: `{ action?: "start" | "stop" | "step" | "reset", intervalMs?: number }` (`401` unauthenticated, `403` for `FAN`).
- `GET /api/matches/:id/admin/stats` *(Admin)* — Delivery totals, connected WebSocket clients, simulator status.

---

## Testing

```bash
npm run test:backend
```
Covers:
1. Signup, login, duplicate email rejection, exact response shape.
2. Backend-enforced RBAC rejecting unauthenticated (`401`) and `FAN` (`403`) admin calls.
3. Ball simulator sequence monotonicity and cricket math (legal balls, wides, no-balls, run rate, wickets, partnership).
4. Gapless WebSocket & Socket.IO reconnection replay and in-flight live-event buffering.
5. 50 simultaneous WebSocket clients receiving live deliveries in under 1 second.
6. Prediction uniqueness (`409`), over-start locking (`409`), and leaderboard scoring (`10 / 3 / 0`).
7. Chat rate limiting (`429` on 6th msg in 10s) and abuse moderation (`422`).
8. Grounded Ask the Match Q&A and full server resilience when Gemini is unavailable.

---

## Deployment

### Backend + PostgreSQL on Render
1. Push repository to GitHub.
2. In Render, choose **New → Blueprint** and select this repository (`render.yaml` provisions both `krikbuzz-live-api` and `krikbuzz-live-db`).
3. Set `CLIENT_ORIGIN` to your Vercel frontend URL (e.g. `https://krikbuzz-live.vercel.app`) and optionally `GEMINI_API_KEY`.
4. Render runs `npm install && npx prisma generate && npx prisma migrate deploy` automatically on deploy and starts `node src/server.js` (which seeds `admin` & `demo` match and starts the simulator).

### Frontend on Vercel
1. Import the repository into Vercel and set **Root Directory** to `frontend`.
2. Set environment variables:
   - `VITE_API_URL=https://<your-render-service>.onrender.com`
   - `VITE_WS_URL=https://<your-render-service>.onrender.com`
3. Deploy — `frontend/vercel.json` handles React Router SPA rewrites.

---

## Scaling Notes & Known Limitations
- **50+ concurrent WebSocket clients** are supported and integration-tested on a single instance using indexed `seq` lookups and room-scoped broadcasting.
- **Horizontal scaling hook**: `realtimeService.setExternalPublisher(fn)` is included so Redis Pub/Sub can be wired in without refactoring controllers or simulator logic.
- **Rate limiting**: Currently uses a per-process sliding window map; swap for Redis sorted sets if deploying multiple backend replicas behind a load balancer.
- **Simulator loop ownership**: Single-instance mutex (`loops` Map) prevents duplicate loops. Multi-instance deployments should coordinate leader election via PostgreSQL advisory lock or Redis lock.
