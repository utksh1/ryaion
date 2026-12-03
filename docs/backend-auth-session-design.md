# Local authentication and session lifecycle

Ryaion authentication is owned by the backend and PostgreSQL. The frontend stores the current opaque bearer token and user-facing session metadata, but it does not create accounts, verify passwords, or accept locally fabricated sessions.

## Session storage

The `auth_sessions` table stores a SHA-256 hash of each randomly generated 256-bit bearer token. The raw token is returned once to the client and is never stored in the database. A session records its user, creation time, last-use time, expiry, revocation time, user-agent, and IP address.

Sessions expire after 30 days. Each account is limited to ten active sessions; issuing an eleventh session revokes the oldest active session. Session creation is serialized per user in PostgreSQL so concurrent logins cannot bypass the limit. The refresh endpoint rotates the bearer token and extends the expiry. The previous token stops working after rotation. Expired and revoked sessions are rejected by the authentication middleware. Expired sessions and revoked records older than 30 days are pruned when a new session is issued.

## Endpoints

All paths below are relative to `/api/auth`.

| Method | Path | Purpose |
|---|---|---|
| POST | `/signup` | Create an account and issue a session |
| POST | `/login` | Verify credentials and issue a session |
| POST | `/demo` | Issue a session for the demo account |
| POST | `/refresh` | Rotate the current bearer token and extend expiry |
| POST | `/logout` | Revoke the bearer token supplied in the Authorization header |
| GET | `/me` | Return the authenticated user |
| GET | `/sessions` | List active sessions for the authenticated user |
| DELETE | `/sessions/:sessionId` | Revoke one session owned by the authenticated user |
| POST | `/sessions/revoke-others` | Revoke all sessions except the current session |
| PATCH | `/profile` | Update the authenticated user's username |
| POST | `/password` | Change password and revoke all other sessions |

All protected endpoints require `Authorization: Bearer <token>`. The refresh and logout endpoints accept the bearer token directly and validate/revoke it through the session store.


## Shared demo account

The demo login uses a shared demo identity. To prevent one visitor from viewing another visitor's IP address/user-agent metadata or revoking their sessions, active-session listing and device-revocation endpoints return HTTP 403 for the demo role. The settings UI does not show device-session controls for demo users. Demo logout remains available and revokes only the bearer token presented by that visitor.

## Password policy and lifecycle

New passwords and password changes require at least eight characters. Passwords are hashed with Node.js scrypt and a per-user random salt. A successful password change preserves the current session and revokes all other active sessions for that user.

## Frontend behavior

- Signup, login, demo login, profile updates, password changes, refresh, logout, and session management call the backend API.
- Browser-local account creation and password verification have been removed.
- The frontend keeps the current session token in local storage for API compatibility. This is still exposed to JavaScript and therefore remains vulnerable if an XSS flaw exists; moving to Secure, HttpOnly, SameSite cookies is a separate hardening step.
- On application startup, the frontend attempts to refresh the stored session. A rejected or revoked token clears the local session; transient network or server failures preserve the local session so a temporary outage does not force an unexpected sign-out.
- For non-demo accounts, the settings screen lists active devices, identifies the current device, supports revoking an individual session, and can revoke all other sessions. The shared demo account does not expose device-session controls.
- Authentication initialization remains in a loading state until the initial refresh attempt completes.
- Legacy browser-local user and session keys are cleared when the auth controller is accessed.

## Database setup

The runtime schema initializer creates `auth_sessions` and its active-session index. The SQL migration is also provided at `backend/db/migrations/001_auth_sessions.sql`. Deployments should back up the database and apply the migration before deploying code if schema initialization is not run automatically.

## Request throttling

Signup, login, and demo-login requests are limited to ten attempts per IP per 15-minute window. Session refresh is limited to thirty attempts per IP per 15-minute window. The current limiter uses an in-memory store, so limits are per backend process and reset on restart. Multi-instance production deployments must use a shared rate-limit store. When deployed behind a trusted reverse proxy, configure `TRUST_PROXY` to the exact proxy hop count so rate limiting and device IP metadata use the client address; do not enable proxy trust when the service is directly exposed to untrusted clients.

## Operational follow-ups

Rate limiting, account lockout policy, audit logging, secure cookie transport, CSRF protections for cookie-based auth, and executing the automated auth integration tests against a disposable PostgreSQL database remains required before production use. Do not treat this implementation as production-verified until those checks have been completed.


## Automated integration tests

Run the backend auth integration suite against a dedicated disposable PostgreSQL database:

```bash
TEST_DATABASE_URL=postgresql://user:password@localhost:5432/ryaion_test npm test
```

The suite covers password signup/login, hashed token persistence, authenticated identity, refresh rotation, session listing and revocation, password-change session invalidation, and logout. It skips when `TEST_DATABASE_URL` is not supplied. Never point it at production data.
