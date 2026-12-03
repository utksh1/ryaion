# Backend API contracts

This document describes the existing HTTP contract after the backend route and service boundary refactor. Paths remain unversioned to avoid breaking current frontend callers. A future versioning change should be introduced alongside a frontend migration.

Base path: `/api`

## CORS configuration

- Set `ALLOWED_ORIGINS` to a comma-separated list of exact trusted frontend origins in every deployed environment, including the scheme and port when applicable.
- An origin not in this list receives no CORS permission. An empty list does not allow arbitrary browser origins.
- Localhost origins are permitted only when `NODE_ENV=development`.
- Preview deployments must be added explicitly to `ALLOWED_ORIGINS`; arbitrary `*.vercel.app` origins are not trusted.
- Requests without an `Origin` header remain usable for server-to-server clients.

Example:

```env
NODE_ENV=production
ALLOWED_ORIGINS=https://app.example.com,https://staging.example.com
```

## Authentication

All authentication routes are under `/api/auth`.

| Method | Path | Authentication | Request |
|---|---|---|---|
| POST | `/signup` | Public | `{ "email": string, "username"?: string, "password": string }` |
| POST | `/login` | Public | `{ "email": string, "password": string }` |
| POST | `/demo` | Public | No body required |
| POST | `/refresh` | Bearer token | No body; rotates the current session token |
| POST | `/logout` | Bearer token | No body; revokes the current token |
| GET | `/me` | Bearer token | No body |
| GET | `/sessions` | Bearer token | No body; lists active sessions |
| DELETE | `/sessions/:sessionId` | Bearer token | Revokes one owned session |
| POST | `/sessions/revoke-others` | Bearer token | Revokes all sessions except the current one |
| PATCH | `/profile` | Bearer token | `{ "username": string }` |
| POST | `/password` | Bearer token | `{ "currentPassword": string, "newPassword": string }` |

Signup, login, demo login, and refresh return a `user` and `session` object. The session contains `token`, `sessionId`, `userId`, `user`, `createdAt`, and `expiresAt`. Tokens are opaque random bearer values; only their SHA-256 hashes are stored in PostgreSQL. Sessions expire after 30 days. Refresh rotates the token and extends expiry. Logout and session-management endpoints revoke stored sessions.

New passwords require at least eight characters. Changing a password revokes all other active sessions while preserving the current session. Authenticated requests send `Authorization: Bearer <token>`.

The active-session listing and device-revocation endpoints return HTTP 403 for the shared demo account. Demo logout revokes only the token presented by that visitor.

## Portfolio

All portfolio routes require a valid bearer token.

| Method | Path | Request |
|---|---|---|
| GET | `/portfolio` | No body |
| POST | `/portfolio/trade` | `{ "symbol": string, "side": "BUY" or "SELL", "qty": number, "price": number }` |
| POST | `/portfolio/reset` | No body |

Portfolio responses contain:

```json
{
  "cashBalance": 1000000,
  "holdings": [
    { "symbol": "RELIANCE", "qty": 25, "avgPrice": 2450 }
  ],
  "history": [
    {
      "id": "trade-id",
      "symbol": "RELIANCE",
      "side": "BUY",
      "qty": 25,
      "price": 2450,
      "total": 61250,
      "timestamp": "ISO-8601 timestamp"
    }
  ]
}
```

The example values are illustrative, not live account data.

## Market data

| Method | Path | Authentication | Request |
|---|---|---|---|
| GET | `/market/snapshot` | Public | No body |
| POST | `/market/sync` | Public in the current implementation | No body |

The snapshot response contains `stocks`, `indices`, `sentiment`, `source`, and `lastUpdated`. Each stock includes symbol, display name, price, change, percentage change, high/low estimates, volume, market-cap metadata, P/E metadata, and timestamp. Each index includes name, value, change, and percentage change.

The current `high` and `low` values are calculated estimates, and some volume, market-cap, and P/E fields come from static metadata. They must not be treated as verified exchange-provided values.

The sync endpoint returns `{ "success": boolean, "indices": number, "stocks": number, "liveScraped": number, "error": string | null }`.

## Health

`GET /health` is public. It returns `{ "ok": true, "database": "connected", "timestamp": "ISO-8601 timestamp" }` when the database query succeeds. On database failure it returns HTTP 500 with `{ "ok": false, "error": "Database connection failed." }`.

## Error response

Errors use a JSON object with an `error` string. Known application errors return their corresponding 4xx status. Unexpected errors return HTTP 500 with `{ "error": "Internal server error." }`. Unknown routes return HTTP 404 with `{ "error": "Route not found." }`.

## Compatibility and follow-up

- Existing route paths and success response shapes are retained by this refactor.
- The market sync route is currently public; authorization and operational controls are tracked separately in the backend security work.
- Trade prices are currently accepted from the request body. Server-side price sourcing and transactional trade consistency are addressed in the portfolio/trading work.
- The backend runtime no longer imports or requires the Supabase client. Frontend Supabase client and market-data references remain for the separately sequenced frontend migration.
