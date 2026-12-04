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
| GET | `/me` | Bearer token | No body |
| PATCH | `/profile` | Bearer token | `{ "username": string }` |
| POST | `/password` | Bearer token | `{ "currentPassword": string, "newPassword": string }` |

Signup and login return:

```json
{
  "user": {
    "id": "user-id",
    "email": "user@example.com",
    "username": "username",
    "role": "trader",
    "createdAt": "ISO-8601 timestamp",
    "updatedAt": "ISO-8601 timestamp"
  },
  "session": {
    "token": "signed-token",
    "userId": "user-id",
    "user": {},
    "createdAt": "ISO-8601 timestamp",
    "expiresAt": "ISO-8601 timestamp"
  }
}
```

The `user` object inside `session` has the same fields as the top-level `user`. Authenticated requests send `Authorization: Bearer <token>`.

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
- Supabase-backed legacy paths are not removed in this change; their consumers must be audited before removal.
