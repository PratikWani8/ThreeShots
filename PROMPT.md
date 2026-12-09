# MASTER AI DEVELOPMENT PROMPT — ThreeShots

## Project Identity

**Project Name:** ThreeShots

**Product Category:** AI Multi-Agent Event Intelligence & Management Platform

**Tagline:** Three Agents. One Perfectly Planned Event.

**Core Concept:** Build an intelligent event management platform where three specialized AI agents collaborate to plan, execute, validate and optimize events.

The platform must go beyond a simple AI chatbot. It must implement genuine multi-agent orchestration with separate agent responsibilities, structured communication, task execution, independent validation, feedback loops and automatic corrections.

The project should be suitable for a competitive AI hackathon demonstration and should have the quality of a professional SaaS product.

---

# 1. CRITICAL DEVELOPMENT INSTRUCTIONS

Before writing code:

1. Inspect the existing repository and understand its structure.
2. Identify existing frontend, backend, AI services, configurations and dependencies.
3. Preserve working functionality.
4. Do not unnecessarily recreate or replace existing components.
5. Do not introduce duplicate files or redundant services.
6. Create a clear implementation plan before development.
7. Build the actual working application, not just a UI prototype.
8. Connect every frontend feature to its real backend functionality.
9. Use real database persistence.
10. Never substitute mock data for actual functionality.
11. Do not hardcode dashboard statistics, agent results, event information or progress values.
12. Implement meaningful error handling and loading states.
13. Make the application responsive.
14. Do not expose API keys, credentials or secrets in frontend code.
15. Test all major user workflows before declaring development complete.

Do not stop after creating the landing page or dashboard. Implement the complete application.

---

# 2. PRODUCT OBJECTIVE

The application should allow users to enter:

- Event name
- Event category
- Event date
- Event duration
- Event location
- Estimated number of guests
- Total available budget
- Event description
- Event requirements
- Preferred event style
- Additional constraints

Three AI agents then collaborate:

### Agent 1: Mastermind — Strategic Planner

Responsible for understanding requirements, creating a task breakdown, assigning priorities, determining dependencies and establishing the execution strategy.

### Agent 2: Workhorse — Execution Specialist

Responsible for generating the event schedule, budget distribution, resource requirements, task checklist and practical execution instructions.

### Agent 3: Devil's Advocate — Independent Auditor

Responsible for reviewing the outputs, identifying errors, detecting conflicts, challenging assumptions, checking budget constraints and sending failed work back for correction.

The system must produce:

- Complete event schedule
- Detailed budget breakdown
- Task execution checklist
- Resource allocation plan
- Risk assessment
- Contingency plans
- Verified event report

The final result must be practical, internally consistent and constrained by the user's input.

---

# 3. TECHNOLOGY STACK

Use the following stack unless an existing repository already has an equivalent working implementation.

## Frontend
- React
- Vite
- TypeScript
- Tailwind CSS
- Framer Motion
- Lucide React
- Recharts
- React Router
- TanStack Query
- React Hook Form
- Zod

## Backend
- Node.js
- Express.js
- TypeScript
- MongoDB
- Mongoose
- JWT authentication
- bcrypt
- Socket.IO

## AI Service
- Groq API
- Structured LLM responses
- Independent system prompts for each agent
- Server-side agent orchestration
- Zod schema validation
- Controlled retry and correction loops

Use a suitable currently available Groq model configured through environment variables.

Do not hardcode model names throughout the application.

## Additional Libraries
- FullCalendar for scheduling
- jsPDF or an equivalent PDF generation library
- date-fns for date calculations
- React Flow for agent workflow visualization
- Recharts for analytics

Do not add unnecessary dependencies.

---

# 4. VISUAL DESIGN SYSTEM — VERY IMPORTANT

The application must have a premium dark-black interface.

The design must NOT look like generic AI-generated SaaS templates.

Avoid:
- Excessive gradients.
- Purple and blue gradient backgrounds everywhere.
- Glowing borders on every card.
- Excessive glassmorphism.
- Unnecessary floating orbs.
- Random decorative illustrations.
- Oversized headings on every page.
- Excessive rounded cards.
- Repeated identical dashboard cards.
- Fake AI chat interfaces.
- Unnecessary animations.
- Fake statistics.
- Generic AI robot illustrations.

## Design direction

Take inspiration from:
- Linear's information hierarchy.
- Vercel's minimalism.
- Raycast's command interface.
- Professional enterprise operations software.

## Color palette

