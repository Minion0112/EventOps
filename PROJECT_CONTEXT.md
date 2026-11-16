# PROJECT CONTEXT — EVENT OPERATIONS PLATFORM

## 1. Product Overview
The Event Operations Platform is a centralized, mobile-first operations management system designed for live event organizers, department heads, team leads, and volunteers. It replaces fragmented communication channels (WhatsApp, phone calls, physical walkie-talkies, spreadsheets, verbal instructions) with an integrated operational command center.

Key capabilities across the lifecycle:
- Digital Walkie-Talkie (real-time push-to-talk voice via WebRTC/LiveKit)
- Live Event Updates & emergency feeds
- Team and Role Management with organizational hierarchy
- Real-time Task Management and issue escalation
- Live Event Schedule with venue/stage coordination
- Inventory and Resource Management with request workflows
- Quick Help and Emergency Assistance requests

## 2. Technology Stack & Current Architecture
- **Repository Architecture:** Monorepo using npm workspaces (`apps/mobile`, `apps/web`, `packages/shared`, `packages/config`)
- **Mobile Application (`apps/mobile`):** React Native (0.74.5), Expo (SDK 51), TypeScript, Expo Router (v3.5) with full typed routes for iOS and Android
- **Web Administration Dashboard (`apps/web`):** Next.js (14.2.15 App Router), React (18.2.0), TypeScript, Lucide Icons
- **Shared Design Tokens (`packages/config`):** Centralized dark cinematic operational tokens (surfaces, high-contrast text, restrained cyber cyan/emerald/rose accents, status colors, typography, spacing, radius)
- **Shared Domain Packages (`packages/shared`):** Universal types (`ModuleId`, `EventOverview`, `UserProfile`, `TaskItem`), constants (`MODULE_DEFINITIONS`), and validation helpers
- **Backend Blueprint:** Supabase client configuration contract established in `@event-ops/config/supabase.ts` and documented in `docs/supabase-integration.md` (Stage 1 authorization pending)

## 3. Final Repository Structure
```
event-operations/
├── apps/
│   ├── mobile/                    # React Native / Expo field application
│   │   ├── app/
│   │   │   ├── (tabs)/
│   │   │   │   ├── _layout.tsx    # Bottom tab bar with 5 primary tools & routing
│   │   │   │   ├── index.tsx      # Overview & 8-Module Command Deck
│   │   │   │   ├── walkie-talkie.tsx # Voice push-to-talk placeholder (Stage 2)
│   │   │   │   ├── updates.tsx    # Live announcements placeholder (Stage 5)
│   │   │   │   ├── teams.tsx      # Team hierarchy placeholder (Stage 3)
│   │   │   │   ├── tasks.tsx      # Task dispatch placeholder (Stage 4)
│   │   │   │   ├── schedule.tsx   # Event timetable placeholder (Stage 6)
│   │   │   │   ├── inventory.tsx  # Resource checkout placeholder (Stage 7)
│   │   │   │   └── help.tsx       # Emergency help placeholder (Stage 8)
│   │   │   └── _layout.tsx        # Root Stack & Safe Area layout
│   │   ├── components/
│   │   │   ├── ScreenHeader.tsx   # Ops telemetry header with live status
│   │   │   └── OpsPlaceholder.tsx # Standardized dark placeholder view
│   │   ├── app.json               # Expo config (Android package & iOS bundle ID)
│   │   ├── babel.config.js
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── web/                       # Next.js Web Administration Console
│       ├── app/
│       │   ├── layout.tsx         # Dashboard layout with Sidebar & Header
│       │   ├── page.tsx           # Operational Overview & module cards
│       │   ├── events/page.tsx    # Events & Org management placeholder (Stage 1)
│       │   ├── teams/page.tsx     # Teams & Roles placeholder (Stage 3)
│       │   ├── communication/page.tsx # Voice & Live Feed placeholder (Stage 2/5)
│       │   ├── tasks/page.tsx     # Task dispatch placeholder (Stage 4)
│       │   ├── schedule/page.tsx  # Timetable placeholder (Stage 6)
│       │   ├── inventory/page.tsx # Equipment tracking placeholder (Stage 7)
│       │   ├── settings/page.tsx  # System settings placeholder (Stage 1)
│       │   └── globals.css        # Dark cinematic operations theme & styles
│       ├── components/
│       │   ├── Sidebar.tsx        # Navigation sidebar with module badges
│       │   ├── Header.tsx         # Top operations telemetry bar
│       │   └── PlaceholderView.tsx # Standardized web placeholder view
│       ├── next.config.js         # Transpilation for shared packages
│       ├── package.json
│       └── tsconfig.json
├── packages/
│   ├── config/                    # Shared tokens and backend contracts
│   │   ├── src/
│   │   │   ├── tokens/            # Colors, typography, spacing, radius
│   │   │   ├── supabase.ts        # Client-safe Supabase configuration contract
│   │   │   └── index.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── shared/                    # Shared domain types, constants, schemas
│       ├── src/
│       │   ├── types/             # Module, Event, User, Task types
│       │   ├── constants/         # Module definitions & roadmap stages
│       │   ├── schemas/           # Validation helper baselines
│       │   └── index.ts
│       ├── package.json
│       └── tsconfig.json
├── docs/
│   ├── architecture.md            # High-level system architecture blueprint
│   └── supabase-integration.md   # Supabase environment & Stage 1 integration plan
├── .env.example                   # Client-safe & server-only env template
├── .gitignore                     # Git exclusion rules
├── package.json                   # Monorepo root workspace manifest
├── tsconfig.base.json             # Monorepo base TypeScript configuration
├── PROJECT_CONTEXT.md             # This continuous status document
└── README.md                      # Developer runbook & execution instructions
```

