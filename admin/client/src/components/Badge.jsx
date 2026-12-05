import React from 'react';

export default function Badge({
  children,
  variant = 'neutral',
  className = ''
}) {
  const variantStyles = {
    neutral: 'bg-transparent text-neutral-300 border border-white/20',
    accent: 'bg-white text-black border border-white',
    admin: 'bg-white/[0.12] text-white border border-white/35',
    creator: 'bg-white/[0.06] text-neutral-200 border border-white/25',
    presentor: 'bg-white/[0.06] text-neutral-200 border border-white/25',
    teacher: 'bg-white/[0.06] text-neutral-200 border border-white/25',
    principal: 'bg-white/[0.06] text-neutral-200 border border-white/25',
    moderator: 'bg-white/[0.06] text-neutral-200 border border-white/25',
    user: 'bg-transparent text-neutral-300 border border-white/20',
    student: 'bg-transparent text-neutral-300 border border-white/20',
    green: 'bg-white/[0.1] text-white border border-white/30',
    active: 'bg-white/[0.1] text-white border border-white/30',
    red: 'bg-transparent text-neutral-400 border border-white/15',
    disabled: 'bg-transparent text-neutral-400 border border-white/15',
    blue: 'bg-white/[0.06] text-neutral-200 border border-white/25',
    yellow: 'bg-white/[0.06] text-neutral-200 border border-white/25'
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold select-none ${
        variantStyles[variant] || variantStyles.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
