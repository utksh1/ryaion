# Backend Architecture Baseline

Status: discovery baseline and target design
Source reviewed: main branch, 2026-12-03
Scope: backend architecture and frontend/backend boundaries. No runtime behavior is changed by this document.

## Technology direction

The backend rewrite will use TypeScript on Node.js. Rust is deferred until the product is functionally complete and profiling demonstrates a concrete need. The first implementation should be a modular monolith, not a distributed microservice system.

- HTTP API: retain Express initially to reduce migration risk.
- Language: TypeScript with strict compiler settings.
- Database: PostgreSQL.
- Database access: parameterized SQL through pg initially, with repositories and explicit transaction helpers.
- Validation: request/response schemas at API boundaries.
- Tests: unit tests for domain/services and integration tests against disposable PostgreSQL.
- Supabase: remove runtime dependencies only after each responsibility has a verified replacement.

## Current system: observed on main

### Backend processes and responsibilities

- backend/server.js is the Express HTTP entry point. It wires API routes and starts periodic market synchronization in the API process.
- backend/controllers/authController.js owns authentication request handling and token/password logic.
- backend/controllers/portfolioController.js owns portfolio reads and simulated trade calculations/persistence.
- backend/controllers/marketController.js combines market retrieval, scraping orchestration, fallback data, persistence, snapshot formatting, and sentiment calculations.
- backend/lib/scraper.js contains external market-page scraping.
- backend/db/postgres.js owns the PostgreSQL pool and currently performs runtime table creation.
- backend/db/schema.sql is a separate SQL schema and does not match the runtime-created schema.
- backend/services/marketSync.js and backend/lib/supabase.js retain a legacy Supabase synchronization path.
- backend/index.js is a separate MCP stdio process. It is not the Express server and should not be coupled to the HTTP lifecycle.

### Risks to carry into implementation issues

1. Market synchronization is triggered by an unauthenticated HTTP route and an in-process interval. Multiple API replicas can run duplicate jobs.
2. Authentication has an unsafe fallback secret, a publicly known demo identity/password path, no clear token revocation, and no rate-limiting boundary.
3. Portfolio trade execution is read/compute/write without a transaction or concurrency control; simultaneous trades can lose updates.
4. Portfolio holdings and history are stored as JSONB arrays, making ledger constraints and auditability difficult.
5. Market controller responsibilities are mixed. Fixture data and scraped data share persistence paths, and some displayed quote fields are synthesized or hard-coded.
6. Freshness is not tracked independently per symbol/index/provider; partial data can be represented as fresh.
7. Runtime schema creation and the checked-in SQL schema disagree; schema changes need versioned migrations.
8. The Supabase sync path and PostgreSQL sync path overlap. The frontend also has Supabase and local-storage fallback paths.

These are static-review findings. Runtime behavior, deployment configuration, and data contents still require verification before destructive changes.

## Frontend/backend boundary

The browser should be an API client and presentation layer. It must not be authoritative for identity, password handling, portfolio balances, trade execution, or market-data truth.

Move behind backend APIs:
- Registration, login, session refresh/revocation, password changes, and user identity.
- Portfolio reads and all trade validation/calculation/recording.
- Market quotes, indices, watchlist-backed market data, and synchronization status.
- AI provider calls that require secrets or enforce server-side policy.

The frontend may retain presentation state, form validation for usability, chart formatting, and optimistic UI updates that reconcile with authoritative API responses.

## Target request flow

Frontend -> HTTP route -> authentication/validation middleware -> controller (HTTP mapping only) -> module service/use case -> repository -> PostgreSQL.

External integrations follow the same boundary: module service -> provider adapter interface -> external market or AI provider. Jobs call the same module services as HTTP requests and must not duplicate business logic.

## Target TypeScript layout

    backend/
      src/
        app.ts
        server.ts
        config/env.ts
        http/routes.ts
        http/middleware/
        db/pool.ts
        db/transaction.ts
        db/migrations/
        modules/auth/
        modules/market/providers/
        modules/portfolio/
        modules/ai/providers/
        jobs/market-sync.ts
        mcp/server.ts
      tests/unit/
      tests/integration/

Keep the MCP server as a separate executable entry point while reusing market/application services. Do not let it import Express controllers.

## Configuration and operational conventions

- Parse and validate environment variables once at startup; fail fast for missing production secrets.
- Never use a predictable default for signing keys or credentials.
- Use parameterized SQL only.
- Keep controllers thin; business rules live in services.
- Keep SQL and persistence details in repositories.
- Use explicit transaction boundaries for multi-step writes, especially trades.
- Return a consistent error envelope; do not expose stack traces or provider secrets.
- Apply authentication and authorization at route boundaries and enforce ownership in service/repository queries.
- Use structured logs with request IDs; redact passwords, tokens, and API keys.
- Configure CORS with an explicit production allowlist.
- Run market sync as a separately controlled worker/scheduler, not once per API replica.
- Distinguish live, cached, stale, and simulated market values in API contracts.
- Use versioned database migrations; application startup must not silently mutate schema.

## Implementation sequence

1. Complete this architecture baseline and agree module boundaries (this issue).
2. Consolidate the TypeScript backend foundation, HTTP routing, configuration, middleware, and service/repository conventions.
3. Replace authentication with local backend-managed identity and secure sessions.
4. Centralize market provider adapters and market APIs.
5. Move portfolio and simulated trading rules into transactional backend services.
6. Move AI integrations behind backend endpoints.
7. Replace the Supabase Edge Function and legacy sync path with a dedicated worker.
8. Standardize security, validation, errors, logging, and tests.
9. After backend contracts stabilize, refactor frontend callers and remove Supabase/browser-authoritative fallbacks.
10. Plan database migration separately after schema design and data mapping are reviewed.
11. Consider Rust only after the TypeScript implementation is complete and profiling identifies a bounded component worth rewriting.

## Explicit non-goals for this discovery issue

- No runtime code changes.
- No schema migration or data deletion.
- No frontend refactor.
- No removal of Supabase resources yet.
- No Rust implementation yet.

## Verification still required

This baseline is based on source inspection of main. Before production rollout, validate all routes and consumers, run integration tests against PostgreSQL, inspect deployment/scheduler configuration, and verify current Supabase data and Edge Function usage.
