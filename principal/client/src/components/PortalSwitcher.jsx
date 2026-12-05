import React, { useState, useEffect } from 'react';
import ShinyText from './reactbits/ShinyText';
import StarBorder from './reactbits/StarBorder';
import {
  Settings,
  X,
  Lock,
  Check,
  ArrowLeft,
  AlertCircle,
  Pencil
} from 'lucide-react';

/**
 * Universal ZYNC Navigation & Settings Component (Pure Black & Silver Monochrome):
 * - Top-Middle: ZYNC silver wordmark (unless hideBrand is true).
 * - Top-Right: Floating Settings Gear Button (unless hideSettings is true).
 * - Modal Window:
 *   - Centered username + right-side Pen icon button (no avatar box).
 *   - Access roles summary & current Mode beneath username (no bubbles).
 *   - 5 floating StarBorder portal buttons (Admin, Moderator, Presenter, Creator, User) without icons + Sign Out.
 *   - Clicking Pen reveals Change Username & Change Password buttons; each opens its clean form with Done.
 */
export default function PortalSwitcher({
  current = 'admin',
  currentUser = null,
  hideSettings = false,
  hideBrand = false
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeView, setActiveView] = useState('menu'); // 'menu' | 'edit-options' | 'change-username' | 'change-password'

  // Change Username State
  const [newUsername, setNewUsername] = useState('');
  const [usernameLoading, setUsernameLoading] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState(null);

  // Change Password State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState(null);

  // Access notice
  const [accessDeniedNotice, setAccessDeniedNotice] = useState(null);

  // Retrieve user from props or localStorage
  const [user, setUser] = useState(() => {
    if (currentUser) return currentUser;
    try {
      const stored = localStorage.getItem('zync_user');
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      return null;
    }
  });

  useEffect(() => {
    if (currentUser) {
      setUser(currentUser);
    }
  }, [currentUser]);

  const token =
    localStorage.getItem('zync_token') ||
    localStorage.getItem('zync_admin_token') ||
    localStorage.getItem('zync_creator_token') ||
    localStorage.getItem('zync_principal_token') ||
    localStorage.getItem('zync_teacher_token') ||
    localStorage.getItem('zync_moderator_token') ||
    localStorage.getItem('zync_student_auth_token') ||
    localStorage.getItem('zync_student_token') ||
    '';

  const normalizeSingleRole = (role) => {
    const s = String(role || 'user').toLowerCase();
    if (s === 'student') return 'user';
    if (s === 'teacher') return 'presentor';
    if (s === 'principal') return 'creator';
    return s;
  };

  const effectiveRoles = (() => {
    const rawList =
      Array.isArray(user?.roles) && user.roles.length > 0
        ? user.roles
        : [user?.role || (current === 'presenter' ? 'presentor' : current) || 'user'];
    return Array.from(new Set(rawList.map(normalizeSingleRole)));
  })();

  const ROLE_DISPLAY = {
    admin: 'Administrator',
    moderator: 'Moderator',
    presentor: 'Presenter',
    creator: 'Creator',
    user: 'User'
  };

  const accessSummary = effectiveRoles.map((r) => ROLE_DISPLAY[r] || r).join(', ');

  // 5 Direct Portal Buttons (pure typography, no icons)
  const ALL_PORTALS = [
    { id: 'admin', name: 'Admin', path: '/admin', port: 5171, roles: ['admin'] },
    { id: 'moderator', name: 'Moderator', path: '/moderator', port: 5174, roles: ['moderator', 'admin'] },
    { id: 'presentor', name: 'Presenter', path: '/presentor', port: 5173, roles: ['presentor', 'admin'] },
    { id: 'creator', name: 'Creator', path: '/creator', port: 5175, roles: ['creator', 'admin'] },
    { id: 'user', name: 'User', path: '/', port: 5172, roles: ['user', 'admin', 'creator', 'presentor', 'moderator'] }
  ];

  const normalizedCurrent = (current === 'presenter' ? 'presentor' : current).toLowerCase();
  const currentModeLabel = ALL_PORTALS.find((p) => p.id === normalizedCurrent)?.name || 'User';

  if (!user && !token) {
    return null;
  }

  const portalAuthorized = (portal) =>
    effectiveRoles.includes('admin') || portal.roles.some((r) => effectiveRoles.includes(r));

  const handlePortalClick = (p) => {
    const isCurrent = p.id === normalizedCurrent;
    if (isCurrent) {
      setIsOpen(false);
      return;
    }

    if (!portalAuthorized(p)) {
      setAccessDeniedNotice(
        `Locked: ${p.name} requires ${p.roles.map((r) => ROLE_DISPLAY[r] || r).join(' or ')} access.`
      );
      setTimeout(() => setAccessDeniedNotice(null), 4000);
      return;
    }

    if (token) localStorage.setItem('zync_token', token);
    if (user) localStorage.setItem('zync_user', JSON.stringify(user));

    const isMultiPortDev = ['5171', '5172', '5173', '5174', '5175'].includes(window.location.port);
    if (isMultiPortDev) {
      const userStr = user ? JSON.stringify(user) : '';
      window.location.href = `http://${window.location.hostname}:${p.port}/?token=${encodeURIComponent(token)}&user=${encodeURIComponent(userStr)}`;
    } else {
      window.location.href = p.path;
    }
  };

  const handleUsernameSubmit = async (e) => {
    e.preventDefault();
    setUsernameStatus(null);

    const clean = newUsername.trim().toLowerCase();
    if (!clean) {
      setUsernameStatus({ type: 'error', message: 'Username cannot be empty.' });
      return;
    }
    if (!/^[a-z0-9_]{3,24}$/.test(clean)) {
      setUsernameStatus({ type: 'error', message: 'Username must be 3-24 characters (letters, numbers, underscore only).' });
      return;
    }

    setUsernameLoading(true);
    try {
      const res = await fetch('/api/auth/change-username', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ newUsername: clean })
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error((data && data.error) || 'Failed to update username');
      }

      setUsernameStatus({ type: 'success', message: 'Username updated successfully!' });
      const updatedUser = data.user || { ...user, username: clean, name: clean };
      setUser(updatedUser);
      [
        'zync_user',
        'zync_admin_user',
        'zync_creator_user',
        'zync_principal_user',
        'zync_teacher_user',
        'zync_moderator_user'
      ].forEach((k) => {
        if (localStorage.getItem(k) || k === 'zync_user') {
          localStorage.setItem(k, JSON.stringify(updatedUser));
        }
      });
      if (data.token) {
        localStorage.setItem('zync_token', data.token);
      }
      setNewUsername('');
      setTimeout(() => {
        setActiveView('menu');
        setUsernameStatus(null);
      }, 1000);
    } catch (err) {
      setUsernameStatus({ type: 'error', message: err.message });
    } finally {
      setUsernameLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordStatus(null);

    if (!newPassword || newPassword.length < 4) {
      setPasswordStatus({ type: 'error', message: 'New password must be at least 4 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ type: 'error', message: 'Passwords do not match.' });
      return;
    }

    setPasswordLoading(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ newPassword, confirmPassword })
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error((data && data.error) || 'Failed to update password');
      }

      setPasswordStatus({ type: 'success', message: 'Password updated successfully!' });
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setActiveView('menu');
        setPasswordStatus(null);
      }, 1000);
    } catch (err) {
      setPasswordStatus({ type: 'error', message: err.message });
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleSignOut = () => {
    [
      'zync_token',
      'zync_user',
      'zync_admin_token',
      'zync_admin_user',
      'zync_creator_token',
      'zync_creator_user',
      'zync_principal_token',
      'zync_principal_user',
      'zync_teacher_token',
      'zync_teacher_user',
      'zync_moderator_token',
      'zync_moderator_user',
      'zync_student_token',
      'zync_student_auth_token',
      'zync_student_session'
    ].forEach((k) => localStorage.removeItem(k));

    const isMultiPortDev = ['5171', '5172', '5173', '5174', '5175'].includes(window.location.port);
    if (isMultiPortDev) {
      window.location.href = `http://${window.location.hostname}:5172/?signout=1`;
    } else {
      window.location.href = '/?signout=1';
    }
  };

  return (
    <>
      {/* TOP-MIDDLE SHINY SILVER BRANDING */}
      {!hideBrand && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex items-center justify-center select-none">
          <ShinyText
            text="ZYNC"
            speed={3}
            className="text-xl sm:text-2xl font-black tracking-[0.22em] text-white"
          />
        </div>
      )}

      {/* TOP-RIGHT FLOATING SETTINGS BUTTON */}
      {!hideSettings && (
        <div className="fixed top-3.5 right-4 z-50 select-none">
          <button
            type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('zync:warp', { detail: { duration: 400 } }));
                setIsOpen(true);
                setActiveView('menu');
                setAccessDeniedNotice(null);
              }}
            className="group w-11 h-11 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/20 hover:border-white/45 backdrop-blur-xl flex items-center justify-center text-white/85 hover:text-white transition-all cursor-pointer active:scale-95"
            title="Settings"
          >
            <Settings size={20} className="transition-transform duration-300 group-hover:rotate-45" />
          </button>
        </div>
      )}

      {/* CENTERED MONOCHROME FLOATING SETTINGS MODAL */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-2xl animate-in fade-in duration-150 select-none">
          <div className="w-full max-w-md bg-white/[0.02] border border-white/10 backdrop-blur-3xl rounded-[32px] p-7 sm:p-8 shadow-[0_25px_70px_rgba(0,0,0,0.9)] relative text-white space-y-6 animate-in zoom-in-95 duration-200">
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-transparent hover:bg-white/10 text-neutral-400 hover:text-white border border-white/20 flex items-center justify-center transition-all cursor-pointer active:scale-95"
              title="Close"
            >
              <X size={16} strokeWidth={2.5} />
            </button>

            {/* Centered User Account Info */}
            <div className="text-center pb-2 px-6 space-y-2">
              <div className="inline-flex items-center justify-center gap-2.5 max-w-full">
                <ShinyText
                  text={user?.username || user?.name || 'User'}
                  speed={3}
                  className="text-2xl sm:text-3xl font-black truncate tracking-tight"
                />
                {!user?.isGuest && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView((prev) => (prev === 'edit-options' ? 'menu' : 'edit-options'));
                      setAccessDeniedNotice(null);
                      setUsernameStatus(null);
                      setPasswordStatus(null);
                    }}
                    className={`w-8 h-8 rounded-full flex items-center justify-center border transition cursor-pointer shrink-0 ${
                      activeView === 'edit-options' || activeView === 'change-username' || activeView === 'change-password'
                        ? 'bg-white text-black border-white'
                        : 'bg-transparent border-white/20 hover:border-white/50 text-neutral-300 hover:text-white'
                    }`}
                    title="Edit Username or Password"
                  >
                    <Pencil size={13} />
                  </button>
                )}
              </div>

              <div className="text-xs text-neutral-400">
                Access: <span className="text-white font-semibold">{user?.isGuest ? 'Temporary Guest' : accessSummary}</span>
              </div>
              <div className="text-xs text-neutral-400">
                Mode: <span className="text-white font-semibold">{user?.isGuest ? 'Guest' : currentModeLabel}</span>
              </div>
            </div>

            {/* Access Notice */}
            {accessDeniedNotice && (
              <div className="p-3 rounded-2xl bg-white/[0.06] border border-white/25 text-white text-xs flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0 text-neutral-300" />
                <span className="leading-snug">{accessDeniedNotice}</span>
              </div>
            )}

            {/* VIEW 1: 5 DIRECT PORTAL FLOATING BUTTONS + SIGN OUT */}
            {activeView === 'menu' && (
              <div className="space-y-3">
                {ALL_PORTALS.map((portal) => {
                  const isCurrent = portal.id === normalizedCurrent;
                  const isAuthorized = portalAuthorized(portal);

                  if (!isAuthorized) {
                    return (
                      <button
                        key={portal.id}
                        type="button"
                        onClick={() => handlePortalClick(portal)}
                        className="w-full h-12 rounded-full bg-transparent border border-white/10 text-neutral-600 px-6 flex items-center justify-between text-base font-bold cursor-not-allowed transition opacity-60"
                      >
                        <span>{portal.name}</span>
                        <Lock size={14} />
                      </button>
                    );
                  }

                  return (
                    <StarBorder
                      key={portal.id}
                      as="button"
                      type="button"
                      onClick={() => handlePortalClick(portal)}
                      color="#E4E4E7"
                      speed="4s"
                      className="w-full cursor-pointer transition-transform active:scale-[0.98]"
                      innerClassName={`w-full h-12 px-6 flex items-center justify-center text-base font-bold ${
                        isCurrent
                          ? '!bg-white !text-black !border-white shadow-lg'
                          : '!bg-transparent hover:!bg-white/[0.08] !border-white/25 text-white'
                      }`}
                    >
                      <span>{portal.name}</span>
                    </StarBorder>
                  );
                })}

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full h-12 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/20 hover:border-white/45 text-neutral-300 hover:text-white text-sm font-bold transition cursor-pointer active:scale-[0.98]"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            )}

            {/* VIEW 2: EDIT OPTIONS (Shown when clicking Pen icon) */}
            {activeView === 'edit-options' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 pb-1 border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => setActiveView('menu')}
                    className="w-8 h-8 rounded-full border border-white/15 hover:border-white/40 flex items-center justify-center text-neutral-300 hover:text-white transition cursor-pointer"
                    title="Back"
                  >
                    <ArrowLeft size={14} />
                  </button>
                  <span className="text-xs font-mono uppercase tracking-wider text-neutral-400">
                    Account Options
                  </span>
                </div>

                <StarBorder
                  as="button"
                  type="button"
                  onClick={() => {
                    setActiveView('change-username');
                    setNewUsername('');
                    setUsernameStatus(null);
                  }}
                  color="#E4E4E7"
                  speed="4s"
                  className="w-full cursor-pointer transition-transform active:scale-[0.98]"
                  innerClassName="w-full h-12 px-6 flex items-center justify-center text-base font-bold text-white"
                >
                  Change Username
                </StarBorder>

                <StarBorder
                  as="button"
                  type="button"
                  onClick={() => {
                    setActiveView('change-password');
                    setNewPassword('');
                    setConfirmPassword('');
                    setPasswordStatus(null);
                  }}
                  color="#E4E4E7"
                  speed="4s"
                  className="w-full cursor-pointer transition-transform active:scale-[0.98]"
                  innerClassName="w-full h-12 px-6 flex items-center justify-center text-base font-bold text-white"
                >
                  Change Password
                </StarBorder>
              </div>
            )}

            {/* VIEW 3: CHANGE USERNAME */}
            {activeView === 'change-username' && (
              <form onSubmit={handleUsernameSubmit} className="space-y-4">
                <div className="flex items-center gap-2 pb-1 border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => setActiveView('edit-options')}
                    className="w-8 h-8 rounded-full border border-white/15 hover:border-white/40 flex items-center justify-center text-neutral-300 hover:text-white transition cursor-pointer"
                    title="Back"
                  >
                    <ArrowLeft size={14} />
                  </button>
                  <span className="text-xs font-mono uppercase tracking-wider text-neutral-400">
                    Change Username
                  </span>
                </div>

                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="New username (3-24 chars)"
                  className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-white/15 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-white/50 font-mono"
                  required
                  autoFocus
                />

                {usernameStatus && (
                  <div className="p-3 rounded-2xl bg-white/[0.06] border border-white/25 text-white text-xs flex items-center gap-2">
                    {usernameStatus.type === 'success' ? <Check size={14} /> : <AlertCircle size={14} />}
                    <span>{usernameStatus.message}</span>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveView('edit-options')}
                    className="flex-1 h-11 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/20 text-sm font-bold text-neutral-300 hover:text-white transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <StarBorder
                    as="button"
                    type="submit"
                    disabled={usernameLoading}
                    color="#FFFFFF"
                    speed="3.5s"
                    className="flex-1 cursor-pointer active:scale-95 transition-transform"
                    innerClassName="w-full h-11 flex items-center justify-center text-sm font-bold text-white"
                  >
                    {usernameLoading ? 'Saving...' : 'Done'}
                  </StarBorder>
                </div>
              </form>
            )}

            {/* VIEW 4: CHANGE PASSWORD */}
            {activeView === 'change-password' && (
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div className="flex items-center gap-2 pb-1 border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => setActiveView('edit-options')}
                    className="w-8 h-8 rounded-full border border-white/15 hover:border-white/40 flex items-center justify-center text-neutral-300 hover:text-white transition cursor-pointer"
                    title="Back"
                  >
                    <ArrowLeft size={14} />
                  </button>
                  <span className="text-xs font-mono uppercase tracking-wider text-neutral-400">
                    Change Password
                  </span>
                </div>

                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-white/15 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-white/50 font-mono"
                  required
                  autoFocus
                />

                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-white/15 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-white/50 font-mono"
                  required
                />

                {passwordStatus && (
                  <div className="p-3 rounded-2xl bg-white/[0.06] border border-white/25 text-white text-xs flex items-center gap-2">
                    {passwordStatus.type === 'success' ? <Check size={14} /> : <AlertCircle size={14} />}
                    <span>{passwordStatus.message}</span>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveView('edit-options')}
                    className="flex-1 h-11 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/20 text-sm font-bold text-neutral-300 hover:text-white transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <StarBorder
                    as="button"
                    type="submit"
                    disabled={passwordLoading}
                    color="#FFFFFF"
                    speed="3.5s"
                    className="flex-1 cursor-pointer active:scale-95 transition-transform"
                    innerClassName="w-full h-11 flex items-center justify-center text-sm font-bold text-white"
                  >
                    {passwordLoading ? 'Saving...' : 'Done'}
                  </StarBorder>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
