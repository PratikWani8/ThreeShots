# ThreeShots

**Three Agents. One Perfectly Planned Event.**

ThreeShots is an AI multi-agent event intelligence and operations platform. Instead of relying on a single-prompt chatbot, ThreeShots orchestrates three specialized agents—**Mastermind**, **Workhorse**, and **Devil's Advocate**—through structured JSON contracts, deterministic backend verification, and bounded correction loops.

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
| **Workhorse** | Execution Specialist | Converts Mastermind's strategy into timed event-day and preparation schedules, exclusive-resource assignments, and 11-category budget allocations capped by `totalBudget`. |
| **Devil's Advocate** | Independent Auditor | Audits the full plan alongside deterministic backend checks. Flags schedule overlaps, budget breaches, capacity mismatches, and operational risks; routes corrections back up to 3 cycles. |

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
- **Event Venue Digital Twin**: React Three Fiber 3D venue preview and 2D floor-plan editor for stages, seating, entrances, exits, emergency exits, food counters, and equipment with planning-level crowd density and pathway alerts.
- **Predictive Risk & Weather Contingency**: 5×5 probability/impact risk matrix populated by Devil's Advocate audits plus live Open-Meteo geocoding and weather forecasts (with explicit unavailable states when offline or outside forecast horizons).
- **Guest Management & QR Check-In**: Guest directory, dietary/accessibility tracking, unique QR invitation passes (`qrcode.react`), and backend check-in validation preventing duplicate entries.
- **Vendor Intelligence & Reporting**: Manual vendor quote comparison, 10-section `jsPDF` verification report export, CSV exports, and post-event planned-vs-actual analytics.
- **Platform Admin Console**: Role-protected administrative overview of registered users, event counts, and agent execution telemetry.

---

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack Query, React Hook Form, Zod, Recharts, React Flow, FullCalendar, React Three Fiber + Drei, jsPDF, `qrcode.react`, Socket.IO Client.
- **Backend**: Node.js, Express, TypeScript, MongoDB, Mongoose, Socket.IO, JWT, `bcryptjs`, Zod, Helmet, `express-rate-limit`.
- **AI & External Services**: Groq Chat Completions API (structured JSON orchestration with `429` rate-limit backoff and reasoning-model handling), Open-Meteo API.
- **Testing**: Vitest, Supertest, `mongodb-memory-server`.

---

## Repository Structure

```text
ThreeShots/
├── backend/
│   ├── src/
│   │   ├── agents/          # Mastermind, Workhorse, Devil's Advocate & Groq client
│   │   ├── config/          # Environment validation (Zod) & MongoDB connection
│   │   ├── middleware/      # JWT auth, RBAC, event ownership, rate limiting, errors
│   │   ├── models/          # Mongoose schemas & indexes (11 collections)
│   │   ├── orchestration/   # Deterministic validators & 3-cycle orchestration engine
│   │   ├── routes/          # REST API endpoints (auth, dashboard, events, admin)
│   │   ├── scripts/         # Database seed script (Demo Admin & Demo Organizer)
│   │   ├── services/        # Open-Meteo weather contingency service
│   │   ├── sockets/         # Authenticated Socket.IO event rooms
│   │   ├── utils/           # Redacting logger & activity logger
│   │   └── validators/      # Zod request & structured AI output schemas
│   └── tests/               # Integration & domain test suite
└── frontend/
    └── src/
        ├── components/      # Shared UI primitives & route guards
        ├── features/        # 11 Event Workspace tab modules
        ├── hooks/           # Authentication context & session hook
        ├── layouts/         # Responsive collapsible operations shell
        ├── pages/           # Landing, Auth, Dashboard, Create Event, Workspace, Admin
        ├── services/        # Typed API client & Socket.IO singleton
        ├── types/           # TypeScript domain interfaces
        └── utils/           # Currency, date, and CSV export helpers
```

---

## Getting Started

