# Ryaion Backend Architecture and File-Level Refactor Plan

> Status: detailed discovery and implementation blueprint
> Reviewed source: `main`, 2026-12-03
> Scope: backend file inventory, current route/controller responsibilities, middleware design, target TypeScript structure, module contracts, data boundaries, and migration sequence.
> Runtime changes: none in this documentation PR.

## 1. Agreed technology and architecture decisions

| Concern | Decision | Reason |
|---|---|---|
| Runtime | Node.js | Existing deployment/runtime compatibility |
| Language | TypeScript, strict mode | Type safety across HTTP, domain, provider and database boundaries |
| HTTP framework | Express initially | Avoid combining a framework migration with the architectural rewrite |
| Database | PostgreSQL | Keep relational data and transactional guarantees in the backend |
| SQL access | `pg` with parameterized SQL | Explicit SQL and transaction control; no ORM migration required now |
| Architecture | Modular monolith | Strong boundaries without premature microservices |
| Validation | Zod (or an equivalent schema library selected in implementation) | Runtime validation and inferred TS types |
| Tests | Vitest/Jest plus disposable PostgreSQL integration tests | Verify domain rules and actual SQL behavior |
| Rust | Deferred | Consider only after feature parity and profiling identify a bounded workload |

The HTTP API, background worker, and MCP server are separate process entry points. They share application services and provider/repository modules; they do not call one another's controllers.

## 2. Repository inventory: current backend

The current backend lives under `backend/`. The paths below are the actual paths on `main`, not a proposed layout.

### 2.1 `backend/server.js` — Express entry point

Current responsibilities:
- Loads dotenv and creates the Express application.
- Configures CORS and JSON parsing.
- Exposes `GET /health`.
- Registers auth, portfolio and market routes directly in the entry-point file.
- Calls `initSchema()` during startup.
- Starts an initial market sync and a five-minute `setInterval` in the API process.
- Starts the HTTP listener.

Refactor responsibilities:
- Move application construction to `src/app.ts`.
- Move process startup/listener/shutdown to `src/server.ts`.
- Move route registration to each module's route file and aggregate them in `src/http/routes.ts`.
- Move readiness checks to health routes and distinguish liveness from database readiness.
- Remove schema mutation from startup; migrations run as an explicit deployment step.
- Remove the in-process market scheduler; the worker gets its own entry point.
- Add graceful shutdown for HTTP server and PostgreSQL pool.

### 2.2 `backend/controllers/authController.js` — authentication and profile handlers

Current exported handlers:
- `signUp`: validates basic email/username/password values, checks duplicate email, hashes password using scrypt, inserts user, returns a signed session.
- `login`: loads user by email, verifies scrypt hash, returns a signed session.
- `demoLogin`: creates or retrieves a fixed demo identity and issues a session.
- `requireAuth`: extracts bearer token, verifies HMAC token and expiry, loads user, attaches `req.userRecord` and `req.user`.
- `getMe`: returns the authenticated public user.
- `updateProfile`: changes username.
- `changePassword`: verifies current password and replaces password hash/salt.

Refactor split:
- `auth.routes.ts`: route declarations and middleware composition only.
- `auth.controller.ts`: HTTP input/output mapping only; no SQL or cryptography.
- `auth.service.ts`: registration, login, password change, profile update, session lifecycle and demo policy.
- `auth.repository.ts`: user/session queries and persistence.
- `auth.crypto.ts`: password hashing and verification; use asynchronous password hashing in implementation.
- `auth.tokens.ts`: signing/verifying token or session identifiers.
- `auth.schema.ts`: signup/login/profile/password schemas.
- `auth.types.ts`: public user, authenticated principal and service types.

Security work required:
- Fail startup if production signing/session secrets are absent; remove the predictable fallback derived from `DATABASE_URL` or the literal development secret.
- Decide whether demo login exists in production. If retained, make it explicitly feature-flagged and isolated from real accounts.
- Add login/signup/password-change rate limits and generic login failure responses.
- Replace stateless-only sessions with revocable server-side sessions or a carefully designed refresh-token/session model.
- Revoke other sessions after password change and support logout/revocation.
- Validate role and user state from the database; never trust role claims alone.
- Use async password hashing and a documented work factor; never log credentials or tokens.

