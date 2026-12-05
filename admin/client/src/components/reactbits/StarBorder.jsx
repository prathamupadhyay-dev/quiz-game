import React from 'react';

/**
 * React Bits - StarBorder (Monochrome Silver Floating Shimmer Pill)
 * An animated silver cosmic glowing border that loops around the floating button.
 */
export default function StarBorder({
  as: Component = 'button',
  className = '',
  innerClassName = '',
  color = '#E4E4E7',
  speed = '4s',
  children,
  ...props
}) {
  return (
    <Component
      className={`relative inline-block p-[1px] overflow-hidden rounded-full ${className}`}
      {...props}
    >
      {/* Outer spinning light beam */}
      <div
        className="absolute w-[300%] h-[50%] opacity-75 bottom-[-11px] right-[-250%] rounded-full animate-star-movement pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${color}, transparent 12%)`,
          animationDuration: speed
        }}
      />
      <div
        className="absolute w-[300%] h-[50%] opacity-75 top-[-10px] left-[-250%] rounded-full animate-star-movement-reverse pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${color}, transparent 12%)`,
          animationDuration: speed
        }}
      />

      {/* Floating transparent glass surface (no opaque container background) */}
      <div className={`relative z-1 bg-transparent hover:bg-white/[0.08] backdrop-blur-xl text-white border border-white/20 hover:border-white/40 rounded-full transition-all ${innerClassName}`}>
        {children}
      </div>
    </Component>
  );
}