### Prerequisites
- **Node.js** 20+
- **MongoDB** (local instance on `mongodb://127.0.0.1:27017` or MongoDB Atlas)
- **Groq API Key** ([console.groq.com](https://console.groq.com))

### 1. Backend Configuration

```bash
cd backend
cp .env.example .env
```

Configure `backend/.env`:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/threeshots
JWT_SECRET=replace_with_a_strong_64_char_secret_key_for_development
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b
FRONTEND_URL=http://localhost:5173
NODE_ENV=development
DEMO_ADMIN_PASSWORD=DemoAdmin@2026!
DEMO_ORGANIZER_PASSWORD=DemoOrganizer@2026!
```

> **Note on `GROQ_MODEL`**: Set `GROQ_MODEL` to an active model enabled on your Groq organization tier (e.g., `openai/gpt-oss-120b` or `openai/gpt-oss-20b`).

Install dependencies, seed demonstration accounts, and start the backend:

```bash
npm install
npm run seed
npm run dev
```

### 2. Frontend Configuration

```bash
cd frontend
cp .env.example .env
```

Ensure `frontend/.env` points to your backend:

```env
VITE_API_URL=http://localhost:5000
```

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Demonstration Accounts

Running `npm run seed` in `backend/` creates two `bcrypt`-hashed demonstration accounts (plus a sample verified conference event for the Demo Organizer):

| Role | Email | Default Local Password | Access Scope |
| :--- | :--- | :--- | :--- |
| **Demo Event Organizer** | `organizer@threeshots.demo` | `DemoOrganizer@2026!` | Event creation, AI orchestration, schedule, budget, simulations, guests, reports |
| **Demo Admin** | `admin@threeshots.demo` | `DemoAdmin@2026!` | Platform-level analytics, user management, system-wide execution telemetry |

The **Quick Login** section on `/login` authenticates through the standard `POST /api/auth/login` endpoint and issues signed JWT tokens.

---

## API Overview

| Group | Endpoints |
| :--- | :--- |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| **Dashboard** | `GET /api/dashboard/overview`, `GET /api/dashboard/activity` |
| **Events** | `POST /api/events`, `GET /api/events`, `GET /api/events/:id`, `PATCH /api/events/:id`, `DELETE /api/events/:id` |
| **Orchestration** | `POST /api/events/:id/plan`, `GET /api/events/:id/agents`, `GET /api/events/:id/executions`, `GET /api/events/:id/verification` |
| **Schedule** | `GET /api/events/:id/schedule`, `PATCH /api/events/:id/schedule`, `POST /api/events/:id/schedule/validate` |
| **Budget** | `GET /api/events/:id/budget`, `PATCH /api/events/:id/budget`, `POST /api/events/:id/budget/optimize`, `POST /api/events/:id/expenses` |
| **Tasks & Risks** | `GET/POST /api/events/:id/tasks`, `PATCH /api/events/:id/tasks/:taskId`, `GET /api/events/:id/risks`, `PATCH /api/events/:id/risks/:riskId`, `GET /api/events/:id/weather` |
| **Simulations** | `POST /api/events/:id/simulations`, `GET /api/events/:id/simulations`, `GET /api/events/:id/simulations/:simulationId`, `POST /api/events/:id/simulations/:simulationId/apply` |
| **Vendors & Guests** | `GET/POST /api/events/:id/vendors`, `PATCH/DELETE /api/events/:id/vendors/:vendorId`, `GET/POST /api/events/:id/guests`, `POST /api/events/:id/guests/check-in` |
| **Reports** | `GET /api/events/:id/reports`, `POST /api/events/:id/reports/generate`, `POST /api/events/:id/post-event` |
| **Admin** | `GET /api/admin/overview`, `PATCH /api/admin/users/:userId/role` |

---

## Testing & Verification

```bash
# Backend typecheck & integration test suite (Vitest + Supertest + mongodb-memory-server)
cd backend
npm run typecheck
npm test

# Frontend typecheck & production build
cd frontend
npm run build
```
