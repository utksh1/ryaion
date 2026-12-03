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
