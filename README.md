# Event Operations Platform

A production-oriented, mobile-first centralized event operations management platform replacing fragmented coordination tools (WhatsApp, walkie-talkies, spreadsheets, verbal instructions) with an integrated command center.

## System Prerequisites
- **Node.js:** `>= 20.0.0` (Verified on Node `v24.19.0`)
- **npm:** `>= 10.0.0` (Verified on npm `v11.17.0`)
- **Git**

## Monorepo Architecture
- **`apps/mobile`**: React Native / Expo application (Expo Router, TypeScript) designed for field staff, team leads, and volunteers.
- **`apps/web`**: Next.js (App Router, TypeScript) administration dashboard for event organizers and managers.
- **`packages/config`**: Shared design tokens (dark cinematic operations theme) and Supabase client contracts.
- **`packages/shared`**: Universal domain types, module definitions, constants, and validation schemas.
- **`docs/`**: Architecture diagrams and Supabase integration blueprint.

## Quick Start Guide

### 1. Install Dependencies
```bash
npm install
```

### 2. Run the Web Administration Dashboard
Starts the Next.js App Router admin console at `http://localhost:3000`:
```bash
npm run dev:web
```
Or to build for production:
```bash
npm run build:web
```

### 3. Run the Mobile Field Application
Starts the Expo Metro bundler with interactive QR code:
```bash
npm run dev:mobile
```
Inside the interactive terminal:
- Press `a` for Android Emulator / connected device.
- Press `i` for iOS Simulator.
- Press `w` to run on Web.
- Scan the terminal QR code with the Expo Go app on your physical mobile device.

### 4. Workspace-Wide Quality Checks
Run TypeScript checks across all workspaces simultaneously:
```bash
npm run typecheck
```

## Configuration & Environment Variables
Copy `.env.example` to `.env.local` (for web) and `.env` (for mobile):
```bash
cp .env.example .env.local
```
See [docs/supabase-integration.md](docs/supabase-integration.md) for backend environment guidelines.

## Development Status & Roadmap
This repository is currently governed by strict stage gates:
- **Stage 0 — Project Foundation:** **COMPLETED & VERIFIED**
- **Stage 1 — Authentication and Event Creation:** Pending Approval

Refer to [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for the continuous architectural log.
