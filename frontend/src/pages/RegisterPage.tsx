import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Cpu, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../services/api';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await register(name, email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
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
          <h1 className="text-lg font-semibold tracking-tight">Create organizer account</h1>
          <p className="mt-1 text-xs text-[#9299A4]">
            Start planning and verifying events with the three-agent system.
          </p>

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
              <label htmlFor="reg-name" className="mb-1.5 block text-xs font-medium text-[#9299A4]">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2 text-xs text-[#F5F5F5] focus:border-[#8AA4FF]"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="mb-1.5 block text-xs font-medium text-[#9299A4]"
              >
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@company.com"
                className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2 text-xs text-[#F5F5F5] focus:border-[#8AA4FF]"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="mb-1.5 block text-xs font-medium text-[#9299A4]"
              >
                Password (min 8 chars)
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2 pr-9 text-xs text-[#F5F5F5] focus:border-[#8AA4FF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-2 text-[#8D96A5] hover:text-[#F5F5F5]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded bg-[#8AA4FF] py-2 text-xs font-semibold text-[#08090B] hover:bg-[#9FB4FF] disabled:opacity-60"
            >
              {submitting ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <div className="mt-5 text-center text-xs text-[#9299A4]">
            Already have an account?{' '}
            <Link to="/login" className="text-[#8AA4FF] hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
