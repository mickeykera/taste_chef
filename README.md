# 🍳 TasteChef — AI-Powered Recipe Assistant

> Personalized recipes based on your pantry, taste profile, dietary goals, and texture preferences — powered by Claude (Anthropic) and pgvector RAG, with a fully offline distilled chef for the mobile app.

⚕️ **Not medical advice.** Always consult a healthcare provider for dietary needs related to medical conditions.

---

## Architecture

```
apps/
  web/      → Next.js 14 (App Router) + Tailwind + shadcn/ui · PWA
  api/      → Hono (Node) · Versioned /api/v1 routes · OpenAPI
  mobile/   → Vite + React + Capacitor · offline-first Android app

packages/
  shared/        → Zod schemas + TypeScript types + allergen safety checks
  distilled-ai/  → Fully offline recipe engine (no API keys, no network)

scripts/    → Seed script: fetches TheMealDB, embeds, loads into Supabase
supabase/
  migrations/   → SQL migrations (run via Supabase CLI)
```

**External services (web/API, plus optional mobile account sync):**
- **Supabase** — Postgres + pgvector + Auth + RLS
- **Firebase** — optional Firestore mirror for mobile preference snapshots
- **Anthropic Claude** — recipe generation (provider-agnostic interface)
- **OpenAI** — `text-embedding-3-small` embeddings (swappable)
- **USDA FoodData Central** — real nutrition data (cached in DB)

The Android app needs none of these to generate recipes. It ships the distilled
engine and all recipe data inside the APK and works in airplane mode; Supabase
and Firebase are only used when someone chooses to sign in and sync preferences.
Either database can be configured alone, or both together.

---

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | ≥ 22 |
| pnpm | ≥ 9 |
| Supabase CLI | latest (web/API only) |
| JDK | 21 (Android APK only) |
| Android SDK | platform 35 + build-tools 35.0.0 (Android APK only) |

---

## Setup

### 1. Clone and install

```bash
git clone <repo>
cd tastechef
pnpm install
```

### 2. Environment variables

```bash
cp .env.example .env
```

Fill in:

| Variable | Where to get it |
|----------|----------------|
| `SUPABASE_URL` | Supabase project → Settings → API |
| `SUPABASE_ANON_KEY` | Supabase project → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase project → Settings → API |
| `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com) |
| `OPENAI_API_KEY` | [platform.openai.com](https://platform.openai.com) |
| `USDA_API_KEY` | [fdc.nal.usda.gov](https://fdc.nal.usda.gov/api-guide.html) (free) |
| `VITE_SUPABASE_URL` | Same project URL, for the mobile app's optional account sync |
| `VITE_SUPABASE_ANON_KEY` | Same anon key, for the mobile app's optional account sync |

Also copy `.env` to `apps/web/.env.local` and set the `NEXT_PUBLIC_*` variables.
For the mobile app, put the `VITE_SUPABASE_*` values in `apps/mobile/.env.local`
(see [section 6](#6-mobile-app-offline-first-optional-account-sync)).

### 3. Supabase — local dev

```bash
# Install Supabase CLI if needed
brew install supabase/tap/supabase   # macOS
# or: npx supabase

# Start local Supabase stack
supabase start

# Apply migrations
supabase db push
```

Or use the hosted Supabase project and run:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

### 4. Seed recipes (optional but recommended for RAG)

```bash
cd scripts
pnpm install
pnpm seed
```

> **License note:** TheMealDB data is used under their free tier for personal/educational use.
> Check [themealdb.com/api.php](https://www.themealdb.com/api.php) before commercial use.

### 5. Start development servers

```bash
# In the repo root — starts api + web in parallel
pnpm dev
```

- **Web:** http://localhost:3002 (configured to port 3002 to avoid collision with standard port 3000)
- **Landing page:** http://localhost:3002/landing (marketing page; Android APK download at `/downloads/tastechef-debug.apk`)
- **API:** http://localhost:3001
- **Mobile (browser):** http://localhost:5173
- **Demo Mode:** Click **"🚀 Try Instant Demo"** on the landing page or login page for immediate zero-friction access without requiring Supabase or API keys.
- **Supabase Studio:** http://localhost:54323 (when running local Supabase)

### 6. Mobile app (offline-first, optional account sync)

```bash
# Browser dev server
pnpm dev:mobile

