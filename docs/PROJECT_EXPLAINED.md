# AgriSmart explained, top to bottom

## 1. What it is

A voice-first farming assistant for Indian farmers in 11 languages. A farmer asks by voice or
text and gets weather, mandi (market) prices, crop advice, disease and pest checks from a photo,
government schemes, yield and profit estimates, and a farm task calendar.

## 2. The layers

```
 Farmer app (Android + web)      Admin dashboard        Any phone (voice call)
        Expo / React Native          Next.js                   Twilio
                 \                      |                       /
                  +---------------- HTTPS /api/v1 -------------+
                                        |
                 FastAPI backend: auth, assistant, voice, domain services
                    |                |                  |
              PostgreSQL        ML models         External data
                                XGBoost, ONNX     Open-Meteo, Agmarknet, myScheme
                    |
                 Worker: alerts, scheme sync, outbound calls
```

## 3. Layer 1: the farmer app (`mobile/`)

| Tool | Used for | Why this one |
|---|---|---|
| Expo + React Native | One codebase for Android, iOS and web | A small team cannot maintain three apps |
| TypeScript | All app code | Catches wrong field names before the app runs |
| expo-router | Screens and navigation | Each file is a screen; signed-out users cannot reach signed-in routes |
| TanStack Query | Server data | Caching, retry and refresh without hand-written state |
| i18next | 11 languages | Strings live in one JSON file per language |
| expo-secure-store | Login tokens | Uses the phone's encrypted keystore |
| expo-audio, expo-speech | Record questions, read answers | Many farmers prefer speaking to typing |
| expo-image-picker | Leaf and pest photos | Camera and gallery |
| expo-location | Farmer's place | Weather and prices depend on it |

**Sign-in.** Mobile number plus a 4-digit PIN. The first time, the PIN is entered twice. The app
asks for it again on every opening, and after more than one minute in the background. Five wrong
tries lock the account for 15 minutes. An admin can reset a forgotten PIN.

## 4. Layer 2: the API (`backend/`)

| Tool | Used for | Why |
|---|---|---|
| Python 3.12 | Language | Same language as the ML training code |
| FastAPI | HTTP API | Async, validates input automatically, generates API docs |
| Pydantic | Request and response shapes | Bad input is rejected before it reaches the logic |
| SQLAlchemy 2 (async) + asyncpg | Database access | Parameterised queries (no SQL injection), non-blocking |
| Alembic | Schema changes | Every database change is versioned |
| PyJWT | Access tokens | The server can check them without a database lookup |
| Argon2 | PIN and password hashing | Slow on purpose, so stolen hashes are costly to crack |
| httpx | Calls to external services | Async with timeouts |

It is a **modular monolith**: one program with separate folders per domain (`auth`, `farm`,
`crop`, `market`, ...). That is simpler to run than microservices and still keeps code separated.

**Security.** Short-lived JWT access token; refresh token stored only as a SHA-256 hash and
replaced on every use; roles (farmer, admin); a farmer can only read their own farm; sliding
window rate limit; image size limits.

## 5. Layer 3: the assistant, "AgriBrain"

`question -> normalise -> detect intent -> run a tool -> fill a language template`

**Intent detection is rule-based** (`assistant/nlu.py`):

1. Normalise the text (Unicode NFC, lower case, strip punctuation, unify Hindi/Marathi spellings).
2. Match each intent's keyword list for that language, plus English words, since farmers mix them.
3. Score: one point per match, extra for multi-word phrases. Highest score wins.
4. Extract the crop name (longest match wins, so "black gram" beats "gram") and "tomorrow".
5. Indian languages add endings to words, so matching is at the start of a word.

**Why rules and not an AI chatbot?** They are free, instant, predictable and testable. A language
model can invent a price or a pesticide dose. Here every fact comes from a tool or database. A
model (Gemini or Ollama) is optional and only handles questions the rules cannot match.

**Voice.** Speech to text, then the same assistant, then text to speech. Providers: Sarvam,
Bhashini, Gemini, or local Whisper (speech to text only), with fallback if one fails. Without a
provider the farmer can still type.

## 6. Layer 4: the machine learning (`ml/` trains, `backend/app/ml` serves)

### 6.1 Crop recommendation: XGBoost classifier

- **Input:** nitrogen, phosphorus, potassium, pH, temperature, humidity, rainfall.
- **Algorithm:** gradient-boosted decision trees. Each new tree corrects the errors of the
  earlier ones.