Application background: #08090B

Sidebar: #0D0F12

Primary card: #13161B

Secondary surface: #191D23

Border: #252A32

Primary text: #F5F5F5

Secondary text: #9299A4

Muted text: #666E7A

Primary accent: #8AA4FF

Success: #55C995

Warning: #E6B85C

Danger: #EF7777

## Typography

Use Geist or Inter.

Typography should be restrained, professional and consistent.

## Layout

- Fixed collapsible sidebar on desktop.
- Top navigation with breadcrumbs.
- Main content with comfortable spacing.
- Dense but readable data tables.
- Minimal shadows.
- Subtle borders.
- Small status indicators.
- Consistent iconography.
- Responsive mobile navigation.

## Animation

Use Framer Motion sparingly.

Animate:
- Page transitions.
- Agent status changes.
- Workflow connections.
- Modal transitions.
- Progress updates.
- Expandable sections.

Animations must never delay actual functionality.

---

# 5. QUICK LOGIN AND AUTHENTICATION

Implement a complete authentication system.

## Login page

Include:
- Email.
- Password.
- Show/hide password.
- Remember session.
- Forgot password.
- Login button.
- Registration link.

## Quick Login

This is mandatory.

Add a clearly visible Quick Login section on the login page.

Provide:

1. Demo Admin
2. Demo Event Organizer

Each button should authenticate using dedicated demo credentials through the actual backend authentication endpoint.

Demo Admin:
- Access to administrative dashboard.
- Can inspect platform-level analytics.
- Can inspect registered users and events.
- Can inspect system-level agent activity.

Demo Organizer:
- Access to event creation.
- Access to event planning.
- Access to AI agents.
- Access to budget and scheduling.
- Access to reports.

Quick Login must not bypass authentication.

Implement the following securely:

- Seed demo accounts using a backend seed script.
- Hash demo passwords using bcrypt.
- Authenticate demo accounts through the normal login API.
- Generate valid JWT tokens.
- Enforce role-based access control.
- Never expose actual demo passwords in production API responses.
- Never use a hardcoded admin token.
- Do not allow demo accounts to access other users' private events.
- Clearly label demo accounts as demonstration accounts.

For local development, provide convenient seeded credentials in the README and development environment instructions.

Implement proper session expiration and logout.

---

# 6. APPLICATION PAGES

Build the following pages.

## 6.1 Landing Page

Create a premium marketing landing page.

Sections:

1. Navigation.
2. Hero section.
3. Three-agent introduction.
4. How the orchestration works.
5. Platform capabilities.
6. Event planning workflow.
7. Feature showcase.
8. CTA.
9. Footer.

Hero heading:

"Your event deserves more than a checklist."

Supporting text:

"Three intelligent agents collaborate to plan, execute and verify every detail of your event."

Primary CTA: Start Planning

Secondary CTA: Explore the Agents

Use a clean typographic design, subtle motion and carefully chosen product screenshots or original interface visuals.

Do not make the landing page excessively decorative.

## 6.2 Dashboard

Create a functional event operations dashboard.

Include:

- Welcome section.
- Total events.
- Upcoming events.
- Completed events.
- Pending tasks.
- Overall budget utilization.
- Upcoming deadlines.
- Recent activity.
- Agent system status.
- Recent events table.
- Create event button.

Every statistic must come from the backend.

Provide useful empty states for new accounts.

## 6.3 Create Event

Create a structured multi-step event creation workflow.

Step 1: Basic Information
- Event name.
- Event category.
- Event date.
- Start and end time.
- Event location.

Step 2: Event Requirements
- Guest count.
- Event description.
- Activities.
- Catering requirements.
- Venue requirements.
- Equipment requirements.
- Special requirements.

Step 3: Budget
- Total budget.
- Currency.
- Budget priorities.
- Emergency reserve preference.

Step 4: Review
- Display all entered information.
- Allow editing.
- Submit for AI planning.

Support:
- College festivals.
- Workshops.
- Conferences.
- Birthdays.
- Weddings.
- Corporate events.
- Concerts.
- Community events.
- Custom events.

The form must validate all important inputs.

## 6.4 Event Workspace

This is the main event management page.

Include tabs:

- Overview.
- AI Planning.
- Schedule.
- Budget.
- Tasks.
- Guests.
- Vendors.
- Risk Analysis.
- Simulation.
- Reports.

All tabs must be connected to the selected event.

---

# 7. MULTI-AGENT AI ORCHESTRATION

This is the most important part of the entire project.