# Production web build
pnpm build:mobile

# Download the bundled on-device model once (see below)
pnpm --filter @tastechef/mobile model:fetch

# Rebuild the precomputed recipe vectors after changing the recipe library
pnpm --filter @tastechef/mobile model:vectors
```

The bundled model is intentionally not committed to git. `model:fetch` downloads
the quantised all-MiniLM-L6-v2 files (about 53 MB) into
`apps/mobile/public/models/all-minilm-l6-v2/`; Vite copies them into the web
build, and Capacitor packages them in the APK/IPA. Run `model:check` to verify a
local copy without downloading again. CI caches this directory between builds.

The recipe-side vectors (`apps/mobile/public/ai/recipe-vectors.json`, about
600 KB) **are** committed. They are int8 embeddings of all 1,161 library
templates, so the phone only has to embed the user's query. Regenerate them with
`model:vectors` whenever `library.ts` or `recipes.ts` changes; CI checks that
the table contains 1,161 entries.

The mobile app is a self-contained Vite + React app. It reads and writes
`localStorage` (versioned key `tastechef.mobile.v1`, with a
`tastechef.mobile.v1.backup` snapshot) and calls the distilled engine directly,
so every recipe is generated on the device with no network. Name, diet, goal,
pantry, taste rules, generator settings, saved recipes and ratings are saved as
you go. On Android and iOS the same snapshot is also written as
`tastechef-preferences.json` in the app's private data directory, and **You →
Your data** can export or import that JSON. The app defaults to Light mode and
offers Light, Dark and System under **You → Appearance**.

Accounts are optional. Signing in is only for moving preferences between
devices; the app stays fully usable while signed out or offline.

**Enable account sync:**

1. Apply the Supabase migrations, including
   `supabase/migrations/20261201000001_mobile_states.sql`:
   ```bash
   supabase db push
   ```
   (or paste the migration into the Supabase SQL editor).
2. Point the mobile build at the project's public API settings. Locally, add to
   `apps/mobile/.env.local`:
   ```bash
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   # Optional: online custom-diet research. Omit to stay fully offline.
   VITE_API_URL=http://localhost:3001
   ```
3. For the APK/IPA built by GitHub Actions, add the same names as
   **repository variables** (Settings → Secrets and variables → Actions →
   Variables). They are public client values, not secrets. Add
   `VITE_API_URL` there too if you want online diet research in the shipped app.
4. **Optional Firebase mirror:** create a Firebase project, enable
   **Authentication → Email/Password** and create a **Firestore** database.
   Copy the web app config values into `apps/mobile/.env.local` (and the same
   repository variables in GitHub Actions):
   ```bash
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project
   VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
   Deploy the included rules:
   ```bash
   npx firebase-tools login
   npx firebase-tools use --add your-project
   npx firebase-tools deploy --only firestore:rules
   ```
   When both providers are configured, Supabase remains the primary account
   and Firebase mirrors the same snapshot under the matching Firebase user.
   With only Firebase configured, the app uses Firebase Auth and Firestore.

With those values missing the app still builds and runs, and **You → Cloud
sync** explains that the build is local-only. Signups use Supabase Auth when
Supabase is configured (Firebase alone also works); if email confirmation is
enabled in the project, users confirm their email before the first sign-in. On
sign-in a fresh install restores the cloud snapshot, while a phone that already
has preferences keeps its own profile and merges in cloud pantry items, taste
rules, recipes and ratings. Changes then sync automatically to every configured
database while signed in, and stay on the device if the network drops. The
homescreen badge switches from **Offline chef** to **Online chef** as soon as an
account is signed in.

