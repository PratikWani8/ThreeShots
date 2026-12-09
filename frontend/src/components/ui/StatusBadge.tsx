import React from 'react';

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

const toneStyles: Record<Tone, { dot: string; text: string; bg: string }> = {
  neutral: { dot: 'bg-[#9299A4]', text: 'text-[#9299A4]', bg: 'bg-[#191D23] border-[#252A32]' },
  accent: {
    dot: 'bg-[#8AA4FF]',
    text: 'text-[#8AA4FF]',
    bg: 'bg-[#8AA4FF]/10 border-[#8AA4FF]/25',
  },
  success: {
    dot: 'bg-[#55C995]',
    text: 'text-[#55C995]',
    bg: 'bg-[#55C995]/10 border-[#55C995]/25',
  },
  warning: {
    dot: 'bg-[#E6B85C]',
    text: 'text-[#E6B85C]',
    bg: 'bg-[#E6B85C]/10 border-[#E6B85C]/25',
  },
  danger: {
    dot: 'bg-[#EF7777]',
    text: 'text-[#EF7777]',
    bg: 'bg-[#EF7777]/10 border-[#EF7777]/25',
  },
};

export function getVerificationTone(status: string): Tone {
  if (status === 'verified' || status === 'approved' || status === 'completed') return 'success';
  if (
    status === 'in_progress' ||
    status === 'thinking' ||
    status === 'executing' ||
    status === 'reviewing'
  )
    return 'accent';
  if (status === 'requires_manual_review' || status === 'changes_requested' || status === 'warning')
    return 'warning';
  if (status === 'failed' || status === 'rejected' || status === 'critical' || status === 'high')
    return 'danger';
  return 'neutral';
}

export function StatusBadge({
  label,
  tone = 'neutral',
  pulse = false,
}: {
  label: string;
  tone?: Tone;
  pulse?: boolean;
}) {
  const s = toneStyles[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium tracking-tight ${s.bg} ${s.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot} ${pulse ? 'animate-pulse' : ''}`} />
      {label}
    </span>
  );
}