## 4. Design Decisions
- **Dark-First Operations Aesthetic:** Deep charcoal (`#07080a`, `#0f1115`, `#151820`) surfaces engineered for battery efficiency and high-visibility during indoor/night festival events.
- **Restrained Cyber Accents:** Electric cyan (`#00e5ff`) for telemetry/focus, emerald (`#10b981`) for live status, amber (`#f59e0b`) for alerts, and rose (`#f43f5e`) strictly reserved for emergency dispatch and critical blockers.
- **Platform-Respecting Shared System:** Design tokens (`packages/config`) and domain types (`packages/shared`) are shared without coupling React Native and Web DOM implementations.
- **Unified React 18.2.0:** Locked React `18.2.0` and ReactDOM `18.2.0` across the entire workspace to prevent multiple-instance context collisions during Next.js App Router SSR.

## 5. Implemented Functionality (Stage 0)
- [x] Complete monorepo structure with npm workspaces (`apps/*`, `packages/*`).
- [x] Runnable React Native Expo field application with Expo Router and 8 placeholder screens.
- [x] Runnable Next.js Web Administration Console with App Router, Sidebar, Header, and 8 placeholder views.
- [x] Shared design token library (`@event-ops/config`) and domain types/constants (`@event-ops/shared`).
- [x] Backend contract and documentation for Supabase (`docs/supabase-integration.md`, `.env.example`).
- [x] Full build and typecheck verification passed across all workspaces.

## 6. Current Development Stage
- **Stage 0 — Project Foundation:** **COMPLETE & VERIFIED.**
- Current state: Standing by at Approval Gate for Project Owner authorization.

## 7. Pending Stages
- **Stage 1 — Authentication and Event Creation** (Next up upon approval)
- Stage 2 — Digital Walkie-Talkie
- Stage 3 — Team and Role Management
- Stage 4 — Task Management
- Stage 5 — Notifications and Live Updates
- Stage 6 — Live Event Schedule
- Stage 7 — Inventory and Resource Management
- Stage 8 — Help and Emergency Requests
- Stage 9 — Future Expansion (Deferred: Location tracking, Incidents, Analytics)

## 8. Important Technical Decisions
- **npm Workspaces Over pnpm:** Avoided Windows permission/symlink resolution issues with Metro Bundler; zero external CLI dependencies required.
- **Unified React Version:** Both mobile and web workspaces use React `18.2.0` for 100% interoperability with React Native 0.74 and Next.js 14 App Router.
- **Expo SDK 51 Strict Dependency Alignment:** Resolved runtime crash `_ExpoFontLoader.default.getLoadedFonts is not a function` caused by `@expo/vector-icons@14.1.0` declaring `expo-font: "*"` as a peer dependency, which npm resolved to the future `expo-font@58.0.12`. That version calls a native method (`ExpoFontLoader.getLoadedFonts`) that does not exist in the SDK 51 native runtime (which only exposes the `12.0.10` API surface). **Fix applied:** (1) Added `expo-font: ~12.0.10` and `@expo/vector-icons: ~14.0.2` to root `devDependencies` to force npm workspace hoisting of a single deduplicated copy to `node_modules/`; (2) Added a root-level `overrides` block to prevent any transitive dependency from resolving a different version. The `overrides` block alone does **not** force hoisting — explicit root `devDependencies` listing is required for npm to deduplicate to a single root-level install. Verified with `npm ls expo-font` (single entry at `12.0.10`) and `expo-doctor` (17/17 checks passed).
- **Strict Separation of Functional Stages:** Zero mock APIs or fake backend calls authored in Stage 0. All 8 module views explicitly indicate their Stage 0 placeholder status.

## 9. Known Limitations
- Physical mobile device testing (actual iOS and Android hardware) has not yet been executed; bundle compilation was verified via Expo Metro compiler (`expo export` generated both Android and iOS bytecode bundles with 0 errors).
- Supabase live database tables and authentication flows are planned for Stage 1.