**Diets and custom diet research:**

TasteChef ships 20 built-in diet presets: omnivore, flexitarian, Mediterranean,
vegetarian, vegan, pescatarian, high protein, low carb, keto, diabetic friendly,
gluten free, dairy free, paleo, Whole30, low FODMAP, anti-inflammatory,
heart healthy, DASH, halal and kosher. Every preset has structured rules —
excluded ingredients, food groups and tags, plus preferred foods and soft
preferences — in `packages/shared/src/diets.ts`. The same rules feed the
offline chef, the API prompt and the post-generation safety check.

In onboarding and under **You → Diet** you can also type any diet name. With an
API URL configured, the app asks the server to research it; the server uses
Tavily or Brave when a key is configured, falls back to keyless Wikipedia
summaries, and extracts concrete foods and rules with the LLM when one is
available. Without an API URL, the app still searches Wikipedia directly from
the device. Only the diet name leaves the device. If the device is offline, a
local knowledge-base resolver turns the name into the same structured rules,
and an unrecognised diet stays a low-confidence whole-food preference instead
of inventing restrictions. Researched diets are cached in the local
snapshot/cloud save, so cooking never waits on the network.

The web app keeps the same presets and a custom-diet lookup on the profile page.
The API exposes the catalogue at `GET /api/v1/diets` and research at
`POST /api/v1/diets/research`. Both are public and rate-limited; recipe
generation remains authenticated.

**On-device AI (optional):**

The 1,000+ recipe library is always the source of truth and works with no model,
no account and no network. Under **You → On-device AI** you can also turn on a
small Hugging Face model that runs in a Web Worker using Transformers.js and
ONNX Runtime Web:

- **MiniLM · AI recipe match** ships inside the app (~53 MB q4). It embeds the
  cook's pantry, diet goal, mood and taste rules and compares that one vector
  with a precomputed int8 vector for every library template. The best-fitting
  safe recipe moves to the top. The library keeps ownership of ingredients,
  nutrition, method, time and diet/allergen guarantees; the model only ranks
  recipes that already passed those checks. It never invents an ingredient.

The run lives in an app-level provider (`LocalChefProvider`), not inside the
Cook screen. Moving to Pantry, Taste, Saved or You therefore no longer cancels a
load or a ranking run, and the progress card is still there on return.

Small generative models were tried first. Even a 135M model needs roughly
1.7–2 GB in the renderer, and Huawei's 32-bit WebView (it reports `Chrome/99`)
aborts a renderer at about 1.65 GB. The tiny model also wrote unreliable
methods. Running the embedder four or five times in one worker (once per
recipe) had the same problem, so the recipe vectors are built at release time
and the phone only embeds the query once. Each embedding runs in its own
short-lived worker, which gives the WebAssembly memory back as soon as the
vector arrives. The app therefore ships the 53 MB embedder instead: it loads on
the same phones, and the library supplies the actual cooking method. As a
safety net, `MainActivity` still handles `onRenderProcessGone`, recreates the
WebView and keeps the app process, saved recipes and account state.

The model runs entirely on the device: no API key, no server LLM and no recipe
text leaving the phone. The web and API paths are unchanged.

---

## Phone builds (APK & IPA)

Every push to `main` builds both apps in GitHub Actions and updates the
rolling **mobile-latest** prerelease, so these links always point at the newest
`main` build:

- **Android APK:** https://github.com/mickeykera/taste_chef/releases/download/mobile-latest/TasteChef-debug.apk
- **iOS IPA (unsigned):** https://github.com/mickeykera/taste_chef/releases/download/mobile-latest/TasteChef-unsigned.ipa

The same files are available in the **Mobile builds (APK & IPA)** workflow run under
**Artifacts** (`tastechef-apk`, `tastechef-ipa`). Publishing a GitHub Release
also attaches both files to that release. SHA-256 checksums are published
alongside each build.