- **Why:** the best fit for a small table of numbers. It trains in minutes on a laptop; a neural
  network would need much more data.
- **Tuning:** random search with 5-fold cross-validation, scored by log loss.
- **Problem found:** the public dataset is partly synthetic and knows nothing about region, so
  the model alone recommended jute and coffee to a paddy farmer in Thanjavur.
- **Fix:** `score = model fit x share of land that crop has in the state and season x farming rules`
  (wrong season x0.3, wrong soil x0.5, water risk x0.5, same as last crop x0.8, and so on).
  This is the idea of Bayes' rule: evidence from the soil times what is normally grown there.
  The model's probabilities are first softened (square root) because it is over-confident.
- **Result:** 99.55 % on held-out rows. This only describes the dataset, not real fields.

### 6.2 Yield: XGBoost quantile regression

- Predicts three values: low (P10), middle (P50) and high (P90), using pinball loss.
- **Why:** one number would look like a promise. A range is honest.
- **Split by year** (train on the past, test on later years), which is how it is really used.
- The range is widened until it covers about 80 % of validation outcomes.
- **Result:** R² 0.907 on 2018-2020; the range covered 78.5 % of cases.

### 6.3 Plant disease and pest photos: MobileNetV3

- A small convolutional neural network, **transfer learning** from ImageNet: first train only
  the new last layer, then fine-tune the whole network. Augmentation (crop, flip, rotate,
  colour change) helps it cope with different photos.
- **Why MobileNetV3:** small and fast enough for a free CPU server.
- **ONNX + INT8 quantisation:** about 4.9 MB, roughly 20-60 ms per photo, without PyTorch on
  the server. INT8 is used only if it loses at most one accuracy point.
- **Results:** disease 99.8 % on 38 classes (lab photos); pest 93.2 % on 12 classes.

### 6.4 Guards against wrong answers

A model always picks some class, even for a photo of a wall. So:

1. **Blur and noise check** using the variance of the Laplacian (a sharpness measure).
2. **Subject gate:** a small model that asks "is this a leaf or insect at all?"
3. **Cross-check:** if the pest model is surer than the disease model (or the reverse), reject.
4. **Confidence threshold:** below it, the app asks for a clearer photo.

The model only names the problem. Treatment advice comes from the knowledge database.

## 7. Layer 5: plain rules (no ML, on purpose)

| Feature | Method | Why not ML |
|---|---|---|
| Weather alerts | India Meteorological Department rain limits, heat, frost, wind, dry spell | The thresholds are known |
| Scheme eligibility | Each rule gives pass, fail or unknown | The law is exact; "unknown" names the missing fact |
| Profit | Arithmetic with what-if cases | There is nothing to predict |
| Farm calendar | Crop template dates counted from sowing | Agronomy schedules are fixed |
| Market prices | Real Agmarknet observations | Never shown as a forecast |

## 8. Layer 6: data

- **PostgreSQL** (Supabase in the free deployment): farmers, farms, soil tests, crop cycles,
  prices, schemes, knowledge, chats, alerts.
- **Open-Meteo** for weather (no key), **Agmarknet** for prices, **myScheme** for schemes (key).
- Weather and prices are cached, so outside services are not called for every farmer.

## 9. Layer 7: admin and worker

- **Admin** (`admin/`, Next.js + Tailwind): farmers, PIN reset, support chat, alerts, schemes,
  models, analytics. Login tokens stay in httpOnly cookies that page scripts cannot read.
- **Worker** (`backend/app/worker.py`): sends weather, task, price and outbreak alerts by push,
  SMS or voice call, and syncs schemes.

## 10. Layer 8: deployment

| Piece | Where |
|---|---|
| API, worker, models, web app | Docker on a Hugging Face Space |
| Database | Supabase |
| Admin | Vercel, deploys from `main` |
| Android APK | Built by GitHub Actions from `main` |
| Larger setup | Docker Compose: nginx load balancer, three API copies, PostgreSQL |
| Quality | pytest, ruff, TypeScript check, ESLint, run by GitHub Actions |

## 11. Honest limits

- PIN sign-in does not prove the person owns the number. The first one to register a number
  sets its PIN. Use SMS codes if that matters.
- The ML accuracies come from public datasets, not Indian field trials.
- Disease advice should be checked by an agronomist.
- Voice needs a provider key.
