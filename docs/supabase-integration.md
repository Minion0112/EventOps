# SUPABASE INTEGRATION BLUEPRINT (STAGE 1 PREPARATION)

## Overview
Supabase provides the managed PostgreSQL backend, Realtime engine, authentication, and file storage for the Event Operations Platform.

In **Stage 0 (Project Foundation)**, client configuration schemas and environment variable conventions are established in `@event-ops/config`. Real database connections and table schemas are intentionally deferred to **Stage 1 (Authentication and Event Creation)**.

## Environment Variable Schema
| Variable | Client Safe | Purpose | Runtime |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase Project URL | Web (Next.js) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public Anonymous API Key | Web (Next.js) |
| `EXPO_PUBLIC_SUPABASE_URL` | Yes | Supabase Project URL | Mobile (Expo) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public Anonymous API Key | Mobile (Expo) |
| `SUPABASE_SERVICE_ROLE_KEY` | **NO (Server Only)** | Elevated Admin Key | Server Edge / Webhooks |

## Security Rules
1. **Never commit `.env` or credentials:** Only `.env.example` is committed to source control.
2. **Never expose `SUPABASE_SERVICE_ROLE_KEY` to client apps:** Mobile clients and browser clients only receive the anonymous public key (`ANON_KEY`).
3. **Row Level Security (RLS):** All data access in Stage 1 and beyond must be gated behind strict PostgreSQL RLS policies keyed to `auth.uid()` and verified event membership.

## Stage 1 Implementation Steps
When Stage 1 is authorized:
1. Initialize `@supabase/supabase-js` and `@supabase/ssr` in the web application and `@supabase/supabase-js` with `expo-secure-store` session persistence in the mobile application.
2. Establish database migration files for:
   - `organizations`
   - `users` (profiles extending `auth.users`)
   - `events`
   - `event_members` (mapping users to events with roles)
3. Apply RLS policies ensuring users only see events and organizations they are members of.