Do not implement three agents as three separate chatbot screens.

Implement a coordinated orchestration engine.

## 7.1 Mastermind Agent

System identity:

"You are Mastermind, the strategic event planning agent. Your responsibility is to understand the user's event requirements and produce a complete, dependency-aware task execution strategy."

Responsibilities:

- Analyze event requirements.
- Break the event into tasks.
- Determine task priorities.
- Assign task ownership.
- Establish task dependencies.
- Estimate task durations.
- Identify missing information.
- Create the planning structure.

Output must be structured JSON.

Each task should contain:

- Task ID.
- Task name.
- Description.
- Priority.
- Assigned role.
- Estimated duration.
- Deadline.
- Dependencies.
- Required resources.
- Completion criteria.

## 7.2 Workhorse Agent

System identity:

"You are Workhorse, the execution specialist. Convert Mastermind's strategic plan into concrete event deliverables. Produce realistic schedules, cost allocations, resource estimates and execution checklists."

Responsibilities:

- Generate event schedule.
- Allocate budget.
- Estimate expenses.
- Generate preparation timeline.
- Calculate resource requirements.
- Create actionable checklists.
- Recommend cost optimizations.

Budget allocation must never exceed the available budget.

Do not silently invent vendor quotes or market prices.

Clearly distinguish between:
- User-provided prices.
- Verified external prices.
- AI-generated estimates.

## 7.3 Devil's Advocate Agent

System identity:

"You are Devil's Advocate, an independent event planning auditor. Your responsibility is to critically examine the work produced by other agents. Never approve a plan simply because another agent produced it."

Responsibilities:

- Detect schedule conflicts.
- Check task dependencies.
- Validate event timing.
- Verify budget totals.
- Identify unrealistic estimates.
- Detect missing tasks.
- Check resource requirements.
- Identify safety and operational risks.
- Recommend corrections.

Produce:

- Validation status.
- Severity.
- Issue description.
- Affected tasks.
- Recommended correction.
- Responsible agent.
- Revalidation requirements.

The auditor must independently calculate important numerical constraints instead of blindly trusting the LLM's conclusions.

---

# 8. AGENT ORCHESTRATION ENGINE

Implement the following lifecycle:

1. User submits event.
2. Backend creates an event record.
3. Mastermind analyzes requirements.
4. Mastermind generates task breakdown.
5. Backend validates the generated structure.
6. Workhorse receives the approved task structure.
7. Workhorse generates the schedule, budget and checklist.
8. Backend performs deterministic calculations.
9. Devil's Advocate receives the complete plan.
10. Devil's Advocate audits the plan.
11. If issues exist, relevant sections return to Workhorse or Mastermind.
12. Corrected output is generated.
13. Devil's Advocate performs another review.
14. Final plan becomes verified only after all required checks pass.

## Correction loop

Implement a maximum of 3 correction cycles by default.

Prevent infinite agent loops.

Store every agent execution.

Store:
- Agent identity.
- Input.
- Output.
- Execution timestamp.
- Execution status.
- Validation findings.
- Retry count.
- Parent execution ID.

If validation cannot pass within the configured retry limit, mark the plan as requiring manual review.

Never falsely label an unverified plan as verified.

## Agent communication

Use structured JSON messages.

Avoid passing long, unnecessary conversation histories between agents.

Each agent should receive only the relevant context.

Implement timeouts and controlled retries.

---

# 9. LIVE AGENT CONTROL CENTER

Create a dedicated Agent Control Center.

This should be one of the most visually impressive parts of the application.

Display three agents in an interactive workflow.

Mastermind → Workhorse → Devil's Advocate

Use React Flow to display the actual orchestration process.

Show:
- Agent status.
- Current task.
- Execution duration.
- Input summary.
- Output summary.
- Validation feedback.
- Agent handoffs.
- Retry cycles.
- Completed stages.

Status options:

- Idle.
- Thinking.
- Executing.
- Reviewing.
- Waiting.
- Completed.
- Failed.

Use Socket.IO to update statuses in real time.

When an agent detects an issue, visually show the task returning to the appropriate agent.

Provide an expandable agent activity log.

Include a detailed execution timeline.

Do not fabricate agent activity. All statuses must reflect actual backend execution records.

---

# 10. INTELLIGENT SCHEDULING ENGINE

Generate an interactive event timeline.

Features:

- Daily event schedule.
- Preparation schedule.
- Activity duration.
- Start and end times.
- Task dependencies.
- Responsible persons or roles.
- Priority indicators.
- Conflict detection.
- Schedule editing.

