import React, { useState, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import Hyperspeed from './reactbits/Hyperspeed';
import PortalSwitcher from './PortalSwitcher';

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const prevPathRef = useRef(location.pathname);

  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      window.dispatchEvent(new CustomEvent('zync:warp', { detail: { duration: 550 } }));
    }
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col relative overflow-x-hidden select-none">
      <PortalSwitcher current="admin" />

      <Hyperspeed
        speed={1.35}
        warpSpeed={34}
        trailColor="#E4E4E7"
      />

      <Navbar onToggleSidebar={() => setSidebarOpen((prev) => !prev)} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className="relative z-10 flex-1 min-[900px]:ml-[240px] pt-16 transition-all duration-250 ease-ios">
        <div key={location.pathname} className="max-w-[1200px] p-6 sm:p-10 mx-auto w-full zync-screen-enter">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
