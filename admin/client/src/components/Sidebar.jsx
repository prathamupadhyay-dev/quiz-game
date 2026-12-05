import React from 'react';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import ShinyText from './reactbits/ShinyText';

const NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard' },
  { path: '/users', label: 'Users' },
  { path: '/quizzes', label: 'Quizzes' },
  { path: '/games', label: 'Games' },
  { path: '/avatars', label: 'Characters' },
  { path: '/settings', label: 'Settings' }
];

export default function Sidebar({ isOpen, onClose }) {
  return (
    <>
      {isOpen && (
        <div
          className="min-[900px]:hidden fixed inset-0 bg-black/75 backdrop-blur-sm z-40 transition-opacity"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-16 bottom-0 left-0 w-[240px] bg-black/75 min-[900px]:bg-transparent backdrop-blur-2xl min-[900px]:backdrop-blur-none z-40 flex flex-col transition-transform duration-250 ease-ios ${
          isOpen ? 'translate-x-0' : '-translate-x-full min-[900px]:translate-x-0'
        }`}
      >
        <div className="min-[900px]:hidden flex items-center justify-end p-4">
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center border border-white/20 text-zinc-300 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="flex-1 px-5 py-6 space-y-3 overflow-y-auto">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onClose}
              className={({ isActive }) =>
                `h-12 flex items-center justify-center rounded-full text-base transition-all duration-200 select-none ${
                  isActive
                    ? 'bg-white/[0.1] text-white border border-white/35 font-bold'
                    : 'text-zinc-400 hover:text-white border border-white/10 hover:border-white/25 font-medium'
                }`
              }
            >
              {({ isActive }) =>
                isActive ? <ShinyText text={item.label} speed={3} /> : <span>{item.label}</span>
              }
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
