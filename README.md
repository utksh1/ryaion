# RYAION

**Market intelligence for Indian equities.**

RYAION is a market-monitoring and portfolio workspace focused on Indian stocks and benchmarks. It brings market snapshots, stock-level views, portfolio simulations, AI-assisted research, and an MCP interface together in one application.

The project combines a React + TypeScript frontend with a Node.js/Express API, PostgreSQL/Supabase data paths, and a Model Context Protocol (MCP) server for exposing market-data tools to compatible AI clients.

> **Important:** RYAION is an educational market-analysis and portfolio-simulation project, not a brokerage or investment adviser. Market values may come from configured providers, cached database records, or simulated fallback data. Verify quotes independently before making financial decisions.

---

## Contents

- [What RYAION includes](#what-ryaion-includes)
- [Application areas](#application-areas)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Running the application](#running-the-application)
- [Backend API](#backend-api)
- [MCP server](#mcp-server)
- [Market-data behavior](#market-data-behavior)
- [Project structure](#project-structure)
- [Development commands](#development-commands)
- [Security notes](#security-notes)
- [Current implementation notes](#current-implementation-notes)
- [Contributing](#contributing)
- [License](#license)

## What RYAION includes

RYAION is organized around a few connected capabilities:

- **Market Matrix:** a dashboard for tracked Indian equities, market indices, market movers, and market sentiment.
- **Stock exploration:** inspect a symbol, view its available quote details, and open its chart/detail experience.
- **Oracle:** request a stock-focused analysis with a verdict, risk label, summary, and supporting signals. It can use an OpenRouter model when configured and a local rule-based fallback otherwise.
- **Ask Rya:** ask market-related questions through a chat interface. The configured AI provider is optional; a local market-context response is available as a fallback.
- **Portfolio Vault:** access the portfolio and trading workspace exposed by the application.
- **Battle Arena:** access the market/stock comparison experience.
- **Market-data MCP tools:** expose selected market lookups to compatible MCP clients.

The available screens and data behavior depend on the environment and connected services. A configured integration does not automatically mean that every displayed field is sourced live.

## Application areas

| Area | Purpose |
|---|---|
| Market Matrix | View the market dashboard, tracked stocks, gainers, losers, indices, and sentiment |
| Stock details | Open a selected stock and inspect its available market information |
| Oracle | Generate a stock analysis with a BUY, SELL, or WATCH-style verdict and a risk label |
| Ask Rya | Ask questions using market context and an optional language-model provider |
| Portfolio Vault | Work with the user's portfolio and simulated trade workflow |
| Battle Arena | Explore the stock comparison experience |
| Settings and authentication | Access account and application settings |

## Architecture

At a high level, the repository has three cooperating parts:

1. **Frontend** — a Vite-powered React application. It owns the application layout, dashboard screens, user interactions, and frontend service clients.
2. **HTTP backend** — an Express application exposing authentication, portfolio, market snapshot, and market synchronization endpoints. PostgreSQL is used by the backend data layer; Supabase integration is also present in the repository.
3. **MCP process** — a separate stdio server that exposes market-data tools to MCP-compatible clients.

Market data can be read from the configured backend API or Supabase data tables. The frontend also includes simulated fallback data so that parts of the interface can be explored when a remote data source is unavailable.

```text
┌───────────────────────────────────────────────┐
│                React + Vite UI                │
│                                               │
│  Market Matrix · Oracle · Ask Rya             │
│  Portfolio Vault · Battle Arena · Settings    │
└───────────────────────┬───────────────────────┘
                        │
              Frontend service clients
                        │
          ┌─────────────┴──────────────┐
          │                            │
    Express HTTP API             Supabase client
          │                            │
     PostgreSQL                 Market data tables
          │
   Market-data services
          │
   External quote sources

          Separate process:
       MCP stdio server
          │
   Market-data scraper/tools
          │
   MCP-compatible client
```

The diagram describes the repository's integration boundaries; it is not a guarantee that every deployment uses every path.

## Technology stack

### Frontend

- React 19
- TypeScript
- Vite 7
- Tailwind CSS 4
- Framer Motion
- Recharts
- Lucide React
- Supabase JavaScript client
- OGL

### Backend and integrations

- Node.js
- Express 5
- PostgreSQL via `pg`
- Supabase JavaScript client
- Model Context Protocol SDK
- Cheerio and `node-fetch` for market-data acquisition
- OpenRouter-compatible chat completions API for optional AI features

## Getting started

### Prerequisites

Install the following before starting:

- Node.js (a current LTS release is recommended)
- npm
- A PostgreSQL database for the HTTP backend
- A Supabase project only if you intend to use the Supabase-backed data path
- An OpenRouter API key only if you want the hosted language-model features

### 1. Clone the repository

```bash
git clone https://github.com/utksh1/ryaion.git
cd ryaion
```

### 2. Install frontend dependencies

```bash
npm install
```

### 3. Configure the frontend

Create a local environment file from the example:

```bash
cp .env.example .env
```

Fill in the values you intend to use. See [Environment configuration](#environment-configuration).

### 4. Install backend dependencies

```bash
cd backend
npm install
cd ..
```

### 5. Configure the backend

```bash
cp backend/.env.example backend/.env
```

Set a PostgreSQL connection string and strong authentication secret before starting the API. Configure the allowed frontend origins for your local environment.

### 6. Start the services

Run the frontend and backend in separate terminals:

**Terminal 1 — frontend**

```bash
npm run dev
```

**Terminal 2 — backend API**

```bash
cd backend
npm start
```

The Vite development server prints its local URL in the terminal. The API listens on the configured `PORT` (4000 by default).

## Environment configuration

Do not commit real keys, passwords, tokens, or production connection strings. Keep local values in ignored `.env` files and use your hosting provider's secret/environment-variable manager for deployments.

### Frontend: `.env`

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Base URL of the RYAION HTTP API |
| `VITE_OPENROUTER_API_KEY` | Optional key used by the frontend AI service to call OpenRouter |
| `VITE_SUPABASE_URL` | Supabase project URL for the frontend data path |
| `VITE_SUPABASE_ANON_KEY` | Supabase publishable/anon key for the frontend data path |

Example:

```dotenv
VITE_API_URL=http://localhost:4000
VITE_OPENROUTER_API_KEY=
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Vite exposes variables prefixed with `VITE_` to browser code. **Never put a service-role key, database password, or other privileged secret in a `VITE_` variable.** For production, proxy AI requests through a trusted backend rather than shipping a private provider key to the browser.

### Backend: `backend/.env`

| Variable | Purpose |
|---|---|
| `PORT` | HTTP API listening port (defaults to `4000`) |
| `DATABASE_URL` | PostgreSQL connection string |
| `AUTH_SECRET` | Secret used by the backend authentication implementation |
| `ALLOWED_ORIGINS` | Comma-separated list of allowed frontend origins |
| `SUPABASE_URL` | Supabase project URL for the backend Supabase integration |
| `SUPABASE_ANON_KEY` | Supabase anon key, where required |
| `SUPABASE_SERVICE_ROLE_KEY` | Privileged Supabase service-role key; backend only |
| `SUPABASE_JWT_SECRET` | Supabase JWT secret, where required by the configured integration |

The exact variables used depend on which backend paths are enabled. Check the implementation and the relevant example files before deploying.

## Running the application

### Frontend development

From the repository root:

```bash
npm run dev
```

### Production frontend build

```bash
npm run build
```

This runs the TypeScript project build and then creates the Vite production bundle in `dist/`.

Preview the generated bundle locally:

```bash
npm run preview
```

### Backend HTTP API

From the `backend/` directory:

```bash
npm start
```

The backend initializes its database schema during startup and, when the database is available, starts market-data synchronization. Configure the database and allowed origins before exposing the service.

## Backend API

The Express server currently defines the following routes:

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Checks API/database availability |
| `POST` | `/api/auth/signup` | Public | Creates an account |
| `POST` | `/api/auth/login` | Public | Authenticates an account |
| `POST` | `/api/auth/demo` | Public | Demo login flow |
| `GET` | `/api/auth/me` | Authenticated | Returns the current account |
| `PATCH` | `/api/auth/profile` | Authenticated | Updates profile information |
| `POST` | `/api/auth/password` | Authenticated | Changes the account password |
| `GET` | `/api/portfolio` | Authenticated | Retrieves the user's portfolio |
| `POST` | `/api/portfolio/trade` | Authenticated | Executes a portfolio trade operation |
| `POST` | `/api/portfolio/reset` | Authenticated | Resets the portfolio |
| `GET` | `/api/market/snapshot` | Public | Returns a market snapshot |
| `POST` | `/api/market/sync` | Public in current route wiring | Triggers market synchronization |

Authentication and authorization should be reviewed before deploying this API publicly. In particular, the market sync route is currently wired without route-level authentication; restrict it to trusted operators before production use.

A simple health check:

```bash
curl http://localhost:4000/health
```

Market snapshot:

```bash
curl http://localhost:4000/api/market/snapshot
```

## MCP server

RYAION includes a standalone Model Context Protocol server in `backend/index.js`. It communicates over standard input/output (stdio) and exposes four tools:

| Tool | Input | Description |
|---|---|---|
| `get_stock_price` | `symbol` | Fetches market data for one Indian stock |
| `get_market_index` | `index` | Fetches an index value; supported names are `NIFTY50` and `SENSEX` |
| `get_multiple_stocks` | `symbols` | Fetches data for a list of stock symbols |
| `get_market_overview` | None | Returns both supported indices and a small stock overview |

Start the MCP process:

```bash
cd backend
npm install
npm run mcp
```

The MCP process is intended to be launched by an MCP-compatible host. It is not an HTTP endpoint and should be configured in the host's MCP client settings.

### Example Claude Desktop configuration

Update the path to match where you cloned this repository:

```json
{
  "mcpServers": {
    "ryaion-market-data": {
      "command": "node",
      "args": [
        "/absolute/path/to/ryaion/backend/index.js"
      ]
    }
  }
}
```

Restart the MCP host after changing its configuration. The server writes its startup message to stderr so stdout remains available for the MCP transport.

## Market-data behavior

Market data is obtained through more than one path:

1. The frontend attempts to use the configured RYAION API.
2. Supabase tables can provide stock and index records where the Supabase client is configured.
3. Local simulated data is used as a fallback when remote data is unavailable.

The frontend's market-data service currently includes simulated stock/index values and can update those values locally to animate the dashboard. Those values are **not exchange quotes**. A timestamp generated by the application does not make simulated data live.

When evaluating a quote, check its source and timestamp. Do not use simulated or stale values for trading decisions. External provider availability, exchange delays, symbol coverage, and provider terms may affect results.

## Project structure

```text
ryaion/
├── backend/
│   ├── controllers/          # HTTP route controllers
│   ├── db/                   # PostgreSQL connection and schema
│   ├── lib/                  # Market scraper and Supabase client
│   ├── services/             # Market synchronization
│   ├── index.js              # MCP stdio server
│   ├── server.js             # Express HTTP API
│   ├── package.json
│   └── .env.example
├── docs/
│   └── backend-architecture-baseline.md
├── src/
│   ├── components/
│   │   ├── arena/            # Battle Arena experience
│   │   ├── askrya/           # Ask Rya chat interfaces
│   │   ├── layout/           # Application layout and navigation
│   │   ├── matrix/           # Market dashboard and stock views
│   │   ├── oracle/           # Stock analysis interface
│   │   ├── pages/            # Landing page
│   │   ├── settings/         # Settings views
│   │   ├── ui/               # Shared UI components
│   │   └── vault/            # Portfolio workspace
│   ├── context/              # Authentication and market-data state
│   ├── controllers/          # Frontend auth/portfolio controllers
│   ├── data/                 # Local market fixtures
│   ├── lib/                  # API, Supabase and shared utilities
│   ├── services/             # Market-data and AI services
│   ├── App.tsx
│   └── main.tsx
├── supabase/
│   └── functions/            # Supabase Edge Functions
├── .env.example
├── package.json
└── vite.config.ts
```

The repository also contains an architecture baseline in `docs/backend-architecture-baseline.md`. It records current backend observations and a proposed evolution path; proposed architecture in that document should not be mistaken for already shipped functionality.

## Development commands

Run these commands from the repository root unless noted otherwise.

| Command | Description |
|---|---|
| `npm install` | Install frontend dependencies |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check and build the frontend |
| `npm run lint` | Run ESLint |
| `npm run preview` | Preview the production frontend build |

Backend commands (run from `backend/`):

| Command | Description |
|---|---|
| `npm install` | Install backend dependencies |
| `npm start` | Start the Express API |
| `npm run mcp` | Start the MCP stdio server |
| `npm test` | Placeholder only; automated backend tests are not configured by this script yet |

## Security notes

Before using a deployment beyond local development:

- Use strong, unique secrets and rotate any credential that may have been exposed.
- Keep PostgreSQL credentials and Supabase service-role credentials exclusively on the server.
- Do not expose privileged values through `VITE_*` environment variables.
- Restrict CORS to the exact frontend origins that need access.
- Protect `POST /api/market/sync` with operator authentication or remove public access.
- Review authentication, session handling, password storage, and rate limiting before production use.
- Use HTTPS for deployed services and configure PostgreSQL TLS deliberately.
- Validate all user-controlled input and avoid returning internal error details to clients.
- Treat scraped third-party market data as untrusted input and handle provider changes/failures safely.

## Current implementation notes

This README describes the checked-in repository, not a production-readiness certification.

- The frontend's AI integration calls OpenRouter directly when `VITE_OPENROUTER_API_KEY` is present. Since Vite variables are client-visible, this is suitable only for a deliberately public/test key. A production deployment should move provider calls behind a backend service.
- The frontend can fall back to local simulated market data. Confirm the data source before interpreting any displayed quote as live.
- Supabase and PostgreSQL market-data paths both exist. Their schemas and synchronization behavior should be kept aligned and verified against the deployed environment.
- The backend package currently defines a placeholder test command; automated backend test coverage is not established by that script.
- `docs/backend-architecture-baseline.md` contains a static architecture review and target design. Its proposed files and future-state recommendations are not all implemented.


---

# System Design

This section documents how the current implementation is wired and separates it from the recommended target design. That distinction matters: several controls below are design recommendations, not claims that the current application already enforces them.

## 1. Design goals and scope

RYAION is designed as a single product with independently launchable runtime processes:

- A browser application for market monitoring, stock exploration, portfolio simulation, and AI-assisted interaction.
- An HTTP API for identity, portfolio operations, and market snapshots.
- An MCP stdio process that exposes a small market-data tool contract to AI clients.
- A market-data acquisition and persistence path that refreshes quote snapshots.

The current codebase is best described as a **modular application in transition**, not a microservice architecture. The frontend, API, MCP server, and Supabase Edge Function are separate execution entry points, but they do not yet share a fully unified domain/service layer.

### Primary design goals

1. Keep the dashboard responsive while remote services are slow or unavailable.
2. Keep market acquisition separate from user-facing presentation.
3. Scope user portfolio operations to the authenticated account.
4. Make data origin and freshness visible so simulated data is not mistaken for exchange data.
5. Expose a stable, narrow MCP interface rather than coupling AI clients to internal database details.
6. Evolve backend boundaries without requiring a full rewrite of the product.

### Out of scope

- Placing real brokerage orders or holding customer funds.
- Providing regulated investment advice.
- Guaranteeing tick-level or exchange-certified market data.
- Treating AI-generated analysis as a deterministic trading signal.
- Claiming production availability, disaster recovery, or compliance certification without operational evidence.

## 2. Runtime topology

The repository currently has three principal runtime processes plus an optional Supabase Edge Function.

| Runtime | Entry point | Responsibility | Current dependencies |
|---|---|---|---|
| Web client | `src/main.tsx` | UI, client state, user interactions | API, Supabase client, optional OpenRouter |
| HTTP API | `backend/server.js` | Authentication, portfolio and market HTTP routes | PostgreSQL, market scraper, optional Supabase sync code |
| MCP server | `backend/index.js` | Stdio tool protocol for market lookups | Scraper/provider functions |
| Edge Function | `supabase/functions/sync-market-data/index.ts` | Optional scheduled/on-demand quote collection into Supabase | Supabase service-role client, Google Finance pages |

The API currently starts its market synchronization loop in the same process as HTTP request handling. The Edge Function is another independent market-data writer. This creates more than one possible synchronization path and should be considered when operating or changing the data schema.

### Logical deployment view

```mermaid
flowchart TB
    Browser[Browser / React application]
    API[Express HTTP API]
    DB[(PostgreSQL)]
    SDB[(Supabase tables)]
    Provider[External market-data pages / providers]
    MCP[MCP stdio process]
    Host[MCP-compatible AI host]
    LLM[OpenRouter model API]

    Browser -->|REST: auth, portfolio, snapshot| API
    API --> DB
    API -->|market sync| Provider
    API -->|legacy/optional integration| SDB
    Browser -->|market data fallback path| SDB
    Browser -->|optional AI requests| LLM
    Host <-->|MCP over stdio| MCP
    MCP --> Provider
```

This is a logical view of integrations visible in the source tree. Actual deployments may omit Supabase or the hosted AI provider, and the direct browser-to-provider paths should not be interpreted as a recommended production security boundary.

## 3. Frontend design

The frontend is a React 19 single-page application built with Vite and TypeScript.

### Main composition

- `src/main.tsx` mounts the React application and its providers.
- `src/App.tsx` selects the landing, login, matrix, arena, vault, and settings views.
- `src/components/layout/` contains the application shell and navigation.
- `src/components/matrix/` contains market overview, stock grid, stock detail and chart-related UI.
- `src/components/oracle/` contains the stock analysis view.
- `src/components/askrya/` contains chat surfaces.
- `src/components/vault/` contains the portfolio workspace.
- `src/components/arena/` contains stock comparison/battle interactions.
- `src/context/` provides authentication and market-data state.
- `src/services/` contains market-data and AI service logic.
- `src/lib/` contains API and Supabase clients plus shared utilities.

### Frontend data flow

```mermaid
flowchart TD
    App[App.tsx]
    Auth[AuthProvider / auth context]
    Market[MarketDataProvider / market context]
    Views[Feature views and components]
    MarketSvc[marketDataService]
    AISvc[aiService]
    API[apiClient]
    Supabase[supabaseClient]
    OpenRouter[OpenRouter API]

    App --> Auth
    App --> Market
    Auth --> Views
    Market --> Views
    Views --> MarketSvc
    Views --> AISvc
    MarketSvc --> API
    MarketSvc --> Supabase
    AISvc --> MarketSvc
    AISvc --> OpenRouter
```

### State ownership

- Authentication state is provided through the auth context/provider.
- Market snapshots and derived lists are exposed through the market-data context/provider.
- Component-only interaction state (selected stock, active tab, chat draft, modal visibility, arena selection) remains local to the relevant view.
- API and provider calls belong in service/client modules rather than being duplicated in presentation components.

### UI behavior and resilience

The market-data service attempts remote sources and has local simulated fallback behavior. This is useful for development and visual continuity, but it creates an important product requirement: the UI should communicate whether a value is live, cached, stale, unavailable, or simulated. A locally changing number is not proof of a live feed.

## 4. Backend architecture

The current HTTP backend is an Express 5 application using CommonJS modules and PostgreSQL through the `pg` package.

### Current request path

```mermaid
flowchart TD
    Request[HTTP request]
    CORS[CORS middleware]
    JSON[JSON body parser]
    Route[Route registration in server.js]
    Auth[requireAuth where configured]
    Controller[Controller]
    DB[(PostgreSQL)]
    Response[HTTP response]

    Request --> CORS --> JSON --> Route
    Route --> Auth
    Auth --> Controller
    Route --> Controller
    Controller --> DB
    DB --> Controller
    Controller --> Response
```

### Current backend modules

| Path | Current responsibility |
|---|---|
| `backend/server.js` | Express setup, CORS, JSON parsing, route wiring, schema initialization, market sync timer and HTTP listener |
| `backend/controllers/authController.js` | Signup, login, demo login, bearer-token verification, profile and password operations |
| `backend/controllers/portfolioController.js` | Portfolio retrieval, trade mutation and reset |
| `backend/controllers/marketController.js` | Quote sync, market snapshot formatting, freshness checks and sentiment calculation |
| `backend/db/postgres.js` | PostgreSQL pool, query helper and runtime schema initialization |
| `backend/lib/scraper.js` | External quote/index acquisition and parsing |
| `backend/lib/supabase.js` | Supabase server client initialization |
| `backend/services/marketSync.js` | Supabase market-data synchronization path |
| `backend/index.js` | MCP server and tool request handlers |

Controllers currently contain both HTTP concerns and some domain/persistence work. This is the existing implementation, not the desired long-term boundary.

### Recommended modular-monolith boundary

The backend architecture baseline proposes a gradual TypeScript modular monolith:

```text
HTTP route
   |
Middleware: request ID, CORS, auth, validation, rate limit
   |
Controller: HTTP request/response mapping
   |
Application service: use case and business invariants
   |
Repository: parameterized SQL and persistence mapping
   |
PostgreSQL
```

External market providers should be behind provider adapters:

```text
Market application service
   |
Provider registry
   +-- Provider adapter A
   +-- Provider adapter B
   |
Canonical quote normalizer
   |
Market repository
   |
PostgreSQL
```

The goal is a modular monolith, not premature microservices. Authentication, portfolio, market data, and AI are logical modules with explicit contracts. They can run in one API process while remaining independently testable.

## 5. Market-data subsystem

Market data is a core dependency of the dashboard, stock details, Oracle, Ask Rya, and Battle Arena.

### Current acquisition and read paths

1. The backend scraper fetches stock/index information from external web pages.
2. The market controller normalizes selected fields and writes quote snapshots to PostgreSQL.
3. The backend exposes a market snapshot endpoint.
4. The frontend market-data service tries the configured API, then Supabase records, then local simulated values.
5. The Supabase Edge Function can independently scrape a configured list of symbols and upsert rows into Supabase tables.
6. The MCP process calls scraper functions directly for tool requests.

### Market-data flow

```mermaid
flowchart TD
    Scheduler[Current API timer / manual sync / Edge Function]
    Scraper[Scraper / provider fetch]
    Parse[Parse and normalize fields]
    Store[(PostgreSQL or Supabase)]
    Snapshot[GET /api/market/snapshot]
    Frontend[Frontend market service]
    UI[Dashboard / stock details / Oracle context]
    MCPClient[MCP client]
    MCP[MCP market tools]

    Scheduler --> Scraper --> Parse --> Store
    Store --> Snapshot --> Frontend --> UI
    MCPClient --> MCP --> Scraper
```

### Canonical quote model (recommended contract)

A normalized market quote should include:

| Field | Meaning |
|---|---|
| `symbol` | Exchange-qualified or otherwise unambiguous instrument symbol |
| `exchange` | Exchange/market identifier, e.g. NSE |
| `price` | Last available price from the source |
| `change` | Absolute change against the provider's reference value |
| `changePercent` | Percentage change |
| `currency` | Quote currency, typically INR for the current market focus |
| `source` | Provider or data source identifier |
| `sourceTimestamp` | Timestamp supplied by the provider, when available |
| `fetchedAt` | Time the application fetched the response |
| `status` | `live`, `cached`, `stale`, `unavailable`, or `simulated` |
| `errorCode` | Optional machine-readable acquisition/normalization failure |

Do not synthesize a provider timestamp from the server clock and label it as exchange time. Do not fill unavailable fundamentals with invented defaults and present them as measured values. Preserve null/unavailable values when the provider does not supply a field.

### Freshness policy (recommended)

Freshness thresholds should be configurable and based on the instrument's trading calendar and provider behavior. At minimum:

- **Live/recent:** provider timestamp is within the configured freshness window.
- **Cached:** last known valid quote is being served while refresh is pending.
- **Stale:** quote exists but exceeds the freshness window.
- **Unavailable:** no valid quote can be served.
- **Simulated:** locally generated fixture or demonstration data.

A provider outage should not erase a previously valid quote. Keep the previous record, update the sync outcome, and surface its age/status.

### Failure handling

| Failure | Expected behavior |
|---|---|
| Provider timeout | Stop waiting after a bounded timeout; retain last valid quote |
| Provider rate limit | Back off; do not spin/retry aggressively |
| HTML layout change | Treat parsing as failed; do not write zero as a valid quote |
| Partial symbol failure | Record per-symbol failure and continue other symbols |
| Database write failure | Mark sync run failed/partial; do not report a successful refresh |
| No historical data | Return unavailable rather than fabricating history |
| Provider data is stale | Preserve source timestamp and mark the result stale |

### Important current limitation

The current implementation includes fallback fixtures and simulated price movement in the frontend. Some fields are enriched from local metadata/default values. Treat those as display/demo information unless a trusted source and timestamp are attached.

## 6. Authentication and session design

### Current behavior

The current backend authentication controller implements:

- Signup with basic email, username and password checks.
- Password hashing with Node.js scrypt and a per-user salt.
- Login with password verification.
- A signed bearer token with an expiry.
- A `requireAuth` middleware that verifies the token and reloads the user from PostgreSQL.
- Profile update and password change routes.
- A demo-login route that creates or retrieves a demo identity.

### Current authentication flow

```mermaid
sequenceDiagram
    actor User
    participant UI as React client
    participant API as Express API
    participant Auth as Auth controller
    participant DB as PostgreSQL

    User->>UI: Submit email and password
    UI->>API: POST /api/auth/login
    API->>Auth: Validate credentials
    Auth->>DB: Find user by email
    DB-->>Auth: User record and password hash
    Auth->>Auth: Verify password and sign token
    Auth-->>UI: User profile and bearer token
    UI->>API: Protected request + Authorization header
    API->>Auth: requireAuth
    Auth->>DB: Reload user by token subject
    DB-->>Auth: Current user record
    Auth-->>API: Attach authenticated principal
    API-->>UI: Protected response
```

### Recommended production hardening

The existing token is signed and expires, but the current design does not provide a complete revocable session lifecycle. Before production use:

- Require a high-entropy `AUTH_SECRET` and fail closed if it is missing in production.
- Remove predictable fallback secrets.
- Add rate limits to signup, login and password-change endpoints.
- Use generic login failure messages to reduce account enumeration.
- Add server-side session records or a carefully designed refresh-token rotation model.
- Support logout, revocation and session invalidation after password changes.
- Use secure, HttpOnly, SameSite cookies if moving away from browser-managed bearer-token storage; document CSRF protections if cookies are used.
- Re-check account status and authorization on protected operations.
- Keep demo login disabled or explicitly feature-flagged in production.
- Never log passwords, bearer tokens, session identifiers or secret values.

## 7. Portfolio and simulated trading design

The Portfolio Vault is a simulated portfolio workspace. It should not be confused with a brokerage integration.

### Current behavior

The backend portfolio controller exposes operations to retrieve a portfolio, execute a trade, and reset the portfolio. The current persistence design uses portfolio state in PostgreSQL, including JSON-like portfolio data.

### Recommended transaction model

Trade operations affect cash and holdings together. They must be atomic:

```mermaid
sequenceDiagram
    actor User
    participant UI as Portfolio UI
    participant API as Portfolio API
    participant Service as Portfolio service
    participant DB as PostgreSQL

    User->>UI: Submit simulated BUY/SELL
    UI->>API: POST /api/portfolio/trade
    API->>Service: Validate owner, side, quantity and price policy
    Service->>DB: Begin transaction
    Service->>DB: Lock portfolio/account state
    Service->>Service: Check cash/holdings and calculate result
    Service->>DB: Persist trade and updated position/balance
    Service->>DB: Commit
    API-->>UI: Updated portfolio and trade result
```

### Business invariants

- Quantity must be a positive finite value.
- Side must be exactly `BUY` or `SELL`.
- A buy must not spend more cash than the available simulated balance.
- A sell must not exceed the available simulated position.
- Portfolio ownership must be derived from the authenticated principal, not a client-supplied user ID.
- A failed trade must not partially update cash or holdings.
- Retried requests should not create duplicate trades; use an idempotency key.
- Financial calculations should use decimal-safe arithmetic or integer minor units where appropriate.
- The price source and simulated execution policy must be explicit.
- Reset is destructive and should require deliberate confirmation.

### Recommended future data model

The following is a target logical model, not a statement that all these tables already exist:

| Entity | Purpose | Important relationships |
|---|---|---|
| `users` | User identity and credentials | One user owns portfolios and sessions |
| `auth_sessions` | Revocable login sessions | Many sessions belong to one user |
| `portfolios` | Portfolio metadata and cash/account state | Owned by a user |
| `trades` | Append-only simulated trade ledger | Belongs to a portfolio |
| `positions` | Current per-symbol holding projection | Belongs to a portfolio |
| `stock_prices` | Latest normalized stock quote | Keyed by instrument |
| `market_indices` | Latest normalized index quote | Keyed by index |
| `market_sync_runs` | Sync history and outcomes | One run has many per-symbol outcomes |

A ledger should be the audit record. Positions and balances can be maintained as transactional projections and periodically reconciled against ledger entries.

## 8. AI and analysis subsystem

The AI integration currently lives in `src/services/aiService.ts`.

### Oracle analysis

- Receives a stock symbol.
- Obtains the available market snapshot/context.
- If an OpenRouter key is configured, requests a structured analysis from the configured model.
- Parses a verdict, risk label, summary and signals.
- Falls back to a local rule-based analysis if the provider is unavailable or not configured.

### Ask Rya

- Accepts a user question and recent conversation context.
- Adds market context when using the hosted model.
- Uses a local market-context response if no model key is configured or the request fails.

### Battle Arena

- Builds comparison metrics from the current stock objects.
- Can request a model-generated comparison.
- Has a deterministic local fallback based on derived momentum metrics.

### AI request flow

```mermaid
sequenceDiagram
    actor User
    participant UI as Feature UI
    participant AI as aiService
    participant Market as marketDataService
    participant Provider as OpenRouter
    User->>UI: Ask question / request analysis
    UI->>AI: Submit prompt and context
    AI->>Market: Fetch market context
    Market-->>AI: Snapshot and derived context
    AI->>Provider: Chat completion (when configured)
    alt Provider returns usable response
        Provider-->>AI: Model response
        AI-->>UI: Parsed answer
    else Provider absent or unavailable
        AI->>AI: Local fallback
        AI-->>UI: Rule-based/contextual answer
    end
```

### AI trust boundaries

- Model output is untrusted text, not an execution instruction.
- A generated BUY/SELL/WATCH verdict is an analytical label, not an order.
- AI responses should not be used as a substitute for verified prices, research, or professional advice.
- Provider keys must be held by a trusted backend in production. A `VITE_*` key is shipped to the browser bundle and cannot be treated as a secret.
- Validate structured model output before rendering or consuming it.
- Avoid sending credentials, personal account data, or unnecessary portfolio details to an external model provider.

## 9. MCP subsystem

The MCP process is intentionally separate from the browser UI and Express API listener.

### Tool contract

| Tool | Required input | Expected purpose |
|---|---|---|
| `get_stock_price` | `symbol: string` | Retrieve one stock quote |
| `get_market_index` | `index: NIFTY50 | SENSEX` | Retrieve one supported index |
| `get_multiple_stocks` | `symbols: string[]` | Retrieve a batch of stock quotes |
| `get_market_overview` | None | Return the two configured indices and a small stock basket |

### MCP request lifecycle

1. An MCP host launches `backend/index.js` as a child process.
2. The process establishes a stdio transport.
3. The host requests the tool catalogue.
4. The host calls a tool with JSON arguments.
5. The handler invokes the scraper/provider functions.
6. The result is returned as MCP text content; failures are marked as tool errors.

The MCP server currently calls scraper functions directly. The recommended evolution is for MCP handlers to call the same market application services and provider abstractions as the HTTP API. This avoids divergent quote parsing and business rules.

## 10. Data design and consistency

### Current persistence technologies

- PostgreSQL is used by the HTTP backend for users, portfolio state and market snapshots.
- Supabase client access exists in the frontend and backend.
- Supabase Edge Function code writes stock/index snapshots into Supabase tables.
- The repository contains a SQL schema snapshot, but the architecture baseline notes that the checked-in schema and runtime schema initialization are not fully aligned.

### Consistency risks to manage

1. **Multiple market writers:** the Express API sync loop and Supabase Edge Function can both acquire/write market data.
2. **Schema drift:** runtime schema initialization and checked-in SQL have different historical definitions.
3. **Quote freshness:** a database row can exist even when the source quote is no longer current.
4. **Partial sync:** one provider failure should not invalidate successful updates for other symbols.
5. **Frontend fallback:** local fixtures must not be persisted or presented as provider quotes without an explicit simulated status.

### Recommended migration approach

- Inspect the actual deployed schema and data before changing table definitions.
- Select one canonical market-data writer.
- Introduce explicit, versioned SQL migrations.
- Add a sync-run record with per-symbol status and provider timestamps.
- Preserve last-known-good quote data during provider failures.
- Add a staged migration and rollback plan before destructive changes.
- Remove legacy Supabase paths only after confirming that no deployed frontend, job, or function still depends on them.

## 11. API contract and error handling

The current API returns endpoint-specific JSON shapes. Avoid changing those shapes without coordinating the frontend.

For new endpoints, use a stable error envelope such as:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "requestId": "request-id"
  }
}
```

Recommended HTTP status conventions:

| Status | Meaning |
|---|---|
| 400 | Invalid request or failed validation |
| 401 | Missing, invalid or expired authentication |
| 403 | Authenticated but not permitted |
| 404 | Resource not found |
| 409 | Conflict, duplicate idempotency key or invalid state transition |
| 422 | Semantically invalid operation, if adopted consistently |
| 429 | Rate limit exceeded |
| 500 | Unexpected internal failure |
| 503 | Required dependency unavailable |

Never expose stack traces, SQL statements, database credentials, provider response bodies, or token values to clients.

## 12. Security architecture

Security is a cross-cutting concern rather than a single middleware.

### Current areas requiring attention

- `POST /api/market/sync` is registered without route-level authentication in the current server.
- The auth controller has a predictable fallback for `AUTH_SECRET` if the variable is absent.
- Demo login is registered as a public route.
- The frontend AI service can call OpenRouter directly with a Vite-exposed key.
- The Supabase Edge Function uses a service-role credential server-side and must be protected from unauthorized invocation.
- The current CORS logic permits broad origin patterns in addition to configured origins.

### Recommended HTTP middleware order

The following is the target pipeline, not a claim that all middleware currently exists:

1. Request ID generation/validation.
2. Security headers.
3. Exact-origin CORS policy.
4. Request body parsing with size limits.
5. Structured request logging with sensitive-field redaction.
6. Route-specific rate limiting.
7. Authentication for protected routes.
8. Authorization and resource ownership checks.
9. Request schema validation.
10. Controller and application service execution.
11. Not-found handler.
12. Centralized error handler.

Authentication establishes who the caller is. Authorization determines what that identity may do. Services and database queries must still enforce ownership and business rules.

## 13. Reliability, performance and operational design

The following are recommended engineering targets; they are not measured service-level objectives.

### Reliability

- Use bounded network timeouts for all provider requests.
- Retry only transient failures, with exponential backoff and jitter.
- Avoid retrying validation errors or permanent provider responses.
- Keep the last known valid quote during provider outages.
- Make market sync idempotent for a given instrument and source timestamp.
- Prevent multiple worker replicas from running the same sync simultaneously using a database lease/lock.
- Shut down HTTP listeners and database pools gracefully.

### Performance

- Batch provider requests where supported and permitted.
- Avoid sequential per-symbol scraping when a safe batch provider exists.
- Index common database lookup keys such as symbol, user ID and portfolio ID.
- Paginate future historical quote/trade endpoints.
- Cache public market snapshots for a short, configurable period when appropriate.
- Keep expensive sync work outside latency-sensitive HTTP requests.

### Observability

Every sync run should ideally record:

- Run ID and start/end timestamps.
- Provider/source used.
- Instruments attempted, updated, skipped and failed.
- Per-symbol source timestamp and fetched timestamp.
- Failure category (timeout, rate limit, parse error, database error).
- Total duration and retry count.

API logs should include request ID, method, route, status and duration, while redacting passwords, tokens, authorization headers and secret values.

### Health checks

The current `GET /health` endpoint performs a database query. As the service grows, separate:

- **Liveness:** process is running and event loop is responsive.
- **Readiness:** database and required dependencies are usable.
- **Dependency health:** optional provider availability, reported separately so a market-provider outage does not necessarily make the entire API unready.

## 14. Deployment topology

A practical deployment can keep the frontend, API and database as separate services:

| Component | Deployment responsibility |
|---|---|
| Frontend | Static hosting/CDN for the Vite build |
| HTTP API | Node.js service running `node server.js` |
| PostgreSQL | Managed PostgreSQL or self-managed database with backups |
| Market sync | Currently starts within API process; recommended separate worker |
| MCP | Local stdio process launched by an MCP host |
| Supabase Edge Function | Optional serverless sync path; avoid running a duplicate writer unintentionally |

### Production configuration checklist

- [ ] HTTPS enabled for public services.
- [ ] Exact CORS origins configured.
- [ ] Strong authentication secrets stored in deployment secrets.
- [ ] No privileged key exposed in frontend build variables.
- [ ] PostgreSQL network access restricted to required services.
- [ ] Database backups and restore procedure tested.
- [ ] Market sync route protected.
- [ ] Demo login policy explicitly decided.
- [ ] Provider timeouts, rate limits and retry policy configured.
- [ ] Logs redact secrets and user credentials.
- [ ] Market data source and freshness visible in the UI.
- [ ] Monitoring and alerts configured for API/database/sync failures.

## 15. Testing strategy

The current backend `npm test` command is a placeholder. The strategy below is a recommended test plan.

| Layer | What to test | Suggested approach |
|---|---|---|
| Frontend unit | Formatting, reducers, calculations and pure utilities | Vitest |
| Component | Loading, empty, error and success states | React Testing Library |
| Service unit | Market normalization, sentiment and AI fallback parsing | Mock provider/network boundaries |
| API integration | Auth, portfolio and market routes | Supertest with test app |
| Database integration | Constraints, transactions, ownership and migrations | Disposable PostgreSQL database |
| MCP contract | Tool catalogue, input validation and tool errors | MCP SDK client/test transport |
| End-to-end | Login, dashboard, portfolio and stock analysis workflows | Playwright |
| Security regression | Auth bypass, IDOR, injection, rate limits and secret exposure | Automated tests plus manual review |

Tests should not depend on live Google Finance/market pages or a real LLM. Use deterministic provider fixtures and mocked model responses for repeatable CI runs. Keep a small separately controlled smoke test for external integration health if needed.

## 16. Architecture decisions and trade-offs

| Decision | Reasoning | Trade-off |
|---|---|---|
| React SPA | Fits the interactive dashboard and existing component model | Requires API/state discipline as screens grow |
| Express API | Existing code and deployment compatibility | Requires explicit modular boundaries and middleware conventions |
| PostgreSQL | Relational ownership and transaction support | Schema migrations and operational database care are required |
| Modular monolith | Keeps domain logic cohesive without premature distributed systems | Requires discipline to avoid controller/service coupling |
| MCP as separate process | MCP stdio lifecycle differs from HTTP lifecycle | Shared market logic should be extracted to avoid duplication |
| Simulated fallback | Keeps UI explorable during provider outages/development | Must be labelled clearly to avoid false market-data confidence |
| AI provider abstraction | Allows hosted model use and local fallback | Model output is variable and must be validated |

## 17. Recommended engineering roadmap

This roadmap reflects the architecture baseline and observed gaps. It is not a statement that the work has already been completed.

1. **Stabilize security boundaries:** production secrets, demo-login policy, rate limiting, market-sync authorization and frontend AI key handling.
2. **Clarify market-data provenance:** canonical quote model, source timestamps, status/freshness metadata and removal of fabricated fields from live responses.
3. **Unify market data writing:** choose one canonical sync path and document the Supabase/PostgreSQL ownership boundary.
4. **Extract backend layers:** routes, controllers, services, repositories, provider adapters and shared validation.
5. **Harden portfolio transactions:** atomic updates, ownership checks, idempotency, decimal-safe arithmetic and append-only trade history.
6. **Introduce explicit migrations:** reconcile runtime schema with checked-in SQL and test upgrade/rollback paths.
7. **Separate worker lifecycle:** move scheduled synchronization out of the HTTP API process and add job leases.
8. **Unify MCP and HTTP market services:** both interfaces should call the same application service/provider contract.
9. **Add automated testing:** unit, API integration, PostgreSQL integration and MCP contract tests.
10. **Add operational visibility:** request IDs, structured logs, sync metrics, readiness checks and alerts.

For the detailed file-by-file backend refactor inventory, see [docs/backend-architecture-baseline.md](docs/backend-architecture-baseline.md).

---


## Contributing

Contributions and focused improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Keep changes scoped and describe the behavior they introduce.
4. Run the relevant lint/build checks.
5. Open a pull request with context, screenshots where useful, and testing notes.

For larger backend changes, review the architecture baseline and document migration or compatibility considerations.

## License

The backend package declares the MIT license. Check the repository's root licensing files and ownership notices before redistributing the complete project.
