import React from 'react';

export default function SegmentedControl({
  segments = [],
  value,
  onChange,
  className = ''
}) {
  return (
    <div className={`inline-flex items-center bg-white/[0.04] p-1 rounded-full border border-white/15 ${className}`}>
      {segments.map((seg) => {
        const isActive = seg.value === value;
        return (
          <button
            key={seg.value}
            type="button"
            onClick={() => onChange(seg.value)}
            className={`btn-motion min-h-[36px] px-4 rounded-full text-sm transition-all duration-200 select-none cursor-pointer ${
              isActive
                ? 'bg-white text-black font-bold'
                : 'text-neutral-300 hover:text-white hover:bg-white/[0.06] font-medium'
            }`}
          >
            {seg.label}
          </button>
        );
      })}
    </div>
  );
}
