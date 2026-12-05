import React from 'react';

export default function Switch({
  checked = false,
  onChange,
  disabled = false,
  label,
  description,
  id
}) {
  const switchId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  const handleToggle = () => {
    if (!disabled && onChange) {
      onChange(!checked);
    }
  };

  return (
    <div className="flex items-center justify-between gap-4 py-1 min-h-[44px]">
      {(label || description) && (
        <div className="flex flex-col cursor-pointer select-none" onClick={handleToggle}>
          {label && <span className="text-body-ios text-white font-medium">{label}</span>}
          {description && <span className="text-footnote text-neutral-400">{description}</span>}
        </div>
      )}
      <button
        type="button"
        role="switch"
        id={switchId}
        aria-checked={checked}
        disabled={disabled}
        onClick={handleToggle}
        className={`relative inline-flex h-[28px] w-[48px] shrink-0 cursor-pointer rounded-full border transition-colors duration-250 ease-ios focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed ${
          checked ? 'bg-white border-white' : 'bg-white/10 border-white/25'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-[22px] w-[22px] mt-[2px] ml-[2px] transform rounded-full shadow-md transition duration-250 ease-ios ${
            checked ? 'translate-x-[20px] bg-black' : 'translate-x-0 bg-white'
          }`}
        />
      </button>
    </div>
  );
}
