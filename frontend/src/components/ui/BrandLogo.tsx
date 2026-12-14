import React from 'react';

interface BrandLogoProps {
  showText?: boolean;
  size?: 'sm' | 'md';
  textClassName?: string;
}

export function BrandLogo({
  showText = true,
  size = 'md',
  textClassName = 'text-sm font-semibold tracking-tight text-[#F5F5F5]',
}: BrandLogoProps) {
  const dimension = size === 'sm' ? 'h-5 w-5' : 'h-7 w-7';

  return (
    <span className="inline-flex items-center gap-2 overflow-hidden">
      <img
        src="/ts_logo.png"
        alt={showText ? '' : 'ThreeShots'}
        aria-hidden={showText ? true : undefined}
        className={`${dimension} shrink-0 rounded border border-[#252A32] bg-[#13161B] object-contain`}
      />
      {showText && <span className={`truncate ${textClassName}`}>ThreeShots</span>}
    </span>
  );
}
