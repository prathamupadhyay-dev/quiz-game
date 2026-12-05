import React, { useState, useEffect, useRef } from 'react';
import AvatarSvg from './components/AvatarSvg';
import CharacterAvatar from './components/CharacterAvatar';
import StarBorder from './components/reactbits/StarBorder';
import ShinyText from './components/reactbits/ShinyText';
import Hyperspeed from './components/reactbits/Hyperspeed';
import PortalSwitcher from './components/PortalSwitcher';
import {
  ShieldAlert,
  LogOut,
  Users,
  VolumeX,
  Volume2,
  UserX,
  Trash2,
  ChevronRight,
  Play,
  Pause,
  ExternalLink,
  MessageSquare,
  AlertTriangle,
  History,
  ArrowLeft,
  Check,
  X,
  UserCheck,
  Sparkles,
  Radio,
  Clock,
  Ban,
  Activity,
  Gamepad2,
  Sliders,
  Search,
  Power,
  Menu,
  HelpCircle,
  BarChart3,
  Eye,
  Crown,
  Edit2
} from 'lucide-react';

const hyperspeedConfig = {
  onSpeedUp: () => {},
  onSlowDown: () => {},
  distortion: 'turbulentDistortion',
  length: 400,
  roadWidth: 10,
  islandWidth: 2,
  lanesPerRoad: 3,
  fov: 90,
  fovSpeedUp: 150,
  speedUp: 2,
  carLightsFade: 0.4,
  totalSideLightSticks: 20,
  lightPairsPerRoadWay: 40,
  shoulderLinesWidth: 0,
  brokenLinesWidth: 0.1,
  brokenLinesLength: 0.5,
  lightStickWidth: [0.12, 0.5],
  lightStickHeight: [1.3, 1.7],
  movingAwaySpeed: [60, 80],
  movingCloserSpeed: [-120, -160],
  carLightsLength: [400 * 0.03, 400 * 0.2],
  carLightsRadius: [0.05, 0.14],
  carWidthPercentage: [0.3, 0.5],
  carShiftX: [-0.8, 0.8],
  carFloorSeparation: [0, 5],
  colors: {
    roadColor: 0x080808,
    islandColor: 0x0a0a0a,
    background: 0x000000,
    shoulderLines: 0x131318,
    brokenLines: 0x131318,
    leftCars: [0xa855f7, 0x9333ea, 0x7e22ce],
    rightCars: [0xc084fc, 0x818cf8, 0x6366f1],
    sticks: 0xa855f7
  }
};

function getStoredZyncToken() {
  return (
    localStorage.getItem('zync_token') ||
    localStorage.getItem('zync_moderator_token') ||
    localStorage.getItem('zync_admin_token') ||
    localStorage.getItem('zync_creator_token') ||
    localStorage.getItem('zync_principal_token') ||
    localStorage.getItem('zync_teacher_token') ||
    localStorage.getItem('zync_student_auth_token') ||
    null
  );
}