### 2.3 `backend/controllers/portfolioController.js` — portfolio and simulated trade handlers

Current exported handlers:
- `getPortfolio`: calls `ensurePortfolio`, returns cash, holdings and history.
- `executeTrade`: parses symbol/side/quantity/price, performs buy/sell calculations, updates cash/holdings/history.
- `resetPortfolio`: overwrites portfolio with seeded sample cash, holdings and history.
- Internal `createSeedPortfolio`, `mapPortfolioRow`, and `ensurePortfolio` helpers manage JSONB portfolio state.

Refactor split:
- `portfolio.routes.ts`: GET portfolio, POST trade, POST reset route definitions.
- `portfolio.controller.ts`: map validated request and response only.
- `portfolio.service.ts`: enforce trade rules, calculate weighted average cost, cash and position changes.
- `portfolio.repository.ts`: load portfolio, lock/update balances, and persist ledger/trade records.
- `portfolio.schema.ts`: trade/reset request schemas and response validation.
- `portfolio.types.ts`: portfolio, holding, trade side and trade result types.
- `portfolio.pricing.ts` (only if needed): quote lookup/pricing policy; never trust a client-supplied price as authoritative for execution.

Correctness requirements:
- Trade execution must be one database transaction.
- Lock the portfolio/account row (or use an atomic ledger design) to prevent concurrent lost updates.
- Validate side explicitly; reject unknown values rather than silently treating them as BUY.
- Define whether the client may choose a simulated execution price. If so, make that explicit in the API contract and label it simulated.
- Use decimal-safe monetary handling; do not rely on binary floating-point for financial arithmetic.
- Add idempotency protection to prevent duplicate trades on retries.
- Keep an append-only trade ledger; derive or reconcile holdings/balance from ledger records.
- Reset must be an explicit destructive action with clear semantics and audit history.
- Add ownership checks in service/repository queries, not only middleware.

### 2.4 `backend/controllers/marketController.js` — market API, sync and presentation logic

Current responsibilities:
- Declares tracked stock/index lists and hard-coded baseline fixture values.
- Parses percentage strings and calculates sentiment.
- Fetches a batch through the scraper.
- Upserts index and stock snapshots into PostgreSQL.
- Uses a module-level in-flight promise to coalesce syncs in one process.
- Reads database rows, triggers sync for empty/stale data, formats stock/index snapshots.
- Synthesizes high/low from price multipliers and fills volume/market-cap/PE with constants/defaults.
- Exposes `getSnapshot`, `triggerSync`, and `syncMarketToPostgres`.

Refactor split:
- `market.routes.ts`: public read endpoints and restricted operational sync endpoints.
- `market.controller.ts`: HTTP response mapping only.
- `market.service.ts`: snapshot use case, quote lookup and freshness policy.
- `market-sync.service.ts`: orchestration and per-symbol/index sync outcomes.
- `market.repository.ts`: current quote, historical quote and sync-state queries.
- `market.schema.ts`: symbol/index query validation and response schemas.
- `market.types.ts`: quote, index, source, freshness and provider result types.
- `market.providers/provider.ts`: provider interface.
- `market.providers/yahoo.provider.ts`: Yahoo adapter (if retained after provider/legal/reliability review).
- `market.providers/google.provider.ts`: fallback adapter (if retained after review).
- `market.providers/normalizer.ts`: normalize external payloads and timestamps.
- `market.sentiment.ts`: deterministic sentiment calculation as a pure function.
- `market.constants.ts`: tracked instruments and static descriptive metadata only; no fake live quote values.

