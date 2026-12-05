import React from 'react';
import StarBorder from './reactbits/StarBorder';

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  type = 'button',
  onClick,
  ...props
}) {
  const sizeClasses = {
    sm: 'h-9 px-4 text-xs gap-1.5',
    md: 'h-11 px-6 text-sm gap-2',
    lg: 'h-12 px-7 text-base gap-2.5'
  };

  if (variant === 'primary') {
    return (
      <StarBorder
        as="button"
        type={type}
        disabled={disabled}
        onClick={onClick}
        color="#E4E4E7"
        speed="3.8s"
        className={`cursor-pointer transition-transform active:scale-95 disabled:opacity-40 disabled:pointer-events-none ${className}`}
        innerClassName={`inline-flex items-center justify-center font-bold text-white ${sizeClasses[size] || sizeClasses.md}`}
        {...props}
      >
        {children}
      </StarBorder>
    );
  }

  const baseClasses =
    'btn-motion inline-flex items-center justify-center rounded-full font-semibold select-none cursor-pointer disabled:opacity-40 disabled:pointer-events-none transition-all';

  const variantClasses = {
    secondary: 'bg-transparent hover:bg-white/[0.08] text-white border border-white/25 hover:border-white/50',
    danger: 'bg-transparent hover:bg-white/[0.08] text-neutral-300 hover:text-white border border-white/20 hover:border-white/50',
    ghost: 'bg-transparent text-neutral-300 hover:text-white hover:bg-white/[0.06] border border-transparent hover:border-white/15',
    glass: 'bg-transparent hover:bg-white/[0.08] text-white border border-white/20'
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${baseClasses} ${sizeClasses[size] || sizeClasses.md} ${variantClasses[variant] || variantClasses.secondary} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