export default function App() {
  const [token, setToken] = useState(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const qToken = urlParams.get('token');
      const qUser = urlParams.get('user');
      if (qToken) {
        localStorage.setItem('zync_token', qToken);
        localStorage.setItem('zync_moderator_token', qToken);
        if (qUser) localStorage.setItem('zync_user', qUser);
        window.history.replaceState({}, document.title, window.location.pathname);
        return qToken;
      }
    } catch (e) {}
    return getStoredZyncToken();
  });
  const [user, setUser] = useState(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const qUser = urlParams.get('user');
      if (qUser) return JSON.parse(qUser);
      const saved = localStorage.getItem('zync_user') || localStorage.getItem('zync_moderator_user');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState(null);
  const [portalNotice, setPortalNotice] = useState(null);
  const [loading, setLoading] = useState(false);
  const [verifyingAuth, setVerifyingAuth] = useState(true);

  // Verify server session and Moderator role permissions
  useEffect(() => {
    async function verifyModeratorAccess() {
      const currentToken = token || getStoredZyncToken();
      if (!currentToken) {
        setVerifyingAuth(false);
        return;
      }
      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${currentToken}` }
        });
        if (!res.ok) {
          if (res.status === 401 || res.status === 404) {
            setToken(null);
            setUser(null);
          }
          setVerifyingAuth(false);
          return;
        }
        const data = await res.json();
        const role = (data.user?.role || '').toLowerCase();
        const roles = Array.isArray(data.user?.roles) ? data.user.roles.map((r) => String(r).toLowerCase()) : [];
        const allowedRoles = ['moderator', 'admin'];
        if (allowedRoles.includes(role) || roles.some((r) => allowedRoles.includes(r))) {
          setUser(data.user);
          localStorage.setItem('zync_token', currentToken);
          localStorage.setItem('zync_user', JSON.stringify(data.user));
          setVerifyingAuth(false);
        } else {
          // Block unauthorized role and redirect to student pad
          if (window.location.port === '5174') {
            window.location.href = `http://${window.location.hostname}:5172`;
          } else {
            window.location.href = '/';
          }
        }
      } catch (err) {
        setVerifyingAuth(false);
      }
    }

    verifyModeratorAccess();
  }, [token]);

  // Moderation state
  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'quizzes' | 'characters'
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeGames, setActiveGames] = useState([]);
  const [selectedGameId, setSelectedGameId] = useState(null);
  const [moderationData, setModerationData] = useState(null);
  const [characterRegistry, setCharacterRegistry] = useState({});

  // Platform Management state (Users, Quizzes, Characters - Edit & Delete only)
  const [modUsers, setModUsers] = useState([]);
  const [modQuizzes, setModQuizzes] = useState([]);
  const [modCharacters, setModCharacters] = useState([]);
  const [mgmtLoading, setMgmtLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [editingUser, setEditingUser] = useState(null);
  const [editUserForm, setEditUserForm] = useState({
    roles: ['user'],
    canCreateQuiz: true,
    canPresentSlides: true,
    canModerate: false
  });
  const [savingUser, setSavingUser] = useState(false);

  // Quiz View/Edit modal state (No Create)
  const [editingQuiz, setEditingQuiz] = useState(null);
  const [quizForm, setQuizForm] = useState({
    title: '',
    lobbyCountdown: 5,
    questionTimeLimit: 20,
    resultsDuration: 6,
    questions: []
  });
  const [savingQuiz, setSavingQuiz] = useState(false);

  // Character Edit modal state (No Create)
  const [editingChar, setEditingChar] = useState(null);
  const [charForm, setCharForm] = useState({ name: '', gender: 'male', active: true });
  const [savingChar, setSavingChar] = useState(false);

  const [mgmtNotice, setMgmtNotice] = useState(null);

  const showNotice = (msg, type = 'success') => {
    setMgmtNotice({ msg, type });
    setTimeout(() => setMgmtNotice(null), 3500);
  };

  const fetchModUsers = async () => {
    if (!token) return;
    setMgmtLoading(true);
    try {
      const params = new URLSearchParams();
      if (userSearch.trim()) params.set('search', userSearch.trim());
      if (userRoleFilter !== 'all') params.set('role', userRoleFilter);
      const res = await fetch(`/api/moderator/users?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setModUsers(Array.isArray(data) ? data : []);
      }
    } catch (err) {}
    setMgmtLoading(false);
  };

  const fetchModQuizzes = async () => {
    if (!token) return;
    setMgmtLoading(true);
    try {
      const res = await fetch('/api/moderator/quizzes', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setModQuizzes(Array.isArray(data) ? data : []);
      }
    } catch (err) {}
    setMgmtLoading(false);
  };

  const fetchModCharacters = async () => {
    if (!token) return;
    setMgmtLoading(true);
    try {
      const res = await fetch('/api/moderator/characters', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setModCharacters(Array.isArray(data) ? data : []);
      }
    } catch (err) {}
    setMgmtLoading(false);
  };

  useEffect(() => {
    if (!token) return;
    if (activeTab === 'users') fetchModUsers();
    else if (activeTab === 'quizzes') fetchModQuizzes();
    else if (activeTab === 'characters') fetchModCharacters();
  }, [token, activeTab, userRoleFilter]);

  // Load characters registry
  useEffect(() => {
    fetch('/api/characters')
      .then((res) => res.json())
      .then((data) => {
        if (data.characters) {
          const map = {};
          data.characters.forEach((c) => {
            map[c.characterId] = c;
          });
          setCharacterRegistry(map);
        }
      })
      .catch(() => {});
  }, []);

  // Poll active games list every 2000ms when not inspecting a specific game
  useEffect(() => {
    if (!token) return;

    let isMounted = true;
    const fetchActiveGames = async () => {
      try {
        const res = await fetch('/api/games/active', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok && isMounted) {
          const data = await res.json();
          if (Array.isArray(data)) setActiveGames(data);
        }
      } catch (err) {}
    };

    fetchActiveGames();
    const interval = setInterval(fetchActiveGames, 2000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [token]);

  // Poll moderation state for selected game every 1000ms
  useEffect(() => {
    if (!token || !selectedGameId) return;

    let isMounted = true;
    const pollMod = async () => {
      try {
        const res = await fetch(`/api/games/${selectedGameId}/moderation-state`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok && isMounted) {
          const data = await res.json();
          setModerationData(data);
        }
      } catch (err) {}
    };

    pollMod();
    const interval = setInterval(pollMod, 1000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [token, selectedGameId]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setLoginError(null);
    setPortalNotice(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 403 && data.portalUrl) {
          setPortalNotice(data);
          return;
        }
        throw new Error(data.error || 'Login failed');
      }

      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('zync_token', data.token);
      localStorage.setItem('zync_user', JSON.stringify(data.user));
      localStorage.setItem('zync_moderator_token', data.token);
      localStorage.setItem('zync_moderator_user', JSON.stringify(data.user));
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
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
    setToken(null);
    setUser(null);
    setSelectedGameId(null);
    setModerationData(null);
  };

  // Moderation action handlers
  const handleToggleCommenting = async (playerId, canComment) => {
    if (!selectedGameId) return;
    try {
      await fetch('/api/moderation/toggle-commenting', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ gameId: selectedGameId, playerId, canComment })
      });
    } catch (err) {}
  };

  const handleWarnStudent = async (playerId) => {
    if (!selectedGameId) return;
    try {
      await fetch('/api/moderation/warn-student', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          gameId: selectedGameId,
          playerId,
          note: 'Class Monitor strike'
        })
      });
    } catch (err) {}
  };

  const handlePlayerAction = async (playerId, action) => {
    if (!selectedGameId) return;
    try {
      await fetch('/api/moderation/player-action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ gameId: selectedGameId, playerId, action })
      });
    } catch (err) {}
  };

  const handleRemoveComment = async (commentId) => {
    if (!selectedGameId) return;
    try {
      await fetch('/api/moderation/remove-comment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          gameId: selectedGameId,
          commentId,
          note: 'Removed by moderator'
        })
      });
    } catch (err) {}
  };

  const handlePauseResumeGame = async (isPaused) => {
    if (!selectedGameId) return;
    try {
      const endpoint = isPaused ? '/api/moderation/resume' : '/api/moderation/pause';
      await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ gameId: selectedGameId })
      });
    } catch (err) {}
  };

  const handleNextQuestion = async () => {
    if (!selectedGameId) return;
    try {
      await fetch('/api/moderation/next', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ gameId: selectedGameId })
      });
    } catch (err) {}
  };

  const handleEndGame = async () => {
    if (!selectedGameId) return;
    if (!confirm('End this quiz session for all players?')) return;
    try {
      await fetch('/api/moderation/end', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ gameId: selectedGameId })
      });
      setSelectedGameId(null);
    } catch (err) {}
  };

  const handleForceEndRoom = async (gameId, pin) => {
    if (!confirm(`Force end live room PIN ${pin}?`)) return;
    try {
      const res = await fetch('/api/moderation/end', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ gameId })
      });
      if (res.ok) {
        setActiveGames((prev) => prev.filter((g) => g._id !== gameId));
        showNotice(`Ended room PIN ${pin}`);
      }
    } catch (err) {
      showNotice('Failed to end room', 'error');
    }
  };

  const normalizeSingleModRole = (r) => {
    const raw = (r || 'user').toLowerCase();
    if (raw === 'student') return 'user';
    if (raw === 'teacher') return 'presentor';
    if (raw === 'principal') return 'creator';
    return raw;
  };

  const getModUserRoles = (u) => {
    const raw = Array.isArray(u?.roles) && u.roles.length > 0 ? u.roles : [u?.role || 'user'];
    return Array.from(new Set(raw.map(normalizeSingleModRole)));
  };

  const toggleModFormRole = (roleVal) => {
    setEditUserForm((prev) => {
      const current = Array.isArray(prev.roles) ? prev.roles : ['user'];
      if (current.includes(roleVal)) {
        if (current.length <= 1) return prev;
        return { ...prev, roles: current.filter((r) => r !== roleVal) };
      }
      return { ...prev, roles: [...current, roleVal] };
    });
  };

  const openEditUserModal = (targetUser) => {
    setEditingUser(targetUser);
    setEditUserForm({
      roles: getModUserRoles(targetUser),
      canCreateQuiz: targetUser.access?.canCreateQuiz ?? true,
      canPresentSlides: targetUser.access?.canPresentSlides ?? true,
      canModerate: targetUser.access?.canModerate ?? false
    });
  };

  const handleSaveUserRolePermissions = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUser(true);
    try {
      const res = await fetch(`/api/moderator/users/${editingUser._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          roles: editUserForm.roles,
          role: editUserForm.roles[0],
          access: {
            canCreateQuiz: editUserForm.canCreateQuiz,
            canPresentSlides: editUserForm.canPresentSlides,
            canModerate: editUserForm.canModerate
          }
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update user');
      setModUsers((prev) => prev.map((u) => (u._id === editingUser._id ? { ...u, ...data } : u)));
      setEditingUser(null);
      showNotice(`Updated ${editingUser.username || editingUser.name}`);
    } catch (err) {
      showNotice(err.message, 'error');
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (!confirm(`Permanently delete user ${targetUser.username || targetUser.name}? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/moderator/users/${targetUser._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete user');
      setModUsers((prev) => prev.filter((u) => u._id !== targetUser._id));
      showNotice(`Deleted user ${targetUser.username || targetUser.name}`);
    } catch (err) {
      showNotice(err.message, 'error');
    }
  };

  const openEditQuizModal = async (quizSummary) => {
    try {
      const res = await fetch(`/api/moderator/quizzes/${quizSummary._id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load quiz details');
      const details = await res.json();
      setEditingQuiz(details);
      setQuizForm({
        title: details.title || '',
        lobbyCountdown: details.lobbyCountdown ?? 5,
        questionTimeLimit: details.questionTimeLimit || details.questions?.[0]?.timeLimit || 20,
        resultsDuration: details.resultsDuration ?? 6,
        questions: Array.isArray(details.questions) ? details.questions : []
      });
    } catch (err) {
      showNotice(err.message, 'error');
    }
  };

  const handleSaveEditQuiz = async (e) => {
    e.preventDefault();
    if (!editingQuiz) return;
    setSavingQuiz(true);
    try {
      const res = await fetch(`/api/moderator/quizzes/${editingQuiz._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: quizForm.title,
          lobbyCountdown: Number(quizForm.lobbyCountdown),
          questionTimeLimit: Number(quizForm.questionTimeLimit),
          resultsDuration: Number(quizForm.resultsDuration),
          questions: quizForm.questions
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update quiz');
      setEditingQuiz(null);
      fetchModQuizzes();
      showNotice(`Updated quiz "${quizForm.title}"`);
    } catch (err) {
      showNotice(err.message, 'error');
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleDeleteQuiz = async (quiz) => {
    if (!confirm(`Permanently delete quiz "${quiz.title}"? This will also close any active room using it.`)) return;
    try {
      const res = await fetch(`/api/moderator/quizzes/${quiz._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete quiz');
      setModQuizzes((prev) => prev.filter((q) => q._id !== quiz._id));
      showNotice(`Deleted quiz "${quiz.title}"`);
    } catch (err) {
      showNotice(err.message, 'error');
    }
  };

  const openEditCharModal = (char) => {
    setEditingChar(char);
    setCharForm({
      name: char.name || '',
      gender: char.gender || 'male',
      active: char.active !== false
    });
  };

  const handleSaveEditChar = async (e) => {
    e.preventDefault();
    if (!editingChar) return;
    setSavingChar(true);
    try {
      const res = await fetch(`/api/moderator/characters/${editingChar._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(charForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update character');
      setModCharacters((prev) =>
        prev.map((c) => (c._id === editingChar._id ? { ...c, name: charForm.name, gender: charForm.gender, active: charForm.active } : c))
      );
      setEditingChar(null);
      showNotice(`Updated character "${charForm.name}"`);
    } catch (err) {
      showNotice(err.message, 'error');
    } finally {
      setSavingChar(false);
    }
  };

  const handleDeleteCharacter = async (char) => {
    if (!confirm(`Permanently delete character "${char.name}"?`)) return;
    try {
      const res = await fetch(`/api/moderator/characters/${char._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete character');
      setModCharacters((prev) => prev.filter((c) => c._id !== char._id));
      showNotice(`Deleted character "${char.name}"`);
    } catch (err) {
      showNotice(err.message, 'error');
    }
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

  const modPhaseKey = `${selectedGameId ? 'room' : activeTab}`;
  const prevModPhaseRef = useRef(modPhaseKey);
  useEffect(() => {
    if (prevModPhaseRef.current !== modPhaseKey) {
      prevModPhaseRef.current = modPhaseKey;
      window.dispatchEvent(new CustomEvent('zync:warp', { detail: { duration: 550 } }));
    }
  }, [modPhaseKey]);

  const allowedModeratorRoles = ['moderator', 'admin'];
  const userRole = (user?.role || '').toLowerCase();

  // 1. Redirect if unauthenticated
  if (!token) {
    if (window.location.port === '5174') {
      window.location.href = `http://${window.location.hostname}:5172/?redirect=${encodeURIComponent(`http://${window.location.hostname}:5174`)}`;
      return null;
    }
    if (window.location.pathname !== '/' || !window.location.search.includes('redirect')) {
      window.location.href = '/?redirect=/moderator';
      return null;
    }
    return null;
  }

  // Loading state while verifying server session
  if (verifyingAuth) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-white font-mono text-sm">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          <ShinyText text="Loading..." speed={2.5} />
        </div>
      </div>
    );
  }

  // Final check after server verification
  const userRolesList = Array.isArray(user?.roles) ? user.roles.map((r) => String(r).toLowerCase()) : [];
  if (!user || (!allowedModeratorRoles.includes((user.role || '').toLowerCase()) && !userRolesList.some((r) => allowedModeratorRoles.includes(r)))) {
    if (window.location.port === '5174') {
      window.location.href = `http://${window.location.hostname}:5172`;
    } else {
      window.location.href = '/';
    }
    return null;
  }

  const navTabs = [
    { id: 'users', label: 'Users' },
    { id: 'quizzes', label: 'Quizzes' },
    { id: 'characters', label: 'Characters' }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-black text-white relative overflow-x-hidden select-none">
      <Hyperspeed speed={1.35} warpSpeed={34} trailColor="#E4E4E7" />

      {selectedGameId && moderationData ? (() => {
        const { game, quiz, players, comments, logs } = moderationData;
        const isPaused = game?.status === 'paused';

        return (
          <div className="relative z-10 flex flex-col min-h-screen zync-screen-enter">
            <PortalSwitcher current="moderator" currentUser={user} />
            <header className="relative z-10 h-16 flex items-center justify-between px-6 sm:px-8">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSelectedGameId(null)}
                  className="w-10 h-10 rounded-full border border-white/20 text-zinc-300 hover:text-white hover:bg-white/[0.08] transition flex items-center justify-center cursor-pointer"
                  title="Back"
                >
                  <ArrowLeft size={18} />
                </button>
                <span className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full bg-white/[0.06] text-white">
                  PIN {game?.pin}
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handlePauseResumeGame(isPaused)}
                  className={`h-10 px-4 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                    isPaused
                      ? 'bg-white text-black border-white'
                      : 'bg-transparent border-white/25 text-white hover:bg-white/[0.08]'
                  }`}
                >
                  {isPaused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
                  <span>{isPaused ? 'Resume' : 'Pause'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="h-10 px-4 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/25 text-white font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight size={14} />
                </button>

                <button
                  type="button"
                  onClick={handleEndGame}
                  className="h-10 px-4 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/25 text-white font-bold text-xs transition cursor-pointer"
                >
                  End
                </button>

                <button
                  onClick={() => setSelectedGameId(null)}
                  className="h-10 px-4 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/20 text-zinc-300 text-xs font-bold transition cursor-pointer"
                >
                  Exit
                </button>
              </div>
            </header>

            <main className="flex-1 p-6 sm:p-8 max-w-7xl w-full mx-auto space-y-6 z-10 overflow-y-auto">
              <div className="bg-white/[0.02] backdrop-blur-md rounded-3xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-mono uppercase tracking-wider text-zinc-400 font-bold">
                    Status: {game?.status} {isPaused ? '(Paused)' : ''}
                  </span>
                  <h1 className="text-2xl font-black mt-1">
                    <ShinyText text={quiz?.title || 'Live Session'} speed={3} />
                  </h1>
                </div>

                <div className="flex items-center gap-3 text-xs font-mono text-zinc-300">
                  <span className="px-3.5 py-1.5 rounded-full bg-white/[0.05]">
                    Question: {(game?.currentIndex || 0) + 1} / {quiz?.totalQuestions || 1}
                  </span>
                  <span className="px-3.5 py-1.5 rounded-full bg-white/[0.05]">
                    Players: {players?.length || 0}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white/[0.02] backdrop-blur-md rounded-3xl p-6 flex flex-col space-y-4">
                  <div className="flex items-center justify-between pb-2">
                    <h3 className="text-sm font-bold tracking-wider uppercase font-mono">
                      <ShinyText text={`Players (${players?.length || 0})`} speed={3} />
                    </h3>
                  </div>

                  <div className="space-y-2.5 overflow-y-auto max-h-[500px] pr-1">
                    {players && players.length > 0 ? (
                      players.map((p, idx) => (
                        <div
                          key={p._id}
                          className="p-3.5 rounded-2xl bg-white/[0.025] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.05] transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-full border border-white/15 text-zinc-300 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                              #{idx + 1}
                            </span>
                            <CharacterAvatar
                              config={p.avatarConfig}
                              mode="bust"
                              size={38}
                              characterRegistry={characterRegistry}
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate flex items-center gap-2">
                                <span>{p.nickname}</span>
                                {p.canComment === false && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] border border-white/25 text-zinc-300 font-mono">
                                    Muted
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-zinc-400 font-mono">
                                {p.score || 0} pts &bull; Strikes: {p.warningCount || 0}/3
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleCommenting(p._id, p.canComment === false)}
                              className="h-8 px-3 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/20 text-zinc-200 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            >
                              {p.canComment === false ? <Volume2 size={13} /> : <VolumeX size={13} />}
                              <span>{p.canComment === false ? 'Unmute' : 'Mute'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleWarnStudent(p._id)}
                              className="h-8 w-8 rounded-full border border-white/20 hover:border-white/45 text-zinc-300 hover:text-white flex items-center justify-center transition cursor-pointer"
                              title="Warn"
                            >
                              <AlertTriangle size={13} />
                            </button>

                            <button
                              type="button"
                              onClick={() => handlePlayerAction(p._id, 'kick')}
                              className="h-8 w-8 rounded-full border border-white/20 hover:border-white/45 text-zinc-300 hover:text-white flex items-center justify-center transition cursor-pointer"
                              title="Kick"
                            >
                              <UserX size={13} />
                            </button>

                            <button
                              type="button"
                              onClick={() => handlePlayerAction(p._id, 'ban')}
                              className="h-8 w-8 rounded-full border border-white/20 hover:border-white/45 text-zinc-300 hover:text-white flex items-center justify-center transition cursor-pointer"
                              title="Ban"
                            >
                              <Ban size={13} />
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="py-12 text-center text-zinc-500 text-xs">
                        No active players in room yet.
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white/[0.02] backdrop-blur-md rounded-3xl p-6 flex flex-col space-y-4">
                    <h3 className="text-sm font-bold tracking-wider uppercase font-mono">
                      <ShinyText text="Live Comments" speed={3} />
                    </h3>

                    <div className="space-y-2.5 overflow-y-auto max-h-[260px] pr-1">
                      {comments && comments.length > 0 ? (
                        comments.map((c) => (
                          <div
                            key={c._id}
                            className={`p-3 rounded-2xl text-xs transition flex items-start justify-between gap-3 ${
                              c.removed
                                ? 'bg-white/[0.01] opacity-45'
                                : 'bg-white/[0.03]'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-zinc-300 mr-1.5">{c.author}:</span>
                              <span className={c.removed ? 'line-through text-zinc-500' : 'text-white'}>
                                {c.text}
                              </span>
                            </div>

                            {!c.removed && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveComment(c._id)}
                                  className="p-1.5 rounded-full border border-white/20 text-zinc-300 hover:text-white transition cursor-pointer"
                                  title="Delete Comment"
                                >
                                  <Trash2 size={12} />
                                </button>
                                {c.playerId && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleCommenting(c.playerId, false)}
                                    className="p-1.5 rounded-full border border-white/20 text-zinc-300 hover:text-white transition cursor-pointer"
                                    title="Mute Author"
                                  >
                                    <VolumeX size={12} />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="py-8 text-center text-zinc-500 text-xs">
                          No comments yet.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-white/[0.02] backdrop-blur-md rounded-3xl p-6 flex flex-col space-y-4">
                    <h3 className="text-sm font-bold tracking-wider uppercase font-mono">
                      <ShinyText text="Audit Log" speed={3} />
                    </h3>

                    <div className="space-y-2 overflow-y-auto max-h-[180px] text-xs font-mono pr-1">
                      {logs && logs.length > 0 ? (
                        logs.map((log) => (
                          <div key={log._id} className="p-2.5 rounded-xl bg-white/[0.02] text-zinc-300">
                            <span className="text-white font-bold">[{log.action}]</span> {log.note || 'Action taken'}
                          </div>
                        ))
                      ) : (
                        <div className="py-4 text-center text-zinc-500 text-xs">
                          No actions logged yet.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </main>
          </div>
        );
      })() : (
        <div className="relative z-10 flex flex-col min-h-screen">
          <PortalSwitcher current="moderator" currentUser={user} />

          {/* Minimal Header */}
          <header className="fixed top-0 left-0 right-0 z-40 h-16 flex items-center justify-between px-4 md:px-6 pointer-events-none">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="pointer-events-auto min-[900px]:hidden w-11 h-11 rounded-full flex items-center justify-center bg-transparent hover:bg-white/[0.08] border border-white/20 text-zinc-300 hover:text-white cursor-pointer"
              aria-label="Toggle navigation"
            >
              <Menu size={18} strokeWidth={2} />
            </button>
          </header>

          {sidebarOpen && (
            <div
              className="min-[900px]:hidden fixed inset-0 bg-black/75 backdrop-blur-sm z-40"
              onClick={() => setSidebarOpen(false)}
            />
          )}

          {/* Containerless Iconless Sidebar (Users, Quizzes, Characters) */}
          <aside
            className={`fixed top-16 bottom-0 left-0 w-[240px] bg-black/75 min-[900px]:bg-transparent backdrop-blur-2xl min-[900px]:backdrop-blur-none z-40 flex flex-col transition-transform duration-250 ${
              sidebarOpen ? 'translate-x-0' : '-translate-x-full min-[900px]:translate-x-0'
            }`}
          >
            <div className="min-[900px]:hidden flex items-center justify-end p-4">
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center border border-white/20 text-zinc-300 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <nav className="flex-1 px-5 py-6 space-y-3 overflow-y-auto">
              {navTabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full h-12 flex items-center justify-center rounded-full text-base transition-all duration-200 cursor-pointer ${
                      active
                        ? 'bg-white/[0.1] text-white border border-white/35 font-bold'
                        : 'text-zinc-400 hover:text-white border border-white/10 hover:border-white/25 font-medium'
                    }`}
                  >
                    {active ? <ShinyText text={tab.label} speed={3} /> : <span>{tab.label}</span>}
                  </button>
                );
              })}
            </nav>
          </aside>

          {mgmtNotice && (
            <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-full backdrop-blur-2xl border shadow-2xl text-xs font-bold flex items-center gap-2 bg-black/90 border-white/25 text-white">
              <span>{mgmtNotice.msg}</span>
            </div>
          )}

          {/* Main Content */}
          <main className="relative z-10 flex-1 min-[900px]:ml-[240px] pt-20 overflow-y-auto">
            <div className="max-w-6xl p-6 sm:p-10 mx-auto w-full space-y-8">
              {/* TAB 1: CHARACTERS */}
              {activeTab === 'characters' && (
                <div key="mod-characters" className="space-y-8 zync-screen-enter">
                  <div className="flex items-center justify-between">
                    <h1 className="text-4xl sm:text-5xl font-black tracking-tight">
                      <ShinyText text="Characters" speed={3} />
                    </h1>
                    <span className="text-xs font-mono text-zinc-400 px-3.5 py-1.5 rounded-full bg-white/[0.04]">
                      {modCharacters.length} characters
                    </span>
                  </div>

                  {mgmtLoading && modCharacters.length === 0 ? (
                    <div className="py-12 text-center text-xs font-mono text-zinc-400">Loading characters...</div>
                  ) : modCharacters.length === 0 ? (
                    <div className="py-12 text-center text-xs text-zinc-400">
                      No characters found.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
                      {modCharacters.map((c) => (
                        <div
                          key={c._id}
                          className="bg-white/[0.02] hover:bg-white/[0.045] backdrop-blur-md rounded-3xl p-4 flex flex-col items-center justify-between space-y-3 text-center transition"
                        >
                          <div className="w-20 h-20 rounded-2xl bg-black/40 flex items-center justify-center overflow-hidden p-2">
                            {c.svg ? (
                              <div
                                className="w-full h-full flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                                dangerouslySetInnerHTML={{ __html: c.svg }}
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-full border border-white/25 flex items-center justify-center font-black text-white text-lg">
                                {(c.name || 'A').charAt(0)}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 w-full">
                            <div className="text-sm font-bold text-white truncate">{c.name}</div>
                            <div className="text-[11px] font-mono text-zinc-400 truncate">{c.animeName}</div>
                          </div>

                          <div className="w-full flex items-center gap-1.5">
                            <StarBorder
                              as="button"
                              type="button"
                              onClick={() => openEditCharModal(c)}
                              color="#E4E4E7"
                              speed="4s"
                              className="flex-1 cursor-pointer"
                              innerClassName="h-9 flex items-center justify-center gap-1 text-xs font-bold text-white"
                            >
                              <Edit2 size={12} />
                              <span>Edit</span>
                            </StarBorder>
                            <button
                              type="button"
                              onClick={() => handleDeleteCharacter(c)}
                              className="w-9 h-9 rounded-full border border-white/20 hover:border-white/50 text-zinc-400 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
                              title="Delete character"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: QUIZZES */}
              {activeTab === 'quizzes' && (
                <div key="mod-quizzes" className="space-y-8 zync-screen-enter">
                  <div className="flex items-center justify-between">
                    <h1 className="text-4xl sm:text-5xl font-black tracking-tight">
                      <ShinyText text="Quizzes" speed={3} />
                    </h1>
                    <span className="text-xs font-mono text-zinc-400 px-3.5 py-1.5 rounded-full bg-white/[0.04]">
                      {modQuizzes.length} quizzes
                    </span>
                  </div>

                  {mgmtLoading && modQuizzes.length === 0 ? (
                    <div className="py-12 text-center text-xs font-mono text-zinc-400">Loading quizzes...</div>
                  ) : modQuizzes.length === 0 ? (
                    <div className="py-12 text-center text-xs text-zinc-400">
                      No quizzes found.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {modQuizzes.map((q) => (
                        <div
                          key={q._id}
                          className="bg-white/[0.02] hover:bg-white/[0.045] backdrop-blur-md rounded-3xl p-6 flex flex-col justify-between space-y-4 transition"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-mono px-3 py-0.5 rounded-full bg-white/[0.06] text-zinc-300">
                                {q.categoryName}
                              </span>
                              <span className="text-xs font-mono text-zinc-400">{q.questionCount} Qs</span>
                            </div>
                            <h3 className="text-xl font-bold line-clamp-2">
                              <ShinyText text={q.title} speed={3.5} />
                            </h3>
                            <p className="text-xs text-zinc-400 font-mono">
                              By {q.ownerUsername ? `@${q.ownerUsername}` : q.ownerName}
                            </p>
                            <div className="text-[11px] font-mono text-zinc-500 pt-1">
                              {q.lobbyCountdown}s start &bull; {q.questionTimeLimit}s question &bull; {q.resultsDuration}s results
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pt-2">
                            <StarBorder
                              as="button"
                              type="button"
                              onClick={() => openEditQuizModal(q)}
                              color="#E4E4E7"
                              speed="4s"
                              className="flex-1 cursor-pointer"
                              innerClassName="h-10 flex items-center justify-center gap-1.5 text-xs font-bold text-white"
                            >
                              <Edit2 size={13} />
                              <span>Edit</span>
                            </StarBorder>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuiz(q)}
                              className="w-10 h-10 rounded-full border border-white/20 hover:border-white/50 text-zinc-400 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
                              title="Delete Quiz"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: USERS */}
              {activeTab === 'users' && (
                <div key="mod-users" className="space-y-8 zync-screen-enter">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <h1 className="text-4xl sm:text-5xl font-black tracking-tight">
                      <ShinyText text="Users" speed={3} />
                    </h1>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        fetchModUsers();
                      }}
                      className="flex items-center gap-2 w-full sm:w-auto"
                    >
                      <div className="relative flex-1 sm:w-64">
                        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                        <input
                          type="text"
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          placeholder="Search username"
                          className="w-full h-11 pl-10 pr-4 rounded-full bg-white/[0.03] border border-white/15 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/50 backdrop-blur-md"
                        />
                      </div>
                      <StarBorder
                        as="button"
                        type="submit"
                        color="#E4E4E7"
                        speed="4s"
                        className="cursor-pointer"
                        innerClassName="h-11 px-5 text-xs font-bold text-white flex items-center justify-center"
                      >
                        Search
                      </StarBorder>
                    </form>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { label: 'All', value: 'all' },
                      { label: 'Administrator', value: 'admin' },
                      { label: 'Creator', value: 'creator' },
                      { label: 'Presenter', value: 'presentor' },
                      { label: 'Moderator', value: 'moderator' },
                      { label: 'User', value: 'user' }
                    ].map((rf) => (
                      <button
                        key={rf.value}
                        type="button"
                        onClick={() => setUserRoleFilter(rf.value)}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer border ${
                          userRoleFilter === rf.value
                            ? 'bg-white text-black border-white'
                            : 'bg-transparent border-white/15 text-zinc-300 hover:text-white'
                        }`}
                      >
                        {rf.label}
                      </button>
                    ))}
                  </div>

                  {mgmtLoading && modUsers.length === 0 ? (
                    <div className="py-12 text-center text-xs font-mono text-zinc-400">Loading users...</div>
                  ) : modUsers.length === 0 ? (
                    <div className="py-12 text-center text-xs text-zinc-400">
                      No users found.
                    </div>
                  ) : (
                    <div className="bg-white/[0.02] backdrop-blur-md rounded-3xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="text-xs uppercase tracking-wider text-zinc-400">
                              <th className="py-4 px-5 font-semibold">User</th>
                              <th className="py-4 px-4 font-semibold">Roles</th>
                              <th className="py-4 px-4 font-semibold">Registered</th>
                              <th className="py-4 px-4 font-semibold">Last Online</th>
                              <th className="py-4 px-4 font-semibold">Games</th>
                              <th className="py-4 px-5 text-right font-semibold">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.04]">
                            {modUsers.map((u) => {
                              const userRoles = getModUserRoles(u);
                              const isSuperAdmin = u.username === 'pratham';
                              const isSelf = String(u._id) === String(user?.userId || user?._id || user?.id);

                              return (
                                <tr key={u._id} className="h-14 hover:bg-white/[0.03] transition">
                                  <td className="py-3.5 px-5">
                                    <div className="text-sm font-bold text-white flex items-center gap-2">
                                      <span>{u.username || u.name}</span>
                                      {isSuperAdmin && (
                                        <span className="text-[10px] bg-white text-black px-2 py-0.5 rounded-full font-extrabold uppercase tracking-wider">
                                          Super
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <div className="flex flex-wrap gap-1.5">
                                      {userRoles.map((r) => (
                                        <span
                                          key={r}
                                          className="inline-flex px-3 py-0.5 rounded-full text-xs font-semibold bg-white/[0.06] text-zinc-200"
                                        >
                                          {ROLE_LABELS[r] || 'User'}
                                        </span>
                                      ))}
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-4 text-xs font-mono text-zinc-300">
                                    {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'N/A'}
                                  </td>
                                  <td className="py-3.5 px-4 text-xs font-mono text-zinc-300">
                                    {u.lastOnline ? new Date(u.lastOnline).toLocaleDateString() : 'Never'}
                                  </td>
                                  <td className="py-3.5 px-4 text-xs font-mono text-white">
                                    {u.gamesCount || 0} {(u.gamesCount || 0) === 1 ? 'game' : 'games'}
                                  </td>
                                  <td className="py-3.5 px-5 text-right">
                                    <div className="inline-flex items-center gap-2">
                                      <StarBorder
                                        as="button"
                                        type="button"
                                        disabled={isSuperAdmin}
                                        onClick={() => openEditUserModal(u)}
                                        color="#E4E4E7"
                                        speed="4s"
                                        className="cursor-pointer disabled:opacity-30"
                                        innerClassName="h-9 px-4 text-xs font-bold text-white flex items-center gap-1.5"
                                        title="Edit roles"
                                      >
                                        <Sliders size={12} />
                                        <span>Edit</span>
                                      </StarBorder>
                                      <button
                                        type="button"
                                        disabled={isSuperAdmin || isSelf}
                                        onClick={() => handleDeleteUser(u)}
                                        className="h-9 w-9 rounded-full border border-white/20 hover:border-white/50 text-zinc-400 hover:text-white transition flex items-center justify-center cursor-pointer disabled:opacity-30"
                                        title="Delete user"
                                      >
                                        <Trash2 size={14} />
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
                </div>
              )}
            </div>
          </main>

          {/* Edit Role & Permissions Modal */}
          {editingUser && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-2xl flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-white/[0.03] border border-white/15 backdrop-blur-3xl rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-black">
                      <ShinyText text="Edit Roles & Permissions" speed={3} />
                    </h2>
                    <p className="text-xs font-mono text-zinc-400">{editingUser.username || editingUser.name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="w-8 h-8 rounded-full border border-white/20 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleSaveUserRolePermissions} className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2">
                      Roles
                    </label>
                    <div className="grid grid-cols-1 gap-2">
                      {[
                        { value: 'user', label: 'User' },
                        { value: 'presentor', label: 'Presenter' },
                        { value: 'creator', label: 'Creator' },
                        { value: 'moderator', label: 'Moderator' },
                        { value: 'admin', label: 'Administrator' }
                      ].map((r) => {
                        const checked = Array.isArray(editUserForm.roles) && editUserForm.roles.includes(r.value);
                        return (
                          <label
                            key={r.value}
                            className={`flex items-center justify-between px-4 py-2.5 rounded-2xl border cursor-pointer transition ${
                              checked
                                ? 'bg-white/[0.12] border-white/45 text-white'
                                : 'bg-white/[0.03] border-white/10 text-zinc-300 hover:border-white/25'
                            }`}
                          >
                            <span className="text-xs font-bold">{r.label}</span>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleModFormRole(r.value)}
                              className="w-4 h-4 accent-white cursor-pointer"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <div className="text-xs font-mono uppercase tracking-wider text-zinc-400">Permissions</div>

                    {[
                      { key: 'canCreateQuiz', label: 'Can create quizzes' },
                      { key: 'canPresentSlides', label: 'Can present sessions' },
                      { key: 'canModerate', label: 'Can moderate rooms' }
                    ].map((perm) => (
                      <label
                        key={perm.key}
                        className="flex items-center justify-between p-3 rounded-2xl bg-white/[0.03] border border-white/15 cursor-pointer hover:border-white/30"
                      >
                        <span className="text-xs font-semibold text-white">{perm.label}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(editUserForm[perm.key])}
                          onChange={(e) => setEditUserForm({ ...editUserForm, [perm.key]: e.target.checked })}
                          className="w-4 h-4 accent-white cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingUser(null)}
                      className="h-10 px-5 rounded-full border border-white/20 text-zinc-300 hover:text-white text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <StarBorder
                      as="button"
                      type="submit"
                      disabled={savingUser}
                      color="#FFFFFF"
                      speed="3.5s"
                      className="cursor-pointer disabled:opacity-50"
                      innerClassName="h-10 px-6 text-xs font-bold text-white flex items-center justify-center"
                    >
                      {savingUser ? 'Saving...' : 'Save Roles'}
                    </StarBorder>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Edit Quiz Modal */}
          {editingQuiz && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-2xl flex items-center justify-center p-4">
              <div className="w-full max-w-2xl bg-white/[0.03] border border-white/15 backdrop-blur-3xl rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-black">
                      <ShinyText text="Edit Quiz" speed={3} />
                    </h2>
                    <p className="text-xs font-mono text-zinc-400">{editingQuiz.title}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingQuiz(null)}
                    className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleSaveEditQuiz} className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                      Quiz Title
                    </label>
                    <input
                      type="text"
                      required
                      value={quizForm.title}
                      onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                      className="w-full h-11 px-4 rounded-2xl bg-white/[0.04] border border-white/15 text-sm font-semibold text-white focus:outline-none focus:border-white/50"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
                        Start (s)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={quizForm.lobbyCountdown}
                        onChange={(e) => setQuizForm({ ...quizForm, lobbyCountdown: e.target.value })}
                        className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-white/50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
                        Question (s)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={120}
                        value={quizForm.questionTimeLimit}
                        onChange={(e) => setQuizForm({ ...quizForm, questionTimeLimit: e.target.value })}
                        className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-white/50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
                        Results (s)
                      </label>
                      <input
                        type="number"
                        min={2}
                        max={60}
                        value={quizForm.resultsDuration}
                        onChange={(e) => setQuizForm({ ...quizForm, resultsDuration: e.target.value })}
                        className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-white/50"
                      />
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <div className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                      Questions ({quizForm.questions.length})
                    </div>
                    {quizForm.questions.map((q, qIdx) => (
                      <div key={qIdx} className="p-4 rounded-2xl bg-white/[0.02] space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono text-white font-bold">Q{qIdx + 1}</span>
                        </div>
                        <input
                          type="text"
                          value={q.text || ''}
                          onChange={(e) => {
                            const updated = quizForm.questions.map((item, idx) =>
                              idx === qIdx ? { ...item, text: e.target.value } : item
                            );
                            setQuizForm({ ...quizForm, questions: updated });
                          }}
                          placeholder="Question text"
                          className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-white/50"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(q.options || []).map((opt, optIdx) => {
                            const isCorrect = Number(q.correctIndex) === optIdx;
                            return (
                              <div key={optIdx} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updated = quizForm.questions.map((item, idx) =>
                                      idx === qIdx ? { ...item, correctIndex: optIdx } : item
                                    );
                                    setQuizForm({ ...quizForm, questions: updated });
                                  }}
                                  className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-black border cursor-pointer transition ${
                                    isCorrect
                                      ? 'bg-white border-white text-black'
                                      : 'bg-transparent border-white/25 text-zinc-400 hover:text-white'
                                  }`}
                                  title="Mark as correct option"
                                >
                                  {['A', 'B', 'C', 'D'][optIdx] || optIdx + 1}
                                </button>
                                <input
                                  type="text"
                                  value={opt || ''}
                                  onChange={(e) => {
                                    const updated = quizForm.questions.map((item, idx) => {
                                      if (idx !== qIdx) return item;
                                      const nextOpts = [...(item.options || [])];
                                      nextOpts[optIdx] = e.target.value;
                                      return { ...item, options: nextOpts };
                                    });
                                    setQuizForm({ ...quizForm, questions: updated });
                                  }}
                                  className="w-full h-9 px-3 rounded-xl bg-white/[0.04] border border-white/15 text-xs text-white focus:outline-none focus:border-white/50"
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingQuiz(null)}
                      className="h-10 px-5 rounded-full border border-white/20 text-zinc-300 hover:text-white text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <StarBorder
                      as="button"
                      type="submit"
                      disabled={savingQuiz}
                      color="#FFFFFF"
                      speed="3.5s"
                      className="cursor-pointer disabled:opacity-50"
                      innerClassName="h-10 px-6 text-xs font-bold text-white flex items-center justify-center"
                    >
                      {savingQuiz ? 'Saving...' : 'Save Quiz'}
                    </StarBorder>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Edit Character Modal */}
          {editingChar && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-2xl flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-white/[0.03] border border-white/15 backdrop-blur-3xl rounded-3xl p-6 shadow-2xl space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-black">
                      <ShinyText text="Edit Character" speed={3} />
                    </h2>
                    <p className="text-xs font-mono text-zinc-400">{editingChar.name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingChar(null)}
                    className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleSaveEditChar} className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                      Character Name
                    </label>
                    <input
                      type="text"
                      required
                      value={charForm.name}
                      onChange={(e) => setCharForm({ ...charForm, name: e.target.value })}
                      className="w-full h-11 px-4 rounded-2xl bg-white/[0.04] border border-white/15 text-sm font-semibold text-white focus:outline-none focus:border-white/50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                      Gender
                    </label>
                    <select
                      value={charForm.gender}
                      onChange={(e) => setCharForm({ ...charForm, gender: e.target.value })}
                      className="w-full h-11 px-4 rounded-2xl bg-[#0D0D10] border border-white/15 text-sm font-semibold text-white focus:outline-none focus:border-white/50"
                    >
                      <option value="male" className="bg-[#0B0B0D]">Male</option>
                      <option value="female" className="bg-[#0B0B0D]">Female</option>
                      <option value="neutral" className="bg-[#0B0B0D]">Neutral</option>
                    </select>
                  </div>

                  <label className="flex items-center justify-between p-3 rounded-2xl bg-white/[0.03] border border-white/15 cursor-pointer hover:border-white/30">
                    <span className="text-xs font-semibold text-white">Visible in Lobby Selection</span>
                    <input
                      type="checkbox"
                      checked={Boolean(charForm.active)}
                      onChange={(e) => setCharForm({ ...charForm, active: e.target.checked })}
                      className="w-4 h-4 accent-white cursor-pointer"
                    />
                  </label>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingChar(null)}
                      className="h-10 px-5 rounded-full border border-white/20 text-zinc-300 hover:text-white text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <StarBorder
                      as="button"
                      type="submit"
                      disabled={savingChar}
                      color="#FFFFFF"
                      speed="3.5s"
                      className="cursor-pointer disabled:opacity-50"
                      innerClassName="h-10 px-6 text-xs font-bold text-white flex items-center justify-center"
                    >
                      {savingChar ? 'Saving...' : 'Save Character'}
                    </StarBorder>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