**Android:** open the APK on the phone and allow "Install unknown apps" when
asked. It is signed with the standard Android debug key — fine for testing, not
for the Play Store.

**iPhone / iPad:** iOS will not install an unsigned IPA by tapping it. Sideload
it with AltStore, Sideloadly or Xcode. A free Apple ID works and signs the app
for 7 days; a paid developer account signs it for a year.

**Build locally:**

```bash
pnpm install

# Android (JDK 21 + Android SDK 35)
pnpm apk
# → apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk

# iOS (macOS + Xcode + CocoaPods)
pnpm --filter @tastechef/mobile ios:ipa
# → apps/mobile/artifacts/TasteChef-unsigned.ipa
```

`pnpm apk` runs the Vite build, `cap sync android`, and `./gradlew assembleDebug`.
The `apps/mobile/android/` and `apps/mobile/ios/` projects are committed, so CI
only needs the SDK/JDK/Xcode and a build.

---

## Development

### Run tests

```bash
pnpm test              # all packages
pnpm --filter @tastechef/api test   # API only (includes allergen validator)
pnpm --filter @tastechef/distilled-ai test   # offline engine
```

### Type-check everything

```bash
pnpm typecheck
```

### Lint + format

```bash
pnpm lint
pnpm format
```

---

## Project structure

```
tastechef/
├── apps/
│   ├── api/
│   │   └── src/
│   │       ├── index.ts          # entrypoint (Hono + @hono/node-server)
│   │       ├── app.ts            # Hono app, middleware, routes
│   │       ├── middleware/
│   │       │   ├── auth.ts       # Supabase JWT verification
│   │       │   └── rateLimit.ts  # in-memory rate limiter
│   │       ├── routes/
│   │       │   ├── profile.ts
│   │       │   ├── pantry.ts
│   │       │   ├── taste.ts
│   │       │   └── recipe.ts     # RAG pipeline + distilled offline fallback
│   │       ├── lib/
│   │       │   ├── llm/          # AnthropicProvider (swappable)
│   │       │   ├── embeddings/   # OpenAIEmbeddingProvider (swappable)
│   │       │   ├── allergenValidator.ts  # re-exports shared safety check
│   │       │   ├── usda.ts       # USDA FoodData Central + nutrition cache
│   │       │   └── supabase.ts   # admin + user Supabase clients
│   │       └── tests/
│   │           └── allergenValidator.test.ts
│   ├── mobile/
│   │   ├── src/
│   │   │   ├── state.tsx         # localStorage store (profile, pantry, taste, ratings)
│   │   │   ├── screens/          # onboarding, generate, pantry, taste, saved, profile
│   │   │   ├── components/       # UI primitives, recipe sheet, bottom nav
│   │   │   └── styles.css        # editorial cookbook design system
│   │   ├── android/              # committed Capacitor Android project
│   │   └── capacitor.config.ts
│   └── web/
│       └── src/
│           ├── app/
│           │   ├── layout.tsx
│           │   ├── page.tsx       # landing
│           │   ├── auth/login/    # sign in / sign up
│           │   └── app/
│           │       ├── layout.tsx     # auth guard + bottom nav
│           │       ├── generate/      # recipe generation UI
│           │       ├── pantry/        # pantry management
│           │       ├── taste/         # taste profile
│           │       └── saved/         # saved recipes
│           └── lib/api.ts         # typed API client
├── packages/
│   ├── shared/
│   │   └── src/
│   │       ├── allergens.ts       # shared allergen groups + validator
│   │       ├── schemas/           # Zod schemas (profile, pantry, recipe, taste, grocery)
│   │       └── types/index.ts     # LLMProvider, EmbeddingProvider interfaces
│   └── distilled-ai/
│       └── src/
│           ├── engine.ts          # generation, filtering, relaxation, synthesis
│           ├── recipes.ts         # curated recipe corpus
│           ├── ingredients.ts     # ingredient + texture knowledge base
│           ├── nutrition.ts       # per-serving nutrition + diet estimates
│           ├── tasteModel.ts      # tiny learned taste model
│           └── engine.test.ts
├── scripts/
│   └── seed-recipes.ts           # TheMealDB → embed → Supabase
├── supabase/
│   ├── config.toml
│   ├── seed.sql
│   └── migrations/
│       ├── 20240101000001_initial_schema.sql
│       └── 20240101000002_rls_policies.sql
├── .github/workflows/
│   └── android-apk.yml           # builds + uploads the debug APK
├── .env.example
├── tsconfig.base.json
├── pnpm-workspace.yaml
└── README.md
```