Use FullCalendar or a suitable calendar component.

Implement deterministic time-conflict detection.

Two activities that require the same exclusive resource cannot overlap.

Allow the organizer to edit a schedule and trigger revalidation.

---

# 11. DYNAMIC BUDGET OPTIMIZER

Build a dedicated financial planning module.

Features:

- Total budget.
- Allocated budget.
- Estimated expenses.
- Actual expenses.
- Remaining budget.
- Category breakdown.
- Emergency reserve.
- Budget utilization charts.
- Cost comparison.
- Expense tracking.

Categories:

- Venue.
- Catering.
- Decoration.
- Sound and lighting.
- Photography.
- Marketing.
- Transportation.
- Staff.
- Equipment.
- Miscellaneous.
- Emergency reserve.

Implement budget optimization.

When an allocation exceeds the budget:
1. Identify the overspending category.
2. Evaluate flexible categories.
3. Propose alternatives.
4. Send the revised allocation for validation.
5. Require approval before committing material changes.

All budget calculations must use backend validation.

Support INR as the default currency and other currencies where practical.

---

# 12. WHAT-IF SIMULATION LAB

Create a dedicated simulation workspace.

Users can modify event conditions without changing the original event.

Simulation inputs:

- Guest count.
- Total budget.
- Event date.
- Event duration.
- Venue availability.
- Catering costs.
- Resource availability.

Example scenarios:

Scenario A:
Original: 300 guests, ₹50,000.

New: 500 guests, ₹50,000.

Scenario B:
Original: ₹1,00,000.

New: ₹80,000.

Scenario C:
Original outdoor venue unavailable.

New requirement: Find a feasible indoor alternative.

For every scenario:

1. Create an isolated simulation.
2. Pass changed constraints to the agents.
3. Regenerate the affected outputs.
4. Audit the revised plan.
5. Display the differences.
6. Show budget and feasibility changes.
7. Let users compare scenarios.
8. Allow users to approve a scenario and apply it to the original event.

Do not modify the original event until the user approves.

---

# 13. EVENT DIGITAL TWIN

Implement a simulation-first virtual event environment.

The purpose is to let organizers preview the event layout.

Use React Three Fiber and Drei if a 3D implementation is practical.

Include:

- Venue floor representation.
- Stage.
- Seating sections.
- Entrance and exit points.
- Food counters.
- Emergency exits.
- Equipment zones.
- Guest capacity indicators.

Allow organizers to add, move and remove basic venue elements.

Provide a 2D floor-plan fallback.

Implement estimated crowd density visualization based on seating and venue capacity.

Display potential bottlenecks and blocked pathways.

This is a planning simulation, not a real-world crowd prediction system. Clearly label estimates and assumptions.

---

# 14. PREDICTIVE RISK INTELLIGENCE

Create a Risk Center.

Risk categories:

- Financial.
- Scheduling.
- Vendor.
- Weather.
- Guest experience.
- Logistics.
- Safety.
- Resource availability.

Each risk must have:

- Risk title.
- Description.
- Probability.
- Impact.
- Severity.
- Affected tasks.
- Suggested mitigation.
- Contingency action.
- Resolution status.

Create a risk matrix.

Allow users to filter by severity and status.

Use the Devil's Advocate findings as the primary source for audit-generated risks.

Use external weather information only when a real weather provider is configured.

Never present AI assumptions as confirmed facts.

---

# 15. VENDOR INTELLIGENCE

Create a vendor management module.

Vendor categories:

- Venues.
- Catering.
- Decorators.
- Photographers.
- Sound and lighting.
- Transportation.
- Equipment rentals.

Features:

- Vendor profiles.
- Service categories.
- Contact details.
- Quoted prices.
- Availability status.
- Notes.
- Comparison.
- Selection status.

Allow users to manually add vendor quotes.

If external vendor discovery is implemented, use a real supported provider or verified source.

Never invent vendor availability, contact information or quotations.

Do not simulate actual bookings or payments.

---

# 16. GUEST MANAGEMENT

Implement:

- Guest database.
- Guest groups.
- Invitations.
- RSVP tracking.
- Attendance tracking.
- Dietary requirements.
- Accessibility requirements.
- QR invitation generation.
- QR check-in.

Generate unique invitation identifiers.

QR check-in must validate invitations on the backend.

Prevent duplicate check-ins.

Protect guest personal information.

---

