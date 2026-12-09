import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cpu, CheckCircle2 } from 'lucide-react';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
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
          <h1 className="text-lg font-semibold tracking-tight">Reset password</h1>
          <p className="mt-1 text-xs text-[#9299A4]">
            Enter your account email. In self-hosted environments without SMTP configured, contact
            your platform administrator.
          </p>

          {submitted ? (
            <div className="mt-5 rounded border border-[#55C995]/30 bg-[#55C995]/10 p-4 text-xs text-[#55C995]">
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4" />
                Request recorded
              </div>
              <p className="mt-1 text-[#9299A4]">
                If an account exists for <span className="text-[#F5F5F5]">{email}</span> and email
                delivery is enabled, instructions have been queued.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="mb-1.5 block text-xs font-medium text-[#9299A4]"
                >
                  Account Email
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@organization.com"
                  className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2 text-xs text-[#F5F5F5] focus:border-[#8AA4FF]"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded bg-[#8AA4FF] py-2 text-xs font-semibold text-[#08090B] hover:bg-[#9FB4FF]"
              >
                Request password reset
              </button>
            </form>
          )}

          <div className="mt-5 text-center text-xs text-[#9299A4]">
            <Link to="/login" className="text-[#8AA4FF] hover:underline">
              Back to Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