---

## RAG Pipeline

```
User request
    │
    ▼
1. Embed query (meal slot + pantry + preferences)
2. pgvector cosine similarity → top-K candidate recipes
3. Filter by diet_tags, allergens, meal_slot, time
4. Send candidates + profile to Claude
5. Claude generates 3 adapted recipes (structured JSON + Zod)
6. Zod validation (retry once on failure)
7. ⚠️  Allergen validator (code, NOT LLM) — rejects if violated
8. USDA nutrition lookup + calculation
9. Save to generated_recipes + return to client
```

If no LLM key is configured, or step 4 fails, the route falls back to
`@tastechef/distilled-ai` with the same profile, pantry and taste context. The
response is still persisted with `engine: 'distilled-chef-v1'` metadata.

---

## Swapping LLM or Embedding providers

Both providers implement a simple interface in `packages/shared/src/types/index.ts`.

**To swap LLM** (e.g., to OpenAI GPT-4o):
1. Implement `LLMProvider` in `apps/api/src/lib/llm/openai.ts`
2. Update `getLLMProvider()` in `apps/api/src/lib/llm/index.ts`

**To swap Embeddings** (e.g., to Cohere):
1. Implement `EmbeddingProvider` in `apps/api/src/lib/embeddings/cohere.ts`
2. Update `getEmbeddingProvider()` in `apps/api/src/lib/embeddings/index.ts`

---

## The distilled offline chef

`packages/distilled-ai` is a small, deterministic recipe engine that runs
anywhere JavaScript runs — including inside the Android WebView with no network.
It is not a wrapper around an LLM; it is a curated system:

1. **Recipe corpus** — 1,000+ complete recipes built from curated blueprints and
   deterministic variants across cuisines, meal slots and techniques. Every
   template has ingredients, steps, texture notes and substitutions, and the
   library tests assert unique ids and titles.

2. **Ingredient knowledge** — ~90 ingredients with aliases, categories, animal
   products, allergens, per-100g nutrition, unit weights, textures and substitutes.
3. **Constraint solver** — filters by diet, hard allergens, meal slot, time and
   pantry strictness. If the result set is too small it relaxes one rule at a
   time and explains the relaxation in `meta.notes`.
