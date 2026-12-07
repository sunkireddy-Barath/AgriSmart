# AgriSmart

A voice-first farming assistant for Indian farmers in **11 languages**: English, हिन्दी, বাংলা,
తెలుగు, मराठी, தமிழ், ગુજરાતી, ಕನ್ನಡ, മലയാളം, ଓଡ଼ିଆ and ਪੰਜਾਬੀ. Farmers ask by voice or text in the
app, on the web, or by calling from any phone. They get answers about weather, mandi prices,
which crop to grow, plant diseases and pests, government schemes, yield, profit and farm tasks.

| Folder | What it is | Stack |
|---|---|---|
| [`backend/`](backend/) | API, AgriBrain assistant, voice and phone gateway, notifications | FastAPI · PostgreSQL · SQLAlchemy 2 (async) |
| [`mobile/`](mobile/) | Farmer app for Android, iOS **and web** | Expo SDK 57 · React Native · expo-router |
| [`admin/`](admin/) | Operations dashboard: farmers, alerts, schemes, models, analytics | Next.js 16 · Tailwind v4 |
| [`ml/`](ml/) | Training notebooks for the four models | Jupyter · XGBoost · PyTorch → ONNX |
| [`deploy/`](deploy/) | Production stack with a load balancer | Docker Compose · nginx |
| `legacy/` | The previous prototype, kept for reference; safe to delete | — |

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    APP[Mobile / web app]
    PHONE[Any phone<br/>Twilio call]
    ADMIN[Admin dashboard]
  end
  LB[nginx<br/>least_conn load balancer]
  subgraph API["API replicas (FastAPI, stateless)"]
    BRAIN[AgriBrain<br/>intent → tool → template]
    ML[Model runtime<br/>XGBoost · ONNX]
    VOICE[Voice<br/>Sarvam · Bhashini · Whisper]
  end
  WORKER[Worker<br/>alerts · calls · scheme sync]
  DB[(PostgreSQL)]
  APP --> LB
  PHONE --> LB
  ADMIN -->|server-side, httpOnly cookies| LB
  LB --> API
  API --> DB
  WORKER --> DB
  API -.-> EXT[Open-Meteo weather<br/>Agmarknet prices<br/>myScheme schemes]
  WORKER -.-> EXT
```

* **Facts come from tools and data, never from an LLM.** AgriBrain detects the intent
  (rule-based NLU with lexicons for all 11 languages and code-mixed speech), then calls a tool:
  weather, prices, a model, eligibility rules or the calendar. It answers from language
  templates. An optional LLM (Ollama or Gemini) is used only for open small talk.
* **The API is a modular monolith.** Each domain (`auth`, `farmer`, `farm`, `crop`, `disease`,
  `pest`, `yield_prediction`, `weather`, `market`, `schemes`, `profit`, `calendar`,
  `notification`, `voice`, `assistant`, `ml`, `admin`) has its own models, schemas, service
  and router.
* **API replicas are stateless.** They scale behind nginx. CPU-bound inference runs in a
  bounded thread pool (`ML_MAX_CONCURRENCY`). Rate limits, idempotency keys, request IDs,
  JSON logs, Prometheus `/metrics`, and `/health` and `/ready` checks are built in.
* **Photos are checked before the model sees them.** Blurry, flat, gradient or pure-noise
  images are refused with a "retake the photo" message in the farmer's language, because the
  disease model alone accepted 99 % of gradients and 84 % of noise at its threshold
  (`ml/eval_robustness.py` measures this: clean, damaged and non-leaf inputs).
* **Models are immutable, versioned artifacts** (`crop_v1`, `yield_v2`, …) with their metrics
  in `metadata.json`. Activating a version in the admin switches every replica within a
  minute. Rolling back is the same action.

## Data sources: what is live and what is not

| Feature | Source | Key needed? |
|---|---|---|
| Weather, 7-day forecast, alerts | [Open-Meteo](https://open-meteo.com) (live) | No |
| Coordinates for a typed village or district | Open-Meteo geocoding (GeoNames) | No |
| Mandi prices | Live, no key: official Agmarknet 2.0 daily reports (`MARKET_PROVIDER=agmarknet`). Or: data.gov.in Agmarknet API (`MARKET_PROVIDER=data_gov_in`). Or: CSV downloads from [agmarknet.gov.in](https://agmarknet.gov.in) imported via the admin or `python -m app.cli import-prices` | Free data.gov.in key for live |
| Government schemes | Curated official records (`backend/seeds/schemes.json`, each with a source link and a verification date) plus a **live myScheme sync** (`SCHEME_PROVIDER=myscheme`). New schemes are announced to farmers automatically | myScheme API key via [API Setu](https://apisetu.gov.in) |
| Speech recognition, multi-voice TTS, translation | [Sarvam AI](https://www.sarvam.ai) (Bulbul v3, Saaras, Mayura); or [Bhashini](https://bhashini.gov.in); or local Whisper for ASR only | Sarvam or Bhashini key |
| Crop, yield, disease and pest models | Trained here from public datasets (see [`ml/README.md`](ml/README.md)) | No |
| Which crops each state plants per season | Government crop statistics (area by state, season and year), shipped with the crop model | No |

**Automatic alerts.** The worker sends these on its own, targeted by state, district, crop,
language and each farmer's preferences:
- weather warnings
- next-day farm tasks
- mandi price moves of 10 % or more for crops the farmer grows
- disease outbreaks (the same disease confirmed by photos from 3 or more farmers in a district within 7 days)
- newly published schemes

Smartphones get a push notification. Button phones get a voice call in their language, or an SMS.

Nothing is mocked in production paths. When a source is not configured, the app says so
plainly; for example, "no recent price for this crop" rather than an invented number.
myScheme's public website has no open API. Its data API needs a key, which partners obtain
through API Setu, so live scheme sync stays off until that key is set.

## Run it locally

After the one-time setup below, start everything (database, API, worker, admin, mobile)
with one command, and stop it the same way:

```powershell
powershell -ExecutionPolicy Bypass -File .\start-all.ps1
powershell -ExecutionPolicy Bypass -File .\stop-all.ps1
```

Each service opens in its own window. Scan the QR code in the "AgriSmart Mobile" window
with Expo Go; the phone must be on the same Wi-Fi as the PC.

### One-time setup

Prerequisites: Python 3.12, Node 24, and PostgreSQL 16 (any local install or Docker).

```powershell
# 1. Backend: http://127.0.0.1:8000 (API docs at /docs)
cd backend
python -m venv .venv; .venv\Scripts\pip install -e ".[dev]"
copy .env.example .env            # set DATABASE_URL and JWT_SECRET; add keys you have
.venv\Scripts\alembic upgrade head
.venv\Scripts\python -m app.cli seed
.venv\Scripts\python -m app.cli create-admin you@example.in
.venv\Scripts\uvicorn app.main:app --port 8000          # API
.venv\Scripts\python -m app.worker                       # alerts, calls, scheme sync

