import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  UserPlus,
  KeyRound,
  Edit2,
  CheckCircle,
  XCircle,
  Trash2,
  History,
  Shield,
  Sparkles,
  ArrowUpDown,
  Trophy,
  Gamepad2,
  Calendar,
  Clock
} from 'lucide-react';
import { api } from '../api';
import Button from '../components/Button';
import Input from '../components/Input';
import Select from '../components/Select';
import Sheet from '../components/Sheet';
import Modal from '../components/Modal';
import Badge from '../components/Badge';
import SegmentedControl from '../components/SegmentedControl';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [sortOption, setSortOption] = useState('recently_joined');

  // Sheet states
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  // Form states
  const [formData, setFormData] = useState({
    username: '',
    name: '',
    password: '',
    roles: ['user'],
    canCreateQuiz: true,
    canPresentSlides: true,
    assignedTeacherIds: []
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Password reset modal states
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetUser, setResetUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  // Delete modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Match History Modal
  const [historyUser, setHistoryUser] = useState(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const data = await api.getUsers({
        search: search.trim() || undefined,
        role: roleFilter !== 'all' ? roleFilter : undefined,
        sort: sortOption
      });
      setUsers(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to retrieve users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter, sortOption]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchUsers();
  };

  const openCreateSheet = () => {
    setEditingUser(null);
    setFormData({
      username: '',
      name: '',
      password: '',
      roles: ['user'],
      canCreateQuiz: true,
      canPresentSlides: true,
      assignedTeacherIds: []
    });
    setFormError('');
    setSheetOpen(true);
  };

  const ROLE_LABELS = {
    user: 'User',
    student: 'User',
    presentor: 'Presenter',
    teacher: 'Presenter',
    creator: 'Creator',
    principal: 'Creator',
    moderator: 'Moderator',
    admin: 'Administrator'
  };

  const normalizeSingleRole = (r) => {
    const raw = (r || 'user').toLowerCase();
    if (raw === 'principal') return 'creator';
    if (raw === 'teacher') return 'presentor';
    if (raw === 'student') return 'user';
    return raw;
  };

  const getUserRolesList = (u) => {
    const raw = Array.isArray(u?.roles) && u.roles.length > 0 ? u.roles : [u?.role || 'user'];
    return Array.from(new Set(raw.map(normalizeSingleRole)));
  };

  const toggleFormRole = (roleValue) => {
    setFormData((prev) => {
      const current = Array.isArray(prev.roles) ? prev.roles : ['user'];
      if (current.includes(roleValue)) {
        if (current.length <= 1) return prev;
        return { ...prev, roles: current.filter((r) => r !== roleValue) };
      }
      return { ...prev, roles: [...current, roleValue] };
    });
  };

  const openEditSheet = (user) => {
    setEditingUser(user);
    const assignedIds = Array.isArray(user.assignedTeacherIds)
      ? user.assignedTeacherIds.map((t) => (typeof t === 'object' ? t._id : t))
      : [];
    setFormData({
      username: user.username || user.name || '',
      name: user.name || user.username || '',
      password: '',
      roles: getUserRolesList(user),
      canCreateQuiz: user.access?.canCreateQuiz ?? true,
      canPresentSlides: user.access?.canPresentSlides ?? true,
      assignedTeacherIds: assignedIds
    });
    setFormError('');
    setSheetOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setFormError('');

    const cleanUsername = (formData.username || formData.name).toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!cleanUsername || !formData.name.trim()) {
      setFormError('Username and full name are required');
      return;
    }

    if (!Array.isArray(formData.roles) || formData.roles.length === 0) {
      setFormError('Select at least one role');
      return;
    }

    if (!editingUser && !formData.password.trim()) {
      setFormError('Password is required when creating a new user');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        username: cleanUsername,
        name: formData.name.trim(),
        roles: formData.roles,
        role: formData.roles[0],
        access: {
          canCreateQuiz: formData.canCreateQuiz,
          canPresentSlides: formData.canPresentSlides
        },
        assignedTeacherIds: formData.roles.includes('moderator') ? formData.assignedTeacherIds : []
      };

      if (!editingUser) {
        payload.password = formData.password.trim();
        await api.createUser(payload);
      } else {
        await api.updateUser(editingUser._id, payload);
      }

      setSheetOpen(false);
      fetchUsers();
    } catch (err) {
      setFormError(err.message || 'Failed to save user details');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDisabled = async (user) => {
    try {
      await api.toggleUserStatus(user._id, !user.disabled);
      setUsers((prev) =>
        prev.map((u) => (u._id === user._id ? { ...u, disabled: !u.disabled } : u))
      );
    } catch (err) {
      alert(err.message || 'Failed to change user status');
    }
  };

  const openResetModal = (user) => {
    setResetUser(user);
    setNewPassword('Demo@123');
    setResetSuccess('');
    setResetModalOpen(true);
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetUser) return;

    try {
      await api.resetPassword(resetUser._id, newPassword);
      setResetSuccess('Password has been successfully updated.');
      setTimeout(() => {
        setResetModalOpen(false);
      }, 1500);
    } catch (err) {
      alert(err.message || 'Failed to reset password');
    }
  };

  const confirmDeleteUser = (user) => {
    setUserToDelete(user);
    setDeleteModalOpen(true);
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    try {
      await api.deleteUser(userToDelete._id);
      setUsers((prev) => prev.filter((u) => u._id !== userToDelete._id));
      setDeleteModalOpen(false);
      setUserToDelete(null);
    } catch (err) {
      alert(err.message || 'Failed to delete user');
    } finally {
      setDeleting(false);
    }
  };

  const roleSegments = [
    { label: 'All', value: 'all' },
    { label: 'Administrator', value: 'admin' },
    { label: 'Creator', value: 'creator' },
    { label: 'Presenter', value: 'presentor' },
    { label: 'Moderator', value: 'moderator' },
    { label: 'User', value: 'user' }
  ];

  const sortSegments = [
    { label: 'Recently Joined', value: 'recently_joined' },
    { label: 'Username (A-Z)', value: 'username_asc' },
    { label: 'Role', value: 'role' },
    { label: 'Last Online', value: 'last_online' }
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-4xl sm:text-5xl font-black tracking-tight zync-silver-text">Users</h1>
        <Button variant="primary" onClick={openCreateSheet} className="shrink-0">
          <UserPlus size={16} strokeWidth={2} />
          <span>Create user</span>
        </Button>
      </div>

      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <SegmentedControl
          segments={roleSegments}
          value={roleFilter}
          onChange={setRoleFilter}
          className="overflow-x-auto shrink-0"
        />

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
          <div className="flex items-center gap-2 bg-white/[0.03] border border-white/15 rounded-full px-4 py-2 shrink-0 backdrop-blur-md">
            <ArrowUpDown size={14} className="text-zinc-400" />
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="bg-transparent text-xs text-white font-semibold focus:outline-none cursor-pointer"
            >
              {sortSegments.map((s) => (
                <option key={s.value} value={s.value} className="bg-[#0B0B0D] text-white">
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 max-w-sm w-full">
            <Input
              icon={Search}
              placeholder="Search users"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full"
            />
            <Button type="submit" variant="secondary" size="md">
              Search
            </Button>
          </form>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading users" />
      ) : error ? (
        <ErrorState title="User load failure" message={error} onRetry={fetchUsers} />
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No users found"
          description="Create a new user account to get started."
          actionLabel="Create user"
          onAction={openCreateSheet}
        />
      ) : (
        <div className="rounded-3xl bg-white/[0.02] backdrop-blur-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-zinc-400">
                  <th className="py-4 px-5 font-semibold">User</th>
                  <th className="py-4 px-4 font-semibold">Roles</th>
                  <th className="py-4 px-4 font-semibold">Registered</th>
                  <th className="py-4 px-4 font-semibold">Last Online</th>
                  <th className="py-4 px-4 font-semibold">Games</th>
                  <th className="py-4 px-5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {users.map((u) => {
                  const userRoles = getUserRolesList(u);
                  const isSuperAdmin = u.username === 'pratham';
                  const gamesTotal = u.gamesCount ?? u.matchesPlayed ?? 0;

                  return (
                    <tr key={u._id} className="h-14 hover:bg-white/[0.03] transition-colors">
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-2 font-bold text-sm text-white">
                          <span>{u.username || u.name}</span>
                          {isSuperAdmin && (
                            <span className="text-[10px] bg-white text-black px-2 py-0.5 rounded-full font-extrabold uppercase tracking-wider">
                              Super
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {userRoles.map((r) => (
                            <Badge key={r} variant={r}>
                              {ROLE_LABELS[r] || 'User'}
                            </Badge>
                          ))}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-xs font-mono text-neutral-300">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'N/A'}
                      </td>

                      <td className="py-3 px-4 text-xs font-mono text-neutral-300">
                        {u.lastOnline ? (
                          <span>{new Date(u.lastOnline).toLocaleDateString()}</span>
                        ) : (
                          <span className="text-neutral-500">Never</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setHistoryUser(u)}
                          className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/20 text-xs font-semibold text-white transition cursor-pointer"
                        >
                          <span className="font-rounded-num">{gamesTotal} {gamesTotal === 1 ? 'game' : 'games'}</span>
                        </button>
                      </td>

                      <td className="py-3 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditSheet(u)}
                            className="w-8 h-8 rounded-full flex items-center justify-center border border-white/15 hover:border-white/45 text-neutral-300 hover:text-white cursor-pointer transition"
                            title="Edit user"
                          >
                            <Edit2 size={14} strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openResetModal(u)}
                            className="w-8 h-8 rounded-full flex items-center justify-center border border-white/15 hover:border-white/45 text-neutral-300 hover:text-white cursor-pointer transition"
                            title="Reset password"
                          >
                            <KeyRound size={14} strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleDisabled(u)}
                            disabled={isSuperAdmin}
                            className="w-8 h-8 rounded-full flex items-center justify-center border border-white/15 hover:border-white/45 text-neutral-300 hover:text-white cursor-pointer disabled:opacity-30 transition"
                            title={u.disabled ? 'Unban account' : 'Ban account'}
                          >
                            {u.disabled ? (
                              <CheckCircle size={14} strokeWidth={1.75} />
                            ) : (
                              <XCircle size={14} strokeWidth={1.75} />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => confirmDeleteUser(u)}
                            disabled={isSuperAdmin}
                            className="w-8 h-8 rounded-full flex items-center justify-center border border-white/15 hover:border-white/45 text-neutral-400 hover:text-white cursor-pointer disabled:opacity-30 transition"
                            title="Delete user"
                          >
                            <Trash2 size={14} strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User Create / Edit Sheet */}
      <Sheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingUser ? 'Edit user' : 'Create new user'}
        description={
          editingUser
            ? 'Update profile details, role, and permissions'
            : 'Fill in details to provision a new MongoDB account'
        }
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveUser} disabled={saving}>
              {saving ? 'Saving...' : editingUser ? 'Update user' : 'Create user'}
            </Button>
          </div>
        }
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          {formError && (
            <div className="p-3.5 rounded-field bg-red/10 border border-red/30 text-subheadline text-red">
              {formError}
            </div>
          )}

          <Input
            label="Username (unique identifier)"
            placeholder="e.g. pratham, nihal, ramya"
            value={formData.username}
            onChange={(e) => setFormData({ ...formData, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })}
            helperText="Lowercase letters, numbers, and underscores only"
            required
          />

          <Input
            label="Full name"
            placeholder="e.g. Pratham Upadhyay"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />

          {!editingUser && (
            <Input
              label="Password"
              type="password"
              placeholder="Initial account password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
            />
          )}

          <div className="space-y-2">
            <label className="block text-subheadline text-label-2 font-medium">
              Roles (select one or more)
            </label>
            <div className="space-y-2">
              {[
                { label: 'User', value: 'user' },
                { label: 'Presenter', value: 'presentor' },
                { label: 'Creator', value: 'creator' },
                { label: 'Moderator', value: 'moderator' },
                { label: 'Administrator', value: 'admin' }
              ].map((roleOption) => {
                const checked = Array.isArray(formData.roles) && formData.roles.includes(roleOption.value);
                return (
                  <label
                    key={roleOption.value}
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                      checked
                        ? 'bg-accent/15 border-accent/50 text-label'
                        : 'bg-surface-2/60 border-separator/40 text-label-2 hover:border-separator'
                    }`}
                  >
                    <span className="text-sm font-medium">{roleOption.label}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFormRole(roleOption.value)}
                      className="w-4 h-4 accent-accent cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </form>
      </Sheet>

      {/* Password Reset Modal */}
      <Modal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset user password"
        description={`Set a new access password for ${resetUser?.username || resetUser?.name}`}
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" onClick={() => setResetModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleResetPassword}>
              Update password
            </Button>
          </div>
        }
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          {resetSuccess && (
            <div className="p-3.5 rounded-2xl bg-white/[0.06] border border-white/25 text-subheadline text-white">
              {resetSuccess}
            </div>
          )}
          <Input
            label="New password"
            type="text"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
        </form>
      </Modal>

      {/* Delete User Confirmation Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Delete user account"
        description={`Are you sure you want to permanently delete @${userToDelete?.username || userToDelete?.name}? This action cannot be undone.`}
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" onClick={() => setDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteUser}
              disabled={deleting}
            >
              {deleting ? 'Deleting...' : 'Delete User'}
            </Button>
          </div>
        }
      >
        <div className="p-3 rounded-2xl bg-white/[0.05] border border-white/20 text-xs text-neutral-300">
          All session tokens and player associations for this account will be removed.
        </div>
      </Modal>

      {/* Games Modal */}
      <Modal
        isOpen={Boolean(historyUser)}
        onClose={() => setHistoryUser(null)}
        title={`Games: @${historyUser?.username || historyUser?.name}`}
        description={`Total games: ${historyUser?.gamesCount ?? historyUser?.matchesPlayed ?? 0}`}
        footer={
          <Button variant="secondary" onClick={() => setHistoryUser(null)}>
            Close
          </Button>
        }
      >
        <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
          {historyUser?.history && historyUser.history.length > 0 ? (
            historyUser.history.map((h, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl bg-surface-2/60 border border-separator/40 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-surface-2 flex items-center justify-center font-mono font-bold text-xs text-accent">
                    #{idx + 1}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-label">
                      PIN: {h.gamePin || 'Quiz Room'}
                    </div>
                    <div className="text-xs text-label-3 font-mono">
                      {h.joinedAt ? new Date(h.joinedAt).toLocaleString() : 'Recent'}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-surface-2 text-label-2">
                  {h.roleInGame || 'Player'}
                </span>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-xs text-label-3 font-mono">
              No games recorded for this user.
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