Market-data requirements:
- Mark each data point as live, cached, stale, unavailable or simulated.
- Track timestamps and provider/source per symbol and index; do not infer global freshness from only the newest stock row.
- Do not update `last_updated` to the current time for old fixture values and then present them as live.
- Remove fabricated high/low, volume, market cap and P/E values. Return null/unavailable when the provider does not supply a field.
- Separate company metadata from quote snapshots.
- Add provider timeouts, retry/backoff, rate limits, schema validation and observability.
- Use a worker lease/lock or database-backed job coordination so multiple deployments cannot run the same sync concurrently.
- A manual sync route must require an operational permission or be removed from public HTTP.
- Partial provider failures must be represented per instrument and must not erase good cached data.

### 2.5 `backend/db/postgres.js` — PostgreSQL pool and runtime schema

Current responsibilities:
- Creates a `pg.Pool` from `DATABASE_URL`.
- Chooses SSL based on a simple local-host check and disables certificate verification for non-local connections.
- Exposes a generic `query` wrapper.
- Exposes `initSchema`, which creates users, portfolios, stock_prices and market_indices at runtime.

Refactor split:
- `db/pool.ts`: pool creation, typed configuration and connection lifecycle.
- `db/query.ts`: narrow query helper if useful; repositories should normally use an injected pool/client.
- `db/transaction.ts`: begin/commit/rollback helper with guaranteed client release.
- `db/migrations/`: ordered, versioned SQL migrations.
- `db/migrate.ts`: explicit migration command used by deployment/CI, not imported by app startup.
- `db/health.ts`: readiness query and database health result.

Requirements:
- Do not disable TLS certificate verification by default. Make SSL mode explicit and deployment-configured.
- Set pool limits/timeouts deliberately and close the pool on shutdown.
- All SQL values must be parameterized.
- Keep transaction boundaries visible in service/repository operations.
- Migrations must be repeatable in deployment and tracked in a migration table.

### 2.6 `backend/db/schema.sql` — legacy schema snapshot

The checked-in SQL currently defines stock/index tables with UUID IDs and Supabase RLS policies. Runtime `initSchema` creates a different schema using symbol primary keys and also creates users and portfolios. This file is not a reliable representation of the current runtime schema.

Action:
- Treat this as legacy reference only.
- Inspect deployed PostgreSQL and Supabase schemas before migration.
- Design normalized target schema and write explicit migration scripts.
- Do not run destructive schema changes until data mapping and rollback plan are reviewed.

### 2.7 `backend/lib/scraper.js` — external market data acquisition

Current responsibilities:
- Maps local symbols to provider ticker names.
- Fetches Yahoo batch Spark and chart metadata endpoints.
- Parses prices, previous close, absolute and percentage change.
- Falls back to Google Finance HTML scraping for individual stocks.
- Exposes batch, single-stock, index and multi-stock functions.

Refactor split:
- Provider adapters own HTTP requests and provider-specific parsing.
- A normalizer maps provider payloads to a canonical quote model.
- A provider registry selects providers and fallback order.
- Shared HTTP client owns timeout, retry/backoff, user-agent, tracing and response-size limits.
- Provider tests use recorded fixtures; no live network dependency in unit tests.

### 2.8 `backend/lib/supabase.js` and `backend/services/marketSync.js` — legacy Supabase path

Current responsibilities:
- `lib/supabase.js` initializes a service-role Supabase client from environment variables.
- `services/marketSync.js` independently fetches market data and upserts indices/stocks into Supabase.
- This duplicates the PostgreSQL market-sync path in `marketController.js`.

Action:
- Inventory all callers, deployed jobs and Supabase Edge Functions before removal.
- Consolidate market synchronization behind one application service and one repository.
- Replace the Supabase writer with PostgreSQL only after deployed data and consumers are understood.
- Remove the Supabase SDK, environment variables and code only after no runtime or frontend dependency remains.

### 2.9 `backend/index.js` — MCP stdio server

Current tools:
- `get_stock_price`
- `get_market_index`
- `get_multiple_stocks`
- `get_market_overview`

Current behavior:
- Creates an MCP SDK server over stdio.
- Imports scraper functions directly.
- Validates tool input primarily through the declared MCP input schemas.
- Returns JSON text content and catches tool errors.