# 17. WEATHER CONTINGENCY PLANNING

For outdoor events:

- Retrieve forecast data from a real weather API.
- Show forecast availability and retrieval time.
- Identify weather-related risks.
- Recommend backup arrangements.
- Suggest indoor alternatives.

If weather information is unavailable, clearly state that it is unavailable instead of generating a fake forecast.

---

# 18. EVENT REPORT GENERATOR

Generate downloadable PDF reports.

The report should include:

1. Event overview.
2. Event requirements.
3. Final schedule.
4. Budget allocation.
5. Task checklist.
6. Resource requirements.
7. Risk analysis.
8. Contingency plans.
9. Agent execution summary.
10. Verification results.

Use professional report formatting.

Include event name, generation date and verification status.

Support CSV export for financial data and task lists.

---

# 19. POST-EVENT ANALYTICS

After an event, allow organizers to enter:

- Actual attendance.
- Actual expenses.
- Completed tasks.
- Delays.
- Vendor performance notes.
- Guest feedback.
- Incidents.
- Overall event rating.

Generate an after-event report.

Compare:
- Planned versus actual budget.
- Estimated versus actual attendance.
- Planned versus actual timings.
- Expected versus actual resource consumption.

Use these records to produce useful recommendations for future events.

Do not claim to learn or train a persistent AI model from user feedback unless that functionality is genuinely implemented.

---

# 20. DATABASE DESIGN

Create proper MongoDB models with validation and indexes.

Recommended collections:

### User
- name
- email
- password
- role
- profileImage
- createdAt

### Event
- ownerId
- name
- category
- description
- date
- startTime
- endTime
- location
- guestCount
- budget
- currency
- requirements
- status
- verificationStatus

### AgentExecution
- eventId
- agentType
- input
- output
- status
- duration
- retryCount
- parentExecutionId
- createdAt

### Task
- eventId
- title
- description
- priority
- assignedRole
- status
- deadline
- dependencies
- resources

### Schedule
- eventId
- activities
- startTime
- endTime
- duration
- resourceRequirements

### Budget
- eventId
- totalBudget
- allocatedBudget
- actualExpenses
- categories
- emergencyReserve

### Risk
- eventId
- title
- category
- probability
- impact
- severity
- mitigation
- status

### Vendor
- eventId
- name
- category
- contact
- quote
- availability
- notes

### Guest
- eventId
- name
- email
- group
- rsvpStatus
- dietaryRequirements
- invitationId
- checkInStatus

### Simulation
- eventId
- originalConstraints
- modifiedConstraints
- generatedPlan
- comparison
- status

### ActivityLog
- eventId
- actor
- action
- details
- timestamp

Add ownership validation, indexes, appropriate references and pagination.

---

# 21. BACKEND API DESIGN

Implement RESTful endpoints.

Authentication:

POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET /api/auth/me

Dashboard:

GET /api/dashboard/overview
GET /api/dashboard/activity

Events:

POST /api/events
GET /api/events
GET /api/events/:id
PATCH /api/events/:id
DELETE /api/events/:id

AI Orchestration:

POST /api/events/:id/plan
GET /api/events/:id/agents
GET /api/events/:id/executions
GET /api/events/:id/verification

Scheduling:

GET /api/events/:id/schedule
PATCH /api/events/:id/schedule
POST /api/events/:id/schedule/validate

Budget:

GET /api/events/:id/budget
PATCH /api/events/:id/budget
POST /api/events/:id/budget/optimize
POST /api/events/:id/expenses

Tasks:

GET /api/events/:id/tasks
POST /api/events/:id/tasks
PATCH /api/events/:id/tasks/:taskId

Simulation:

POST /api/events/:id/simulations
GET /api/events/:id/simulations
GET /api/events/:id/simulations/:simulationId
POST /api/events/:id/simulations/:simulationId/apply

Risks:

GET /api/events/:id/risks
PATCH /api/events/:id/risks/:riskId

Guests:

GET /api/events/:id/guests
POST /api/events/:id/guests
POST /api/events/:id/guests/check-in

Reports:

GET /api/events/:id/reports
POST /api/events/:id/reports/generate

Implement request validation, error handling, authorization and rate limiting.

All event-specific routes must verify that the authenticated user has permission to access the requested event.

---

# 22. REAL-TIME FUNCTIONALITY

Use Socket.IO.

Real-time events should include:

agent:started
agent:thinking
agent:completed
agent:failed
agent:review
agent:correction
plan:updated
task:updated
budget:updated
risk:created
simulation:completed

