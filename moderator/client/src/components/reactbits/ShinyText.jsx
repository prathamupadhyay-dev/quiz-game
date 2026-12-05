import React from 'react';

/**
 * React Bits - ShinyText
 * Silver metallic light-sweep effect across typography.
 */
export default function ShinyText({
  text,
  disabled = false,
  speed = 3.2,
  className = ''
}) {
  const animationDuration = `${speed}s`;

  return (
    <span
      className={`inline-block text-transparent bg-clip-text select-none ${className}`}
      style={{
        backgroundImage:
          'linear-gradient(115deg, rgba(161, 161, 170, 0.55) 0%, #D4D4D8 30%, #FFFFFF 50%, #D4D4D8 70%, rgba(161, 161, 170, 0.55) 100%)',
        backgroundSize: '220% 100%',
        animation: disabled ? 'none' : `shine ${animationDuration} linear infinite`
      }}
    >
      {text}
    </span>
  );
}