Refactor:
- Move process wiring to `src/mcp/server.ts`.
- Move tool definitions/handlers to `src/mcp/tools/market.tools.ts`.
- Validate inputs with the same schemas used by application services.
- Call market application services/provider interfaces, not HTTP controllers.
- Keep stdout reserved for MCP protocol; send diagnostics to stderr.
- Add contract tests for each tool and error case.

### 2.10 `backend/package.json` and `backend/.env.example`

Current package scripts start the CommonJS Express server and MCP server; test is a placeholder. Dependencies include Express, pg, Supabase SDK, Cheerio, dotenv, MCP SDK and node-fetch.

Target scripts (exact commands finalized when bootstrapping TS):
- `dev`: run API with TS watch/reload.
- `build`: compile TypeScript.
- `start`: run compiled API.
- `worker`: run compiled market-sync worker.
- `mcp`: run compiled MCP server.
- `migrate`: execute versioned migrations.
- `test`, `test:unit`, `test:integration`, `lint`, `typecheck`.

Environment should be documented by purpose and environment:
- Required: `DATABASE_URL`, strong auth/session secrets, `PORT`, explicit `ALLOWED_ORIGINS`.
- Optional provider credentials/configuration where applicable.
- Remove Supabase variables only after replacement and usage audit.
- Never commit real credentials.

## 3. Current HTTP route inventory

| Method | Path | Current handler | Authentication today | Target policy |
|---|---|---|---|---|
| GET | `/health` | Inline in server.js | Public | Split liveness and readiness; readiness checks DB |
| POST | `/api/auth/signup` | authController.signUp | Public | Public, validated, rate-limited |
| POST | `/api/auth/login` | authController.login | Public | Public, validated, rate-limited |
| POST | `/api/auth/demo` | authController.demoLogin | Public | Feature-flagged or removed |
| GET | `/api/auth/me` | authController.getMe | requireAuth | Authenticated |
| PATCH | `/api/auth/profile` | authController.updateProfile | requireAuth | Authenticated, validated |
| POST | `/api/auth/password` | authController.changePassword | requireAuth | Authenticated, validated, rate-limited |
| GET | `/api/portfolio` | portfolioController.getPortfolio | requireAuth | Authenticated, owner-scoped |
| POST | `/api/portfolio/trade` | portfolioController.executeTrade | requireAuth | Authenticated, owner-scoped, idempotent |
| POST | `/api/portfolio/reset` | portfolioController.resetPortfolio | requireAuth | Authenticated, explicit confirmation policy |
| GET | `/api/market/snapshot` | marketController.getSnapshot | Public | Public read with source/freshness metadata |
| POST | `/api/market/sync` | marketController.triggerSync | Public | Remove or protect with operator authorization |

No AI HTTP route is present in the inspected backend server. AI integration is therefore a planned module, not an existing backend controller.

## 4. Middleware inventory and target execution order

### Current middleware

The current server configures:
1. CORS.
2. Express JSON body parser.
3. Route-level `authController.requireAuth` on protected routes.

There is no centralized request ID, schema-validation middleware, rate limiter, structured request logger, not-found handler or centralized error handler in the inspected server.

### Target middleware files

| File | Responsibility | Applied where |
|---|---|---|
| `http/middleware/request-id.ts` | Accept or generate a safe request ID; attach to request and response | All requests, first |
| `http/middleware/security-headers.ts` | Set baseline HTTP security headers | All API requests |
| `http/middleware/cors.ts` | Exact allowlist; credentials only where needed | Before routes |
| `http/middleware/body-limits.ts` | JSON parser and payload size limits | Before routes |
| `http/middleware/request-logger.ts` | Structured method/path/status/duration/request ID; redact secrets | All requests |
| `http/middleware/rate-limit.ts` | Configurable per-IP and per-account limits | Auth and sensitive write routes |
| `http/middleware/authenticate.ts` | Validate session/token and attach typed principal | Protected routes |
| `http/middleware/authorize.ts` | Role/permission checks for operator/admin actions | Restricted routes |
| `http/middleware/validate.ts` | Validate params/query/body using route schema | Routes with input |
| `http/middleware/not-found.ts` | Consistent 404 response | After routes |
| `http/middleware/error-handler.ts` | Normalize known errors; hide internal details | Last |