4. **Adaptation** — scales servings, marks pantry coverage, prioritises expiring
   ingredients, applies texture preferences (e.g. "mushrooms are fine when
   crispy") and records substitutions with their trade-offs.
5. **Nutrition + taste model** — estimates per-serving nutrition and diet flags;
   star ratings update a tiny linear preference model stored on the device.

Public API:

```ts
import { generateRecipes } from '@tastechef/distilled-ai';

const { recipes, meta } = generateRecipes(context, {
  count: 3,
  seed: 42,          // deterministic output
  recentlyUsed: [],  // de-prioritise repeats
  tasteModel,        // learned weights
});
```

The API uses the same engine as its fallback when `ANTHROPIC_API_KEY` is absent
or the LLM call fails, so the web app still works without external services.

---

## Mobile app architecture

- **Framework:** Vite + React 18, compiled to static assets and wrapped by
  Capacitor 7 for Android and iOS.
- **State:** one versioned document under `tastechef.mobile.v1`, a
  `tastechef.mobile.v1.backup` snapshot, and a `tastechef-preferences.json`
  file in the app data directory on phones.
- **Accounts (optional):** Supabase Auth for email signup/sign-in and one
  `public.mobile_states` JSON snapshot per user, protected by RLS. Changes sync
  after a short debounce; failures keep the local copy and retry on the next
  change or **Sync now**.
- **Data:** recipe templates, ingredient knowledge and the taste model are
  bundled at build time. The optional all-MiniLM-L6-v2 embedder is also bundled
  (fetched by `pnpm --filter @tastechef/mobile model:fetch`) and runs in a Web
  Worker to embed the user's kitchen. A committed int8 table holds the
  precomputed vectors for all 1,161 library recipes.
- **Safety:** diet and allergen rules are enforced in code before a recipe is
  rendered, using the same `@tastechef/shared` validator as the API. The local
  model only reorders recipes that already passed those checks.
- **Design:** TasteChef design system, Host Grotesk bundled locally, safe-area
  aware, reduced-motion support, 16px inputs (no zoom).

To change the app id, name or scheme, edit `apps/mobile/capacitor.config.ts`
and re-run `pnpm --filter @tastechef/mobile exec cap sync android`.

---

## Deployment

### Web (Vercel)

```bash
cd apps/web
vercel deploy
```

Set all `NEXT_PUBLIC_*` env vars in Vercel project settings.

### API (Vercel Serverless / Fly.io / Cloudflare Workers)

**Vercel Serverless:**
```bash
cd apps/api
vercel deploy
```
Add a `vercel.json` to expose the Hono app as a serverless function.

**Fly.io:**
```bash
flyctl launch --dockerfile apps/api/Dockerfile
```

**Cloudflare Workers:**
Replace `@hono/node-server` with `hono/cloudflare-workers` and adjust the entrypoint.

### Database (Supabase + Firebase)

**Supabase (primary):**

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

Enable **pgvector** extension in Supabase Dashboard → Database → Extensions.

**Firebase (optional mirror):**

```bash
npx firebase-tools login
npx firebase-tools use --add <your-firebase-project-id>
npx firebase-tools deploy --only firestore:rules
```

The included `firestore.rules` allow each signed-in Firebase user to read and
write only `mobile_states/{uid}`. The mobile app writes the same JSON snapshot
to `public.mobile_states` in Supabase and `mobile_states/{uid}` in Firestore.

### Android (GitHub Actions)

The **Android APK** workflow builds on every push to `main`, on pull requests
that touch the mobile app/packages, and on demand. It installs pnpm, Node 22,
Temurin JDK 21 and Android SDK 35, then runs:

```bash
pnpm install --frozen-lockfile
pnpm --filter @tastechef/mobile build
pnpm --filter @tastechef/mobile exec cap sync android
cd apps/mobile/android && ./gradlew assembleDebug
```

The APK is uploaded as the `tastechef-debug-apk` artifact. Publishing a GitHub
Release attaches the APK to it automatically.

---

## Safety & Security

- **Allergen validator** — mandatory code-level check before any recipe is returned. Shared by the API and the offline engine (`packages/shared/src/allergens.ts`) and unit-tested in both packages.
- **Hard constraints** are NEVER sent to the LLM as optional — they are enforced post-generation in code, and the offline engine filters them before ranking.
- **Row Level Security** on every user table in Supabase.
- **JWT verification** in every API route via `apps/api/src/middleware/auth.ts`.
- **Zod validation** on all API inputs.
- **Rate limiting** per user (configurable via `RATE_LIMIT_REQUESTS_PER_MINUTE`).
- **No secrets in the repo** — all via `.env` (gitignored).

---

## License

MIT — see LICENSE file.

> ⚕️ Not medical advice. The allergen validator reduces risk but is not a substitute for clinical dietary guidance.
