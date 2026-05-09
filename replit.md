# Connectly

A Facebook-like social media platform with user authentication, news feed, posts, likes, comments, friend requests, notifications, messaging, and an admin dashboard.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/social-app run dev` — run the frontend (port 22568)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `SESSION_SECRET` — session cookie signing secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Wouter + TanStack Query + shadcn/ui + Framer Motion + next-themes
- API: Express 5 + express-session + bcryptjs
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth)
- `lib/db/src/schema/` — Drizzle table definitions (users, posts, comments, likes, friends, notifications, conversations/messages)
- `artifacts/api-server/src/routes/` — Express route handlers per domain
- `artifacts/social-app/src/` — React frontend pages and components

## Architecture decisions

- Session-based auth (express-session + MemoryStore) — no JWT; cookies are same-origin via shared proxy
- Passwords hashed with bcryptjs (10 rounds)
- All API types generated from OpenAPI spec via Orval — never hand-written
- Feed polls every 15 seconds to simulate real-time updates
- Admin access gated on `users.is_admin` flag; first user (id=1) is admin

## Product

- Login / register pages
- News feed (friend posts + own posts, create post with image URL support)
- Like and comment on posts
- User profiles with cover photo, bio, friend count, post count
- Friends tab: pending requests, people you may know, current friends
- Notifications: likes, comments, friend requests, acceptances
- Messaging: conversation list + chat bubbles
- Settings: edit profile (name, bio, avatar, cover, location, website)
- Admin dashboard: platform stats, user management (ban/unban), post management

## Demo accounts (password: `demo1234` for all)

- `admin@connectly.app` — Alex Johnson (admin user)
- `sarah@connectly.app` — Sarah Chen
- `marcus@connectly.app` — Marcus Williams
- `priya@connectly.app` — Priya Patel
- `james@connectly.app` — James O'Brien
- `luna@connectly.app` — Luna Martinez

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Run codegen after every OpenAPI spec change: `pnpm --filter @workspace/api-spec run codegen`
- Operations with both path params AND query params cause Orval naming collisions — keep them separate or remove query params from such operations
- Session cookies are `sameSite: lax` — works fine through the Replit proxy
- `SESSION_SECRET` env var is already set in the workspace secrets

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
