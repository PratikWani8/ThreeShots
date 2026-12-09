import React from 'react';

export function MetricCard({
  label,
  value,
  subtext,
  icon,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
}) {
  const valueColors = {
    default: 'text-[#F5F5F5]',
    accent: 'text-[#8AA4FF]',
    success: 'text-[#55C995]',
    warning: 'text-[#E6B85C]',
    danger: 'text-[#EF7777]',
  };

  return (
    <div className="rounded-md border border-[#252A32] bg-[#13161B] p-4">
      <div className="flex items-center justify-between text-xs text-[#9299A4]">
        <span>{label}</span>
        {icon && <span className="text-[#8D96A5]">{icon}</span>}
      </div>
      <div className={`mt-2 text-2xl font-semibold tracking-tight ${valueColors[tone]}`}>
        {value}
      </div>
      {subtext && <div className="mt-1 text-xs text-[#8D96A5]">{subtext}</div>}
    </div>
  );
}
