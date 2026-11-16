# SYSTEM ARCHITECTURE — EVENT OPERATIONS PLATFORM

## 1. High-Level Architecture Overview
The platform follows an offline-resilient, mobile-first operations architecture tailored for high-intensity live events.

```
                           +----------------------------------------+
                           |           Web Admin Dashboard          |
                           |           (Next.js App Router)         |
                           +-------------------+--------------------+
                                               |
+--------------------------+                   |
|  Mobile Field Terminal   |                   |
| (Expo / React Native)    +---------+         |
+--------------------------+         |         |
                                     v         v
                         +-----------------------------+
                         |      Supabase Backend       |
                         | - PostgreSQL                |
                         | - Supabase Auth             |
                         | - Realtime Subscriptions    |
                         | - Row Level Security (RLS)  |
                         | - Edge Functions & Storage  |
                         +--------------+--------------+
                                        |
                         +--------------v--------------+
                         |   LiveKit / WebRTC Audio    |
                         |   (Stage 2 Walkie-Talkie)   |
                         +-----------------------------+
```

## 2. Monorepo Structure
```
event-operations/
├── apps/
│   ├── mobile/         # Mobile field operations client (Expo Router)
│   └── web/            # Desktop operations dashboard (Next.js)
├── packages/
│   ├── shared/         # Common TypeScript types, constants, domain schemas
│   └── config/         # Design tokens, theme constants, Supabase contracts
├── docs/               # System documentation & architectural records
├── PROJECT_CONTEXT.md  # Continuous project state & roadmap tracker
└── README.md           # Setup and developer runbook
```

## 3. Core Principles
1. **Mobile-First Live Operations:** Field staff (volunteers, security, logistics, audio/visual) interact via the mobile interface with low-latency updates and high-contrast night/indoor readability.
2. **Web Administrative Command:** Organizers and stage managers monitor schedules, assign high-level tasks, and broadcast dispatches via the web administration console.
3. **Strict Separation of Concerns:** Shared packages encapsulate pure business rules, schemas, and design tokens without forcing cross-platform React DOM and React Native component coupling.
4. **Resilient Communication:** Designed to support graceful degradation under weak mobile connectivity (stadiums, festival grounds, basements).
