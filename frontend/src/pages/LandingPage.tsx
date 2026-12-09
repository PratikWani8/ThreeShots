import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BrainCircuit,
  Wrench,
  ShieldAlert,
  CheckCircle2,
  CalendarClock,
  Wallet,
  GitBranch,
  Box,
  QrCode,
  FileText,
  Cpu,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#08090B] text-[#F5F5F5]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-[#8AA4FF] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#08090B]"
      >
        Skip to main content
      </a>
      {/* 1. Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#252A32] bg-[#08090B]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded border border-[#252A32] bg-[#13161B] text-[#8AA4FF]">
              <Cpu className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight">ThreeShots</span>
          </Link>

          <nav className="hidden items-center gap-6 text-xs text-[#9299A4] md:flex">
            <a href="#agents" className="hover:text-[#F5F5F5]">
              Agents
            </a>
            <a href="#orchestration" className="hover:text-[#F5F5F5]">
              Orchestration
            </a>
            <a href="#capabilities" className="hover:text-[#F5F5F5]">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-[#F5F5F5]">
              Workflow
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded border border-[#8AA4FF]/40 bg-[#8AA4FF]/10 px-3 py-1.5 text-xs font-medium text-[#8AA4FF] hover:bg-[#8AA4FF]/20"
              >
                Open Console
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded border border-[#252A32] px-3 py-1.5 text-xs font-medium text-[#9299A4] hover:border-[#363D48] hover:text-[#F5F5F5]"
                >
                  Sign in
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded bg-[#8AA4FF] px-3 py-1.5 text-xs font-medium text-[#08090B] hover:bg-[#9FB4FF]"
                >
                  Start Planning
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <main id="main-content">
        <section className="border-b border-[#252A32] px-4 py-20 sm:px-6 lg:py-28">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mx-auto max-w-4xl"
          >
            <div className="mb-5 inline-flex items-center gap-2 rounded border border-[#252A32] bg-[#13161B] px-2.5 py-1 text-[11px] text-[#9299A4]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#55C995]" />
              Three Agents. One Perfectly Planned Event.
            </div>

            <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-[#F5F5F5] sm:text-5xl sm:leading-[1.1]">
              Your event deserves more than a checklist.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#9299A4]">
              Three intelligent agents collaborate to plan, execute and verify every detail of your
              event.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={user ? '/events/new' : '/login'}
                className="inline-flex items-center gap-2 rounded bg-[#8AA4FF] px-4 py-2.5 text-xs font-semibold text-[#08090B] hover:bg-[#9FB4FF]"
              >
                Start Planning
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <a
                href="#agents"
                className="inline-flex items-center gap-2 rounded border border-[#252A32] bg-[#13161B] px-4 py-2.5 text-xs font-medium text-[#F5F5F5] hover:bg-[#191D23]"
              >
                Explore the Agents
              </a>
            </div>

            {/* Crisp operational pipeline strip */}
            <div className="mt-14 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-[#252A32] bg-[#252A32] sm:grid-cols-3">
              <div className="bg-[#13161B] p-4">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#8AA4FF]">
                  01 / Strategy
                </div>
                <div className="mt-1 text-sm font-medium">Mastermind</div>
                <div className="mt-1 text-xs text-[#9299A4]">
                  Dependency-aware task graph & priority modeling
                </div>
              </div>
              <div className="bg-[#13161B] p-4">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#55C995]">
                  02 / Execution
                </div>
                <div className="mt-1 text-sm font-medium">Workhorse</div>
                <div className="mt-1 text-xs text-[#9299A4]">
                  Conflict-free schedule, budget ceiling & checklists
                </div>
              </div>
              <div className="bg-[#13161B] p-4">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#E6B85C]">
                  03 / Verification
                </div>
                <div className="mt-1 text-sm font-medium">Devil&apos;s Advocate</div>
                <div className="mt-1 text-xs text-[#9299A4]">
                  Deterministic checks & adversarial correction loops
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* 3. Three-Agent Introduction */}
        <section id="agents" className="border-b border-[#252A32] px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="max-w-xl">
              <div className="text-xs font-mono uppercase tracking-wider text-[#8AA4FF]">
                Specialized Agents
              </div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                Built around separation of duties
              </h2>
              <p className="mt-2 text-sm text-[#9299A4]">
                Instead of a single prompt hallucinating an unchecked itinerary, ThreeShots enforces
                adversarial verification between three distinct roles.
              </p>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              <div className="rounded-md border border-[#252A32] bg-[#13161B] p-5">
                <div className="flex items-center justify-between">
                  <BrainCircuit className="h-5 w-5 text-[#8AA4FF]" />
                  <span className="font-mono text-[11px] text-[#8D96A5]">AGENT 01</span>
                </div>
                <h3 className="mt-4 text-base font-semibold">Mastermind</h3>
                <p className="mt-1 text-xs font-medium text-[#8AA4FF]">Strategic Planner</p>
                <p className="mt-3 text-xs leading-relaxed text-[#9299A4]">
                  Decomposes requirements into an acyclic task graph with clear ownership, resource
                  dependencies, completion criteria, and gap detection.
                </p>
              </div>

              <div className="rounded-md border border-[#252A32] bg-[#13161B] p-5">
                <div className="flex items-center justify-between">
                  <Wrench className="h-5 w-5 text-[#55C995]" />
                  <span className="font-mono text-[11px] text-[#8D96A5]">AGENT 02</span>
                </div>
                <h3 className="mt-4 text-base font-semibold">Workhorse</h3>
                <p className="mt-1 text-xs font-medium text-[#55C995]">Execution Specialist</p>
                <p className="mt-3 text-xs leading-relaxed text-[#9299A4]">
                  Transforms strategy into timed schedules, preparation timelines, and 11-category
                  budget allocations strictly bounded by your financial ceiling.
                </p>
              </div>

              <div className="rounded-md border border-[#252A32] bg-[#13161B] p-5">
                <div className="flex items-center justify-between">
                  <ShieldAlert className="h-5 w-5 text-[#E6B85C]" />
                  <span className="font-mono text-[11px] text-[#8D96A5]">AGENT 03</span>
                </div>
                <h3 className="mt-4 text-base font-semibold">Devil&apos;s Advocate</h3>
                <p className="mt-1 text-xs font-medium text-[#E6B85C]">Independent Auditor</p>
                <p className="mt-3 text-xs leading-relaxed text-[#9299A4]">
                  Combines deterministic math checks with adversarial review to catch resource
                  overlaps, budget breaches, and safety gaps—returning failed work for correction.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. How the Orchestration Works */}
        <section id="orchestration" className="border-b border-[#252A32] px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-[#8AA4FF]">
                  Orchestration Engine
                </div>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                  Bounded correction cycles with deterministic guarantees
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#9299A4]">
                  LLM reasoning alone cannot be trusted with arithmetic or exclusive-resource
                  scheduling. Our server-side engine validates task DAGs, budget totals, and
                  resource time slots before Devil&apos;s Advocate signs off.
                </p>
                <ul className="mt-6 space-y-3 text-xs text-[#9299A4]">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#55C995]" />
                    <span>Structured JSON contracts validated via Zod at every agent handoff</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-[#8AA4FF]" />
                    <span>
                      Up to 3 automatic correction cycles routing failed outputs back to Mastermind
                      or Workhorse
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#E6B85C]" />
                    <span>
                      Unresolved plans after 3 cycles are explicitly flagged for manual review—never
                      falsely verified
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-md border border-[#252A32] bg-[#13161B] p-5 font-mono text-xs">
                <div className="mb-3 flex items-center justify-between border-b border-[#252A32] pb-2 text-[#8D96A5]">
                  <span>ORCHESTRATION TRACE</span>
                  <span>MAX_CYCLES = 3</span>
                </div>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between rounded border border-[#252A32] bg-[#191D23] px-3 py-2">
                    <span className="text-[#8AA4FF]">1. Mastermind → Task DAG</span>
                    <span className="text-[#55C995]">CYCLE CHECK OK</span>
                  </div>
                  <div className="flex items-center justify-between rounded border border-[#252A32] bg-[#191D23] px-3 py-2">
                    <span className="text-[#55C995]">2. Workhorse → Schedule & Budget</span>
                    <span className="text-[#9299A4]">BOUNDED</span>
                  </div>
                  <div className="flex items-center justify-between rounded border border-[#252A32] bg-[#191D23] px-3 py-2">
                    <span className="text-[#F5F5F5]">3. Deterministic Audit</span>
                    <span className="text-[#E6B85C]">RESOURCE + SUM CHECK</span>
                  </div>
                  <div className="flex items-center justify-between rounded border border-[#252A32] bg-[#191D23] px-3 py-2">
                    <span className="text-[#E6B85C]">4. Devil&apos;s Advocate</span>
                    <span className="text-[#55C995]">VERIFIED / RETURN</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Platform Capabilities */}
        <section id="capabilities" className="border-b border-[#252A32] px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="max-w-xl">
              <div className="text-xs font-mono uppercase tracking-wider text-[#8AA4FF]">
                Platform Capabilities
              </div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                End-to-end event operations
              </h2>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: CalendarClock,
                  title: 'Intelligent Scheduling',
                  desc: 'FullCalendar timeline with deterministic exclusive-resource overlap detection and instant revalidation.',
                },
                {
                  icon: Wallet,
                  title: 'Dynamic Budget Optimizer',
                  desc: '11-category allocation tracking, expense logging, and approval-gated rebalancing when budgets tighten.',
                },
                {
                  icon: GitBranch,
                  title: 'What-If Simulation Lab',
                  desc: 'Test guest surges or budget cuts in isolated scenarios and apply approved changes with one click.',
                },
                {
                  icon: Box,
                  title: '3D & 2D Venue Digital Twin',
                  desc: 'Interactive floor planning for stages, seating, food counters, and emergency exits with capacity alerts.',
                },
                {
                  icon: QrCode,
                  title: 'Guest QR Check-In',
                  desc: 'Unique QR invitations, dietary & accessibility tracking, and backend duplicate check-in prevention.',
                },
                {
                  icon: FileText,
                  title: 'Verified Reports & Weather',
                  desc: 'Real-time Open-Meteo outdoor risk checks, jsPDF verification dossiers, and CSV financial exports.',
                },
              ].map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.title}
                    className="rounded-md border border-[#252A32] bg-[#13161B] p-5"
                  >
                    <Icon className="h-4 w-4 text-[#8AA4FF]" />
                    <h3 className="mt-3 text-sm font-semibold">{cap.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#9299A4]">{cap.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 6. Event Planning Workflow */}
        <section id="workflow" className="border-b border-[#252A32] px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="text-xs font-mono uppercase tracking-wider text-[#8AA4FF]">
              Execution Workflow
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              From brief to verified operations in four steps
            </h2>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  step: '01',
                  title: 'Define Constraints',
                  body: 'Enter guest count, date, window, venue, requirements, and budget reserve.',
                },
                {
                  step: '02',
                  title: 'Watch Live Orchestration',
                  body: 'Track Mastermind, Workhorse, and Devil’s Advocate in real time via Socket.IO.',
                },
                {
                  step: '03',
                  title: 'Simulate & Refine',
                  body: 'Run what-if scenarios, inspect the 3D floor twin, and log vendor quotes.',
                },
                {
                  step: '04',
                  title: 'Execute & Review',
                  body: 'Check in guests via QR, track expenses, export PDFs, and capture post-event metrics.',
                },
              ].map((w) => (
                <div key={w.step} className="rounded-md border border-[#252A32] bg-[#13161B] p-4">
                  <div className="font-mono text-xs text-[#8D96A5]">{w.step}</div>
                  <div className="mt-2 text-sm font-medium">{w.title}</div>
                  <p className="mt-1.5 text-xs text-[#9299A4]">{w.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Feature Showcase */}
        <section className="border-b border-[#252A32] px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl rounded-md border border-[#252A32] bg-[#13161B] p-6 sm:p-8">
            <div className="grid gap-6 lg:grid-cols-3">
              <div>
                <div className="text-xs font-mono text-[#55C995]">REAL-TIME TELEMETRY</div>
                <h3 className="mt-2 text-lg font-semibold">Live Agent Control Center</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#9299A4]">
                  Every agent execution is persisted with inputs, outputs, timing, retry counts, and
                  parent execution links—streamed directly to an interactive React Flow graph.
                </p>
              </div>
              <div>
                <div className="text-xs font-mono text-[#8AA4FF]">DETERMINISTIC GUARDRAILS</div>
                <h3 className="mt-2 text-lg font-semibold">Zero Silent Overspends</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#9299A4]">
                  AI-estimated costs are clearly tagged separately from user-provided vendor quotes.
                  Budget ceilings and exclusive resources are verified by deterministic backend
                  logic.
                </p>
              </div>
              <div>
                <div className="text-xs font-mono text-[#E6B85C]">ISOLATED LAB</div>
                <h3 className="mt-2 text-lg font-semibold">Safe Scenario Modeling</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#9299A4]">
                  Explore sudden guest increases or 20% budget cuts without altering your live event
                  until you explicitly approve the simulated plan.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 8. CTA */}
        <section className="px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Ready to run your next event with verified precision?
            </h2>
            <p className="mt-3 text-sm text-[#9299A4]">
              Sign in with a demonstration organizer or admin account, or create your own workspace
              in seconds.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded bg-[#8AA4FF] px-5 py-2.5 text-xs font-semibold text-[#08090B] hover:bg-[#9FB4FF]"
              >
                Launch ThreeShots
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/register"
                className="rounded border border-[#252A32] bg-[#13161B] px-5 py-2.5 text-xs font-medium text-[#F5F5F5] hover:bg-[#191D23]"
              >
                Create Account
              </Link>
            </div>
          </div>
        </section>

        {/* 9. Footer */}
      </main>
      <footer className="border-t border-[#252A32] px-4 py-8 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-xs text-[#8D96A5] sm:flex-row">
          <div className="flex items-center gap-2">
            <Cpu className="h-3.5 w-3.5 text-[#8AA4FF]" />
            <span className="text-[#9299A4]">ThreeShots</span>
            <span>— Three Agents. One Perfectly Planned Event.</span>
          </div>
          <div>AI Multi-Agent Event Intelligence &amp; Management Platform</div>
        </div>
      </footer>
    </div>
  );
}