Authenticate Socket.IO connections.

Use event-specific rooms and enforce ownership checks before allowing subscriptions.

Persist important activity records so the UI can recover after a refresh.

---

# 23. ADMIN DASHBOARD

Create an administrative interface.

Include:

- Total registered users.
- Total events.
- Active planning executions.
- Completed planning executions.
- Failed executions.
- Agent execution analytics.
- Recent platform activity.
- User management.

Use actual aggregated database data.

Admin-only operations must be protected on the backend.

---

# 24. SECURITY AND RELIABILITY

Implement:

- Password hashing.
- JWT authentication.
- Role-based authorization.
- Event ownership checks.
- Input validation.
- Rate limiting.
- Secure HTTP headers.
- CORS configuration.
- Environment variable validation.
- API error handling.
- Secure logging.
- Protection against prompt injection.
- Structured AI output validation.
- Agent execution timeouts.
- Maximum retry limits.
- Database indexes.
- Safe PDF generation.

Treat user-generated event descriptions and vendor information as untrusted data.

Do not let user content override agent system instructions.

Do not allow AI agents to execute arbitrary shell commands, database queries or unrestricted external actions.

Require explicit human approval for consequential actions.

---

# 25. TESTING REQUIREMENTS

Create meaningful tests.

Authentication:
- Successful login.
- Invalid credentials.
- Quick Login.
- Unauthorized access.
- Role restrictions.

Events:
- Create event.
- Update event.
- Delete event.
- Ownership validation.

Agent system:
- Mastermind generates valid tasks.
- Workhorse generates a valid schedule.
- Budget totals are validated.
- Devil's Advocate detects conflicts.
- Correction cycle executes.
- Maximum retry limit is respected.
- Failed validation never receives verified status.

Scheduling:
- Overlapping exclusive-resource activities are detected.
- Valid schedules pass.

Budget:
- Budget cannot silently exceed the total.
- Allocation totals are accurate.

Simulation:
- Original event remains unchanged before approval.
- Approved scenario updates the event.

Guests:
- QR validation.
- Duplicate check-in prevention.

Also test the complete end-to-end workflow.

Do not simply write tests that always pass through mocked success responses.

---

# 26. ENVIRONMENT VARIABLES

Create appropriate environment examples.

Backend:

PORT=
MONGODB_URI=
JWT_SECRET=
GROQ_API_KEY=
GROQ_MODEL=
FRONTEND_URL=
NODE_ENV=

Frontend:

VITE_API_URL=

Do not commit real secrets.

Include a complete README with setup instructions.

---

# 27. EXPECTED PROJECT STRUCTURE

Organize the repository logically.

Recommended structure:

frontend/
  src/
    components/
    pages/
    layouts/
    features/
    hooks/
    services/
    types/
    utils/

backend/
  src/
    config/
    controllers/
    middleware/
    models/
    routes/
    services/
    agents/
    orchestration/
    validators/
    sockets/
    utils/
    scripts/

Use the existing repository conventions if they are already well structured.

Keep the three agent definitions separate.

Keep deterministic validation separate from LLM generation.

Keep business logic out of React components.

---

# 28. FINAL ACCEPTANCE CRITERIA

The project is not complete until all the following work:

1. User can register and log in.
2. Quick Login works for both demo roles.
3. User can create an event.
4. Mastermind generates a structured task plan.
5. Workhorse produces the schedule and budget.
6. Devil's Advocate independently audits the outputs.
7. Failed work can be corrected and revalidated.
8. Final verification status is accurate.
9. Agent activity appears in real time.
10. User can manage event tasks.
11. User can modify and validate the schedule.
12. User can manage and track expenses.
13. What-if simulation produces a separate alternative plan.
14. User can approve a simulation.
15. Risk analysis is accessible.
16. Guest management and QR check-in work.
17. Reports can be exported.
18. Dashboard data is persisted and accurate.
19. Data access is properly secured.
20. The application works on mobile and desktop.

## FINAL DEVELOPMENT INSTRUCTION

Prioritize working functionality, reliable AI orchestration and polished UX over unnecessary feature quantity.

Build the application incrementally, but complete the entire agreed scope.

Do not display fabricated AI activity, fake verification results, placeholder analytics or simulated success messages.

Every interactive element must have a meaningful action.

The final application should feel like a real commercial event operations platform.

**The Agent Trio is not an AI chatbot. It is a collaborative AI event operations system where planning, execution and independent verification work together.**