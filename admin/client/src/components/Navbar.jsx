import React from 'react';
import { Menu } from 'lucide-react';

export default function Navbar({ onToggleSidebar }) {
  return (
    <header className="h-16 fixed top-0 left-0 right-0 z-40 px-4 md:px-6 flex items-center justify-between pointer-events-none">
      <button
        type="button"
        onClick={onToggleSidebar}
        className="pointer-events-auto min-[900px]:hidden w-11 h-11 rounded-full flex items-center justify-center bg-transparent hover:bg-white/[0.08] border border-white/20 text-neutral-300 hover:text-white transition cursor-pointer"
        aria-label="Toggle navigation"
      >
        <Menu size={18} strokeWidth={2} />
      </button>
    </header>
  );
}
