<div align="center">

<img src="assets/threeshots.png" alt="ThreeShots - AI Multi-Agent Event Intelligence & Management Platform" width="400px" />

# ThreeShots

**Three Agents. One Perfectly Planned Event.**

[![React](https://img.shields.io/badge/React-18.3-13161B?style=flat-square&logo=react&logoColor=8AA4FF)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-13161B?style=flat-square&logo=typescript&logoColor=8AA4FF)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Express-4.21-13161B?style=flat-square&logo=express&logoColor=F5F5F5)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-13161B?style=flat-square&logo=mongodb&logoColor=55C995)](https://www.mongodb.com/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4.8-13161B?style=flat-square&logo=socketdotio&logoColor=F5F5F5)](https://socket.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-13161B?style=flat-square&logo=tailwindcss&logoColor=8AA4FF)](https://tailwindcss.com/)
[![Groq AI](https://img.shields.io/badge/Orchestration-Groq_Structured_JSON-13161B?style=flat-square&logo=openai&logoColor=E6B85C)](https://groq.com/)
[![Docker](https://img.shields.io/badge/Docker-Containerization-13161B?style=flat-square&logo=docker&logoColor=8AA4FF)](https://www.docker.com/)
[![Kubernetes](https://img.shields.io/badge/Kubernetes-Orchestration-13161B?style=flat-square&logo=kubernetes&logoColor=8AA4FF)](https://kubernetes.io/)
[![Vitest](https://img.shields.io/badge/Tested_with-Vitest_%2B_axe--core-13161B?style=flat-square&logo=vitest&logoColor=55C995)](https://vitest.dev/)

</div>

ThreeShots is an AI multi-agent event intelligence and operations platform. Instead of relying on a single-prompt chatbot, ThreeShots orchestrates three specialized agents - **Mastermind**, **Workhorse**, and **Devil's Advocate** - through structured Zod-validated JSON contracts, deterministic backend verification, and bounded correction loops.

<img src="assets/landingpage.png" alt="landing page" width="100%">

---

## Architecture Overview

```mermaid
flowchart LR
    U[Organizer Brief] --> MM[Mastermind\nStrategic Planner]
    MM -->|Validated Task DAG| WH[Workhorse\nExecution Specialist]
    WH -->|Schedule + 11-Category Budget| DV[Deterministic Validator\nDAG · Resource Overlaps · Budget Ceiling]
    DV -->|Audit Findings| DA[Devil's Advocate\nIndependent Auditor]
    DA -->|Approved + Deterministic Pass| V[(Verified Event Plan)]
    DA -->|Issues Found · Cycle <= 3| WH
    DA -->|Structural Task Gaps · Cycle <= 3| MM
    DA -->|Cycle > 3 Unresolved| MR[Requires Manual Review]
```

### Agent Separation of Duties

| Agent | Role | Responsibility |
| :--- | :--- | :--- |
| **Mastermind** | Strategic Planner | Decomposes event requirements into a dependency-aware task DAG (`T1..Tn`) with priorities, assigned roles, durations, deadlines, required resources, and completion criteria. |
| **Workhorse** | Execution Specialist | Converts Mastermind's strategy into timed event-day and preparation schedules, exclusive-resource assignments, actionable checklists, and 11-category budget allocations capped by `totalBudget`. |
| **Devil's Advocate** | Independent Auditor | Audits the complete plan alongside deterministic backend checks. Flags schedule overlaps, budget breaches, capacity mismatches, and operational risks; routes corrections back up to 3 cycles. |

### Deterministic Guardrails

- **Task Graph Integrity**: DFS cycle detection and dependency existence verification (`validateTaskGraph`).
- **Exclusive-Resource Scheduling**: Exact minute-level overlap detection across activities sharing exclusive resources (`validateSchedule`).
- **Financial Ceiling Enforcement**: Server-side summation across all 11 categories (`Venue`, `Catering`, `Decoration`, `Sound and lighting`, `Photography`, `Marketing`, `Transportation`, `Staff`, `Equipment`, `Miscellaneous`, `Emergency reserve`) with explicit provenance (`user_provided`, `verified_external`, `ai_estimate`).
- **Non-Bypassable Verification**: Even if an LLM auditor outputs `approved`, the backend overrides the verdict to `changes_requested` if deterministic checks fail. Plans exceeding 3 correction cycles are marked `requires_manual_review`.

---

## Core Modules

- **Live Agent Control Center**: Interactive React Flow (`@xyflow/react`) orchestration graph with real-time Socket.IO room updates, cycle counters, backward correction arcs, and expandable execution logs.
- **Intelligent Scheduling Engine**: FullCalendar (`dayGrid`, `timeGrid`, `listWeek`) timeline with preparation tasks, activity editing, and deterministic conflict revalidation.
- **Dynamic Budget Optimizer**: Recharts analytics, actual expense logging, and approval-gated rebalancing proposals when allocations exceed target budgets.
- **What-If Simulation Lab**: Isolated scenario modeling (guest surges, budget cuts, venue changes) with side-by-side deltas and explicit **Approve & Apply** promotion.
- **Event Venue Digital Twin**: React Three Fiber 3D venue preview and 2D SVG floor-plan editor with **drag-and-drop element placement and repositioning**, snap-to-grid (`0.5m`), keyboard arrow nudging, and planning-level crowd density and pathway blockage alerts.
- **Predictive Risk & Weather Contingency**: 5×5 probability/impact risk matrix populated by Devil's Advocate audits plus live Open-Meteo geocoding and weather forecasts (with explicit unavailable states when offline or outside forecast horizons).
- **Guest Management & QR Check-In**: Guest directory, dietary/accessibility tracking, unique QR invitation passes (`qrcode.react`), and backend check-in validation preventing duplicate entries.
- **Vendor Intelligence & Reporting**: Manual vendor quote comparison, 10-section `jsPDF` verification report export, CSV exports (formula-injection sanitized), and post-event planned-vs-actual analytics.
- **Platform Admin Console**: Role-protected administrative overview of registered users, event counts, and agent execution telemetry.

---

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack Query, React Hook Form, Zod v4, Recharts, React Flow, FullCalendar, React Three Fiber + Drei, jsPDF, `qrcode.react`, Socket.IO Client.
- **Backend**: Node.js, Express, TypeScript, MongoDB, Mongoose 9, Socket.IO, JWT (`HS256` + `RevokedToken` revocation), `bcryptjs`, Zod v4, Helmet, `express-rate-limit`.
- **AI & External Services**: Groq Chat Completions API, Open-Meteo API.
- **Testing & Quality**: Vitest, Supertest, `mongodb-memory-server`, React Testing Library, `axe-core`, ESLint, Prettier.

---

## Repository Structure

```text
ThreeShots/
├── assets/                  # Branding and documentation media
├── backend/
│   ├── src/
│   │   ├── agents/          # Mastermind, Workhorse, Devil's Advocate & Groq client
│   │   ├── config/          # Environment validation (Zod) & MongoDB connection
│   │   ├── middleware/      # JWT auth, RBAC, event ownership, sanitization, rate limiting
│   │   ├── models/          # Mongoose schemas & indexes (12 collections incl. RevokedToken)
│   │   ├── orchestration/   # Deterministic validators & 3-cycle orchestration engine
│   │   ├── routes/          # REST API endpoints (auth, dashboard, events, workspace, admin)
│   │   ├── scripts/         # Database seed script (Demo Admin & Demo Organizer)
│   │   ├── services/        # Auth service & Open-Meteo weather contingency service
│   │   ├── sockets/         # Authenticated Socket.IO event rooms
│   │   ├── utils/           # Redacting logger & activity logger
│   │   └── validators/      # Zod request & structured AI output schemas
│   └── tests/               # Integration, security, and orchestration test suites
└── frontend/
    ├── public/              # Static assets including ts_logo.png
    └── src/
        ├── components/      # Shared UI primitives (BrandLogo, Modal, StatusBadge) & guards
        ├── features/        # 11 Event Workspace tab modules + Digital Twin geometry utils
        ├── hooks/           # Authentication context, session hook, and debounce hook
        ├── layouts/         # Responsive collapsible operations shell
        ├── pages/           # Landing, Auth, Dashboard, Create Event, Workspace, Admin
        ├── services/        # Typed API client & Socket.IO singleton
        ├── types/           # TypeScript domain interfaces
        └── utils/           # Currency, date, and sanitized CSV/PDF export helpers
```

---

## Getting Started

### 1. Prerequisites

- **Node.js** 20+ and **npm**
- **MongoDB** (local instance or MongoDB Atlas connection string)
- **Groq API Key** (for live multi-agent orchestration)

### 2. Environment Setup

Create `backend/.env` from `backend/.env.example`:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/threeshots
JWT_SECRET=replace_with_a_strong_64_char_secret_key_for_development
GROQ_API_KEY=your_groq_api_key_here
GROQ_PLANNING_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b
FRONTEND_URL=http://localhost:5173
NODE_ENV=development
ENABLE_DEMO_LOGIN=true
DEMO_ADMIN_PASSWORD=DemoAdmin@2026!
DEMO_ORGANIZER_PASSWORD=DemoOrganizer@2026!
```

Create `frontend/.env` (optional for custom API origin):

```env
VITE_API_URL=http://localhost:5000
```

### 3. Install, Seed & Run Locally

```bash
# Install dependencies
cd backend && npm install
cd ../frontend && npm install

# Seed demo accounts & sample event data (from backend/)
cd ../backend
npm run seed

# Start backend dev server (http://localhost:5000)
npm run dev

# In a second terminal, start frontend dev server (http://localhost:5173)
cd frontend
npm run dev
```

#### Seeded Local Development Demo Accounts

When `ENABLE_DEMO_LOGIN=true` (default in non-production), the **Quick Login** buttons on `/login` authenticate via `POST /api/auth/demo-login` or standard `POST /api/auth/login` with:

- **Demo Admin**: `admin@threeshots.demo` / `DemoAdmin@2026!`
- **Demo Event Organizer**: `organizer@threeshots.demo` / `DemoOrganizer@2026!`

---

## Docker & Production Deployment

ThreeShots ships with multi-stage production Dockerfiles (`backend/Dockerfile`, `frontend/Dockerfile`), Nginx reverse-proxy configuration (`frontend/nginx.conf` for `/api/` and `/socket.io/` WebSockets), and `docker-compose.yml` (`mongodb`, `backend`, `frontend`).

```bash
# 1. Create Docker env file from template and set a strong >=32-char JWT_SECRET + Groq keys
cp .env.docker.example .env.docker

# 2. Build and start MongoDB, Backend API, and Nginx Frontend (http://localhost:8080)
docker compose --env-file .env.docker up -d --build

# 3. Optional: seed demo accounts in the running backend container (requires ENABLE_DEMO_LOGIN=true)
docker compose exec backend node dist/scripts/seed.js
```

---

## Verification & Testing

```bash
# Backend checks (format, lint, typecheck, build, integration & coverage tests)
cd backend
npm run format:check
npm run lint
npm run typecheck
npm run build
npm run test:coverage

# Frontend checks (format, lint, typecheck, production bundle, RTL + axe-core tests)
cd frontend
npm run format:check
npm run lint
npm run typecheck
npm run build
npm run test:coverage
```

---

## API Overview

| Group | Endpoints |
| :--- | :--- |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/demo-login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| **Dashboard** | `GET /api/dashboard/overview`, `GET /api/dashboard/activity` |
| **Events** | `POST /api/events`, `GET /api/events`, `GET /api/events/:id`, `PATCH /api/events/:id`, `DELETE /api/events/:id` |
| **Orchestration** | `POST /api/events/:id/plan`, `GET /api/events/:id/agents`, `GET /api/events/:id/executions`, `GET /api/events/:id/verification` |
| **Schedule** | `GET /api/events/:id/schedule`, `PATCH /api/events/:id/schedule`, `PATCH /api/events/:id/checklist/:stepId`, `POST /api/events/:id/schedule/validate` |
| **Budget** | `GET /api/events/:id/budget`, `PATCH /api/events/:id/budget`, `POST /api/events/:id/budget/optimize`, `POST /api/events/:id/expenses` |
| **Tasks & Risks** | `GET/POST /api/events/:id/tasks`, `PATCH /api/events/:id/tasks/:taskId`, `GET /api/events/:id/risks`, `PATCH /api/events/:id/risks/:riskId`, `GET /api/events/:id/weather` |
| **Simulations** | `POST /api/events/:id/simulations`, `GET /api/events/:id/simulations`, `GET /api/events/:id/simulations/:simulationId`, `POST /api/events/:id/simulations/:simulationId/apply` |
| **Vendors & Guests** | `GET/POST /api/events/:id/vendors`, `PATCH/DELETE /api/events/:id/vendors/:vendorId`, `GET/POST /api/events/:id/guests`, `POST /api/events/:id/guests/check-in` |
| **Reports** | `GET /api/events/:id/reports`, `POST /api/events/:id/reports/generate`, `POST /api/events/:id/post-event` |
| **Admin** | `GET /api/admin/overview`, `PATCH /api/admin/users/:userId/role` |
