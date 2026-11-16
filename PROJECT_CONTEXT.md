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

## 2. Current Architecture
- **Repository Pattern:** Monorepo (`apps/mobile`, `apps/web`, `packages/shared`, `packages/config`)
- **Mobile Application:** React Native / Expo with TypeScript and Expo Router (mobile-first, Android & iOS)
- **Web Administration Dashboard:** Next.js (App Router) with React and TypeScript
- **Backend & Realtime:** Supabase (PostgreSQL, Supabase Auth, Realtime, Storage, Row Level Security)
- **Real-Time Voice (Future Stage 2):** LiveKit / WebRTC
- **Design System:** Dark, cinematic, high-contrast operations interface (deep charcoals, restrained accents, robust status indicators)

## 3. Repository Structure (Target)
```
event-operations/
├── apps/
│   ├── mobile/         # React Native / Expo mobile application
│   └── web/            # Next.js web admin dashboard
├── packages/
│   ├── shared/         # Shared TypeScript types, schemas, constants, logic
│   └── config/         # Shared configurations, design tokens
├── docs/               # Architecture diagrams and specifications
├── PROJECT_CONTEXT.md  # Continuous project context & architecture log
└── README.md           # Setup and run guide
```

## 4. Technology Decisions
- **Runtime & Environment:** Node.js v24.19.0, npm 11.17.0 (Git 2.55.0).
- **Workspace Tooling:** Workspace configuration evaluated for compatibility with Expo SDK and Next.js (pnpm / npm workspaces).
- **UI Architecture:** Decoupled UI components to respect platform differences between React Native and Web, sharing core design tokens, types, and validation logic.

## 5. Implemented Functionality
- *None yet (Project Initialized)*

## 6. Current Development Stage
- **Stage 0 — Project Foundation**: Initialized. Environment inspected. Ready for Stage 0 execution instructions.

## 7. Completed Tasks
- [x] Initial workspace inspection (verified empty root directory).
- [x] System environment check (Node v24.19.0, npm v11.17.0, git v2.55.0).
- [x] Established `PROJECT_CONTEXT.md` documentation base.

## 8. Pending Tasks (Stage 0)
- [ ] Establish monorepo structure (`apps/`, `packages/`).
- [ ] Initialize React Native / Expo mobile application with Expo Router.
- [ ] Initialize Next.js App Router web application.
- [ ] Set up shared configuration & design token foundations (dark cinematic theme).
- [ ] Create basic navigation and placeholder screens for core modules.
- [ ] Verify both mobile and web applications build/run successfully.

## 9. Important Technical Decisions
- **Strict Sequential Development:** No code for Stage 1 (Auth/Event Creation) or subsequent stages will be authored until Stage 0 is verified and approved.
- **Security Baseline:** No secrets or privileged service keys committed. All sensitive credentials managed via environment variables.

## 10. Known Limitations
- Initial repository setup phase; applications have not yet been scaffolded.