### Required request pipeline

Request -> request ID -> security headers -> CORS -> body size/parser -> request logging -> route-specific rate limit -> authentication -> authorization -> input validation -> controller -> service -> repository -> response -> centralized error handler.

Notes:
- Middleware order is intentional; do not authenticate public routes globally.
- Authentication establishes identity; authorization decides what that identity may do.
- Services must still enforce ownership and business invariants. Middleware is not the only security boundary.
- The error handler must be registered after all routes and the not-found handler.
- CORS is not authentication and must never be treated as an access-control substitute.

## 5. Proposed TypeScript file structure — responsibilities for every file

This is the target layout, not a claim that these files already exist. Add files incrementally as their corresponding modules are migrated.

    backend/
      src/
        app.ts
        server.ts
        worker.ts

        config/
          env.ts
          constants.ts

        http/
          routes.ts
          types/
            express.d.ts
          middleware/
            request-id.ts
            security-headers.ts
            cors.ts
            body-limits.ts
            request-logger.ts
            rate-limit.ts
            authenticate.ts
            authorize.ts
            validate.ts
            not-found.ts
            error-handler.ts

        common/
          errors/
            app-error.ts
            error-codes.ts
          logger/
            logger.ts
            redact.ts
          schemas/
            pagination.schema.ts
          types/
            api-response.ts
          utils/
            async-handler.ts
            date.ts
            money.ts

        db/
          pool.ts
          transaction.ts
          health.ts
          migrate.ts
          migrations/
            0001_initial_schema.sql
            0002_auth_sessions.sql
            0003_portfolio_ledger.sql
            0004_market_data_freshness.sql

        modules/
          health/
            health.routes.ts
            health.controller.ts
            health.service.ts

          auth/
            auth.routes.ts
            auth.controller.ts
            auth.service.ts
            auth.repository.ts
            auth.crypto.ts
            auth.tokens.ts
            auth.schema.ts
            auth.types.ts

          portfolio/
            portfolio.routes.ts
            portfolio.controller.ts
            portfolio.service.ts
            portfolio.repository.ts
            portfolio.schema.ts
            portfolio.types.ts

          market/
            market.routes.ts
            market.controller.ts
            market.service.ts
            market-sync.service.ts
            market.repository.ts
            market.schema.ts
            market.types.ts
            market.constants.ts
            market.sentiment.ts
            providers/
              provider.ts
              provider-registry.ts
              yahoo.provider.ts
              google.provider.ts
              normalizer.ts

          ai/
            ai.routes.ts
            ai.controller.ts
            ai.service.ts
            ai.schema.ts
            ai.types.ts
            providers/
              provider.ts
              provider-registry.ts

        jobs/
          market-sync.job.ts
          job-lock.repository.ts

        mcp/
          server.ts
          tools/
            market.tools.ts

      tests/
        unit/
          auth/
          portfolio/
          market/
          common/
        integration/
          auth/
          portfolio/
          market/
          http/
        fixtures/
          providers/
        helpers/
          database.ts
          test-app.ts

      package.json
      tsconfig.json
      tsconfig.build.json
      vitest.config.ts
      .env.example

### File ownership rules

- `app.ts` composes Express middleware and routes; it does not listen on a port.
- `server.ts` starts the API process and handles signals/shutdown.
- `worker.ts` starts scheduled/background work; it does not mount HTTP routes.
- `config/env.ts` validates environment variables once and exports a typed immutable config.
- `http/routes.ts` mounts module routers under stable API prefixes.
- Controllers never execute SQL or contain domain rules.
- Services coordinate use cases and enforce business invariants.
- Repositories own SQL and persistence mapping.
- Provider adapters own external API protocols and parsing.
- Common utilities must remain domain-neutral; avoid turning `common/` into a dumping ground.
- Tests mirror module boundaries and verify database behavior with real PostgreSQL.

## 6. API response and error conventions

Success responses should have stable, documented shapes. Do not introduce a wrapper that breaks current frontend consumers without versioning or a coordinated frontend change.