# 2. Models: train in Jupyter, then register (details in ml/README.md)
cd ..\ml; .venv\Scripts\jupyter lab notebooks
cd ..\backend; .venv\Scripts\python -m app.cli register-model crop crop_v1 --activate

# 3. Farmer app: Android, iOS or web
cd ..\mobile; npm install
$env:EXPO_PUBLIC_API_URL="http://127.0.0.1:8000"
npm run web          # or: npm start, then scan the QR code with Expo Go

# 4. Admin dashboard: http://localhost:3000
cd ..\admin; npm install
$env:AGRISMART_API_URL="http://127.0.0.1:8000"; npm run dev
```

On Windows, use `127.0.0.1`, not `localhost`. `localhost` tries IPv6 first and adds about
200 ms to every new connection.

### Using Supabase as the database

Supabase is plain PostgreSQL, so only `DATABASE_URL` changes. In the Supabase dashboard,
click **Connect** and copy the **Session pooler** string (port 5432). Put it in
`backend/.env` with the `+asyncpg` driver:

```
DATABASE_URL=postgresql+asyncpg://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
```

Then run `alembic upgrade head` and `python -m app.cli seed` as above. The transaction
pooler (port 6543) also works; the backend turns off prepared statements for it
automatically. The backend owns the schema through Alembic, so use a Supabase project
(or an empty database) that is not shared with other apps' tables.

## Deploy (Docker, load-balanced)

```bash
cd deploy
cp .env.example .env      # passwords, JWT secret, public URLs, provider keys
docker compose up -d --build
```

Compose runs these services:
- **postgres**
- **migrate** (one-shot Alembic)
- **api** × `API_REPLICAS` (default 3)
- **worker**
- **admin**
- **nginx**, which balances with `least_conn` and keepalive, upgrades WebSockets for the phone line, rate-limits at the edge, and keeps `/metrics` private.

The Postgres connection budget is documented in `docker-compose.yml`. Put models in the
`models` volume and register them from the admin dashboard.

## Quality checks

| Part | Command | Status |
|---|---|---|
| Backend | `pytest` (SQLite) · `TEST_DATABASE_URL=postgresql+asyncpg://… pytest` | 222 passed (SQLite) |
| Backend lint | `ruff check app` | clean |
| ML contract | `cd ml; pytest tests` | 6 passed |
| Mobile | `npm run typecheck` · `npm run lint` · `npx expo export --platform web` | clean |
| Admin | `npm run lint` · `npm run build` | clean |
| Load | `python -m loadtest.loadtest --url … --server-ports …` | 100 farmers through a 3-instance balancer: p95 71 ms, 0 errors; 1,000 farmers: 0 errors. See [`backend/loadtest/README.md`](backend/loadtest/README.md) |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## Languages

Every user-facing string exists in all 11 languages:
- app UI: `mobile/src/i18n/locales/`
- spoken and written answers: `backend/app/language/locales/`
- speech understanding: `backend/app/assistant/lexicons/`
- crop names: `backend/seeds/crops.json`

To add a language, add one file to each of those folders, then add a `Language` enum member
in `backend/app/core/language.py` and an entry in `mobile/src/i18n/index.ts`.
