import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Cpu, ShieldCheck, CalendarCheck2, AlertCircle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../services/api';

const DEMO_ADMIN_EMAIL = 'admin@threeshots.demo';
const DEMO_ORGANIZER_EMAIL = 'organizer@threeshots.demo';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [quickLoading, setQuickLoading] = useState<'admin' | 'organizer' | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password, remember);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (role: 'admin' | 'organizer') => {
    setError(null);
    setQuickLoading(role);
    try {
      const demoEmail = role === 'admin' ? DEMO_ADMIN_EMAIL : DEMO_ORGANIZER_EMAIL;
      const demoPass =
        role === 'admin'
          ? import.meta.env.VITE_DEMO_ADMIN_PASSWORD || 'DemoAdmin@2026!'
          : import.meta.env.VITE_DEMO_ORGANIZER_PASSWORD || 'DemoOrganizer@2026!';

      const user = await login(demoEmail, demoPass, true);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? `${err.message}. Ensure backend database is seeded (npm run seed).`
          : 'Quick login failed'
      );
    } finally {
      setQuickLoading(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#08090B] px-4 py-12 text-[#F5F5F5]">
      <div className="mx-auto w-full max-w-md">
        <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm font-semibold">
          <div className="flex h-7 w-7 items-center justify-center rounded border border-[#252A32] bg-[#13161B] text-[#8AA4FF]">
            <Cpu className="h-4 w-4" />
          </div>
          ThreeShots
        </Link>

        <div className="rounded-md border border-[#252A32] bg-[#13161B] p-6">
          <h1 className="text-lg font-semibold tracking-tight">Sign in to workspace</h1>
          <p className="mt-1 text-xs text-[#9299A4]">Access your AI multi-agent event operations.</p>

          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="mt-4 flex items-start gap-2 rounded border border-[#EF7777]/30 bg-[#EF7777]/10 p-3 text-xs text-[#EF7777]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[#9299A4]">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@organization.com"
                className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2 text-xs text-[#F5F5F5] placeholder-[#8D96A5] focus:border-[#8AA4FF]"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-password" className="text-xs font-medium text-[#9299A4]">
                  Password
                </label>
                <Link to="/forgot-password" className="text-[11px] text-[#8AA4FF] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2 pr-9 text-xs text-[#F5F5F5] placeholder-[#8D96A5] focus:border-[#8AA4FF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-2 text-[#8D96A5] hover:text-[#F5F5F5]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#9299A4]">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#252A32] bg-[#08090B]"
              />
              Remember session
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded bg-[#8AA4FF] py-2 text-xs font-semibold text-[#08090B] hover:bg-[#9FB4FF] disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          {/* Mandatory Quick Login Section */}
          <div className="mt-6 border-t border-[#252A32] pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#F5F5F5]">Quick Login</span>
              <span className="rounded bg-[#E6B85C]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#E6B85C]">
                Demonstration Accounts
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#8D96A5]">
              Authenticates through the live JWT login endpoint using seeded demo accounts.
            </p>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={quickLoading !== null}
                onClick={() => handleQuickLogin('organizer')}
                className="flex items-center justify-center gap-2 rounded border border-[#252A32] bg-[#191D23] px-3 py-2 text-xs font-medium text-[#F5F5F5] hover:border-[#8AA4FF]/50 disabled:opacity-60"
              >
                <CalendarCheck2 className="h-3.5 w-3.5 text-[#55C995]" />
                {quickLoading === 'organizer' ? 'Signing in...' : 'Demo Event Organizer'}
              </button>

              <button
                type="button"
                disabled={quickLoading !== null}
                onClick={() => handleQuickLogin('admin')}
                className="flex items-center justify-center gap-2 rounded border border-[#252A32] bg-[#191D23] px-3 py-2 text-xs font-medium text-[#F5F5F5] hover:border-[#8AA4FF]/50 disabled:opacity-60"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#8AA4FF]" />
                {quickLoading === 'admin' ? 'Signing in...' : 'Demo Admin'}
              </button>
            </div>
          </div>

          <div className="mt-5 text-center text-xs text-[#9299A4]">
            Need a personal workspace?{' '}
            <Link to="/register" className="text-[#8AA4FF] hover:underline">
              Create an account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