Standard error shape for new/updated endpoints:

    {
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "Request validation failed.",
        "requestId": "..."
      }
    }

Rules:
- Never return stack traces, SQL, secrets or provider response bodies to clients.
- Use appropriate HTTP status codes: 400 validation, 401 unauthenticated, 403 forbidden, 404 missing resource, 409 conflict/idempotency, 429 rate limit, 500 unexpected failure, 503 unavailable dependency.
- Log internal error details with request ID and redaction.
- Keep field-level validation details safe and predictable.

## 7. Database ownership and proposed logical model

The exact schema is a separate reviewed migration decision. The intended logical ownership is:

- `users`: identity, normalized unique email, password hash, role/status, timestamps.
- `auth_sessions`: hashed session/refresh token, user, expiry, revocation, device metadata and timestamps.
- `portfolios`: account-level settings/summary only, not the entire mutable trade ledger in one JSON document.
- `trades`: append-only simulated trade execution records with quantity, price, side, notional, idempotency key and timestamp.
- `positions`: current per-user/per-symbol position projection, updated transactionally with trades.
- `stock_prices`: latest normalized quote per instrument, with source and source timestamp.
- `market_indices`: latest normalized index quote, with source and source timestamp.
- Optional `market_price_history`: historical observations if the product requires charts beyond latest snapshots.
- `market_sync_runs`: job start/end/status and per-provider diagnostics.

Do not implement this schema from the document alone. Inspect actual deployed data and agree retention, precision, constraints and migration/rollback strategy first.

## 8. Background jobs and process boundaries

- API process handles synchronous HTTP requests only.
- Worker process runs market sync and future scheduled tasks.
- Worker uses a database-backed lock/lease with expiry so only one active sync runs across replicas.
- Job execution is observable: run ID, start/end, duration, instruments attempted/updated/failed, provider and error category.
- Job retries are bounded with backoff; stale data remains available with explicit stale metadata.
- MCP process uses the same market services/provider adapters and is independently launched over stdio.
- Do not have the worker call the API over HTTP or have MCP import Express controllers.

## 9. Implementation order and issue mapping

1. Issue #2: this detailed architecture/file-level plan. Documentation and boundaries only.
2. Issue #3: TypeScript backend foundation, Express app/server split, route modules, middleware pipeline, error handling, config and repository/service conventions.
3. Issue #4: local auth, secure password hashing, sessions, revocation, rate limits and demo-account decision.
4. Issue #5: provider adapters, quote normalization, freshness and market API contracts.
5. Issue #6: transactional portfolio service, trade ledger, idempotency and reset semantics.
6. Issue #7: backend AI endpoints/provider abstraction and secrets isolation.
7. Issue #8: dedicated worker and removal of duplicate Supabase sync paths after consumer/data audit.
8. Issue #9: cross-cutting security, validation, authorization, logging and operational hardening.
9. Issue #10: automated unit/integration/contract tests and API documentation.
10. Frontend refactor: switch all consumers to the stable API and remove browser-authoritative auth/portfolio and direct Supabase reads.
11. Database migration: separately reviewed data mapping, staged migration, verification and rollback.
12. Rust evaluation: only after TypeScript feature parity and profiling.

## 10. Acceptance criteria for Issue #2

- [ ] Every current backend source file has an explicit current responsibility and target disposition.
- [ ] Every current HTTP route and handler is inventoried.
- [ ] Existing middleware and missing middleware are documented.
- [ ] Target middleware order and responsibility are defined.
- [ ] Target TypeScript file tree lists file-level ownership.
- [ ] API, worker and MCP process boundaries are explicit.
- [ ] Database and migration risks are documented.
- [ ] TypeScript-first and Rust-later decision is recorded.
- [ ] No runtime code or production data is changed by this issue.

## 11. Review limitations and items to verify before implementation

This is a static source review, not a runtime security test. The current backend files were inspected on `main`; deployment configuration, actual production schema/data, Supabase Edge Function callers, provider terms/reliability, and frontend route consumers still need direct verification. Proposed files are design targets, not existing implementations. Do not close implementation issues based on this document alone.
