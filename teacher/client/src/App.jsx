import React, { useState, useEffect, useRef } from 'react';
import AvatarSvg from './components/AvatarSvg';
import CharacterAvatar from './components/CharacterAvatar';
import StarBorder from './components/reactbits/StarBorder';
import ShinyText from './components/reactbits/ShinyText';
import Squares from './components/reactbits/Squares';
import PortalSwitcher from './components/PortalSwitcher';
import {
  Triangle,
  Square,
  Circle,
  Diamond,
  Play,
  Plus,
  LogOut,
  Users,
  Award,
  ChevronRight,
  CheckCircle2,
  ArrowLeft,
  Clock,
  Sparkles,
  ExternalLink,
  Zap,
  Timer,
  Check,
  X,
  Trash2,
  Presentation,
  ShieldCheck,
  UserCheck,
  UserX,
  Pause,
  MessageSquare,
  Edit,
  TrendingUp,
  TrendingDown,
  Crown,
  History,
  BarChart3,
  Eye,
  HelpCircle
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
    leftCars: [0x34d399, 0x10b981, 0x059669],
    rightCars: [0x5eead4, 0x14b8a6, 0x0d9488],
    sticks: 0x34d399
  }
};

function getStoredZyncToken() {
  return (
    localStorage.getItem('zync_token') ||
    localStorage.getItem('zync_teacher_token') ||
    localStorage.getItem('zync_admin_token') ||
    localStorage.getItem('zync_creator_token') ||
    localStorage.getItem('zync_principal_token') ||
    localStorage.getItem('zync_moderator_token') ||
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
        localStorage.setItem('zync_teacher_token', qToken);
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
      const saved = localStorage.getItem('zync_user') || localStorage.getItem('zync_teacher_user');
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

  // Verify server session and Presentor role permissions
  useEffect(() => {
    async function verifyTeacherAccess() {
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
        const allowedRoles = ['presentor', 'teacher', 'admin'];
        if (allowedRoles.includes(role)) {
          setUser(data.user);
          localStorage.setItem('zync_token', currentToken);
          localStorage.setItem('zync_user', JSON.stringify(data.user));
          setVerifyingAuth(false);
        } else {
          // Block unauthorized role and redirect to student pad
          if (window.location.port === '5173') {
            window.location.href = `http://${window.location.hostname}:5172`;
          } else {
            window.location.href = '/';
          }
        }
      } catch (err) {
        setVerifyingAuth(false);
      }
    }

    verifyTeacherAccess();
  }, [token]);

  // Presentor dashboard state
  const [dashboardTab, setDashboardTab] = useState('present'); // 'present' | 'history'
  const [quizzes, setQuizzes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeGameId, setActiveGameId] = useState(null);
  const [gameState, setGameState] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Presenter Quiz History & Session Report state
  const [historySessions, setHistorySessions] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  // Character registry & student selection for projector showcase
  const [characterRegistry, setCharacterRegistry] = useState({});
  const [selectedStudentId, setSelectedStudentId] = useState(null);

  // Live podium comments
  const [danmakuComments, setDanmakuComments] = useState([]);

  // New Quiz form state
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newLobbyCountdown, setNewLobbyCountdown] = useState(5);
  const [newQuestionTime, setNewQuestionTime] = useState(20);
  const [newResultsDuration, setNewResultsDuration] = useState(6);
  const [newQuestions, setNewQuestions] = useState([
    {
      text: 'What does REST stand for?',
      options: [
        'Representational State Transfer',
        'Real-time Encrypted Socket Transmission',
        'Relational Schema Table',
        'Routing Endpoint System Tools'
      ],
      correctIndex: 0,
      timeLimit: 20
    }
  ]);

  // Edit Quiz form state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingQuizId, setEditingQuizId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editLobbyCountdown, setEditLobbyCountdown] = useState(5);
  const [editQuestionTime, setEditQuestionTime] = useState(20);
  const [editResultsDuration, setEditResultsDuration] = useState(6);

  // Load characters registry from MongoDB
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

  const loadHistory = async () => {
    if (!token) return;
    setHistoryLoading(true);
    try {
      const res = await fetch('/api/games/history', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setHistorySessions(Array.isArray(data.history) ? data.history : []);
      }
    } catch (err) {
    } finally {
      setHistoryLoading(false);
    }
  };

  const loadSessionReport = async (gameId) => {
    if (!token || !gameId) return;
    setReportLoading(true);
    try {
      const res = await fetch(`/api/games/${gameId}/report`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSelectedReport(data);
      }
    } catch (err) {
    } finally {
      setReportLoading(false);
    }
  };

  // Load quizzes and categories when logged in
  useEffect(() => {
    if (!token) return;

    fetch('/api/quizzes', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setQuizzes(data);
      })
      .catch(() => {});

    fetch('/api/categories', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setCategories(data);
          if (data.length > 0) setNewCategory(data[0]._id);
        }
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    if (token && !activeGameId && dashboardTab === 'history') {
      loadHistory();
    }
  }, [token, activeGameId, dashboardTab]);

  // Auto-select first player when players change if none selected or selected player left
  useEffect(() => {
    if (gameState?.players && gameState.players.length > 0) {
      if (!selectedStudentId || !gameState.players.find((p) => p._id === selectedStudentId)) {
        setSelectedStudentId(gameState.players[0]._id);
      }
    }
  }, [gameState?.players, selectedStudentId]);

  // Clock-synced smooth timer + SSE real-time updates
  const serverOffsetRef = useRef(0);
  const [liveTickNow, setLiveTickNow] = useState(() => Date.now());
  const [leaderboardSettled, setLeaderboardSettled] = useState(false);

  useEffect(() => {
    if (!activeGameId) return;
    const tick = setInterval(() => {
      setLiveTickNow(Date.now());
    }, 100);
    return () => clearInterval(tick);
  }, [activeGameId]);

  useEffect(() => {
    if (gameState?.game?.status === 'results') {
      setLeaderboardSettled(false);
      const timer = setTimeout(() => setLeaderboardSettled(true), 550);
      return () => clearTimeout(timer);
    }
    setLeaderboardSettled(false);
  }, [gameState?.game?.status, gameState?.game?.currentIndex]);

  // Real-time SSE sync + fallback polling for active game state
  useEffect(() => {
    if (!token || !activeGameId) return;

    let isMounted = true;
    const pollHostState = async () => {
      try {
        const res = await fetch(`/api/games/${activeGameId}/host-state`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.serverNow) {
            serverOffsetRef.current = data.serverNow - Date.now();
          }
          if (isMounted) setGameState(data);
        }
      } catch (err) {}
    };

    pollHostState();
    const interval = setInterval(pollHostState, 1500);

    let es = null;
    try {
      es = new EventSource(`/api/games/${activeGameId}/events`);
      es.onmessage = (event) => {
        if (!isMounted) return;
        try {
          const payload = JSON.parse(event.data);
          if (payload.serverNow) {
            serverOffsetRef.current = payload.serverNow - Date.now();
          }
          setLiveTickNow(Date.now());
          pollHostState();
        } catch (err) {
          pollHostState();
        }
      };
    } catch (err) {}

    return () => {
      isMounted = false;
      clearInterval(interval);
      if (es) es.close();
    };
  }, [token, activeGameId]);

  // Poll live comments when quiz ends
  useEffect(() => {
    if (!activeGameId || gameState?.game?.status !== 'ended') return;

    let isMounted = true;
    const pollComments = async () => {
      try {
        const res = await fetch(`/api/comments?gameId=${activeGameId}`);
        if (res.ok) {
          const data = await res.json();
          if (isMounted && Array.isArray(data)) {
            setDanmakuComments(data);
          }
        }
      } catch (err) {}
    };

    pollComments();
    const interval = setInterval(pollComments, 2000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [activeGameId, gameState?.game?.status]);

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
      localStorage.setItem('zync_teacher_token', data.token);
      localStorage.setItem('zync_teacher_user', JSON.stringify(data.user));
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
    setActiveGameId(null);
    setGameState(null);
  };

  // Launch Host Session
  const handleHostQuiz = async (quizId) => {
    try {
      const res = await fetch('/api/games/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ quizId })
      });

      const data = await res.json();
      if (res.ok && data.game) {
        setActiveGameId(data.game._id);
        setGameState({
          game: data.game,
          quiz: data.quiz,
          totalPlayers: 0,
          players: []
        });
      } else {
        alert(data.error || 'Failed to start game session');
      }
    } catch (err) {
      alert('Failed to launch game');
    }
  };

  // Game Control Handlers
  const handleStartGame = async (bypass = false) => {
    if (!activeGameId) return;
    await fetch(`/api/games/${activeGameId}/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ bypass })
    });
  };

  const handleBypassGame = async () => {
    if (!activeGameId) return;
    await fetch(`/api/games/${activeGameId}/bypass`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  };

  const handleRevealResults = async () => {
    if (!activeGameId) return;
    await fetch(`/api/games/${activeGameId}/reveal`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  };

  const handleNextQuestion = async () => {
    if (!activeGameId) return;
    await fetch(`/api/games/${activeGameId}/next`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  };

  const handleEndGame = async () => {
    if (!activeGameId) return;
    await fetch(`/api/games/${activeGameId}/end`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  };

  const handleCreateQuiz = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newCategory) return;

    try {
      const qTime = Number(newQuestionTime) || 20;
      const res = await fetch('/api/quizzes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: newTitle.trim(),
          categoryId: newCategory,
          questions: newQuestions.map((q) => ({ ...q, timeLimit: qTime })),
          lobbyCountdown: newLobbyCountdown === '' ? 5 : Number(newLobbyCountdown),
          questionTimeLimit: qTime,
          resultsDuration: newResultsDuration === '' ? 6 : Number(newResultsDuration)
        })
      });

      if (res.ok) {
        const created = await res.json();
        setQuizzes([created, ...quizzes]);
        setShowCreateModal(false);
        setNewTitle('');
        setNewLobbyCountdown(5);
        setNewQuestionTime(20);
        setNewResultsDuration(6);
      }
    } catch (err) {
      alert('Failed to save quiz');
    }
  };

  const handleOpenEditQuiz = (q) => {
    setEditingQuizId(q._id);
    setEditTitle(q.title);
    setEditCategory(q.categoryId?._id || q.categoryId || (categories[0]?._id || ''));
    setEditLobbyCountdown(q.lobbyCountdown !== undefined ? q.lobbyCountdown : 5);
    setEditQuestionTime(q.questionTimeLimit || q.questions?.[0]?.timeLimit || 20);
    setEditResultsDuration(q.resultsDuration !== undefined ? q.resultsDuration : 6);
    setShowEditModal(true);
  };

  const handleSaveEditQuiz = async (e) => {
    e.preventDefault();
    if (!editTitle.trim() || !editCategory || !editingQuizId) return;

    try {
      const res = await fetch(`/api/quizzes/${editingQuizId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: editTitle.trim(),
          categoryId: editCategory,
          lobbyCountdown: editLobbyCountdown === '' ? 5 : Number(editLobbyCountdown),
          questionTimeLimit: Number(editQuestionTime) || 20,
          resultsDuration: editResultsDuration === '' ? 6 : Number(editResultsDuration)
        })
      });

      if (res.ok) {
        const updated = await res.json();
        setQuizzes(quizzes.map((q) => (q._id === updated._id ? updated : q)));
        setShowEditModal(false);
        setEditingQuizId(null);
      }
    } catch (err) {
      alert('Failed to update quiz settings');
    }
  };

  const handleDeleteQuiz = async (id) => {
    if (!confirm('Are you sure you want to delete this quiz?')) return;
    try {
      const res = await fetch(`/api/quizzes/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setQuizzes(quizzes.filter((q) => q._id !== id));
      }
    } catch (err) {}
  };

  const allowedTeacherRoles = ['presentor', 'teacher', 'admin'];
  const userRole = (user?.role || '').toLowerCase();

  // 1. Redirect if unauthenticated
  if (!token) {
    if (window.location.port === '5173') {
      window.location.href = `http://${window.location.hostname}:5172/?redirect=${encodeURIComponent(`http://${window.location.hostname}:5173`)}`;
      return null;
    }
    if (window.location.pathname !== '/' || !window.location.search.includes('redirect')) {
      window.location.href = '/?redirect=/presentor';
      return null;
    }
    return null;
  }

  // 2. Loading state while verifying server session
  if (verifyingAuth) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-white font-mono text-sm">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
          <span>Verifying Presentor access...</span>
        </div>
      </div>
    );
  }

  // 4. Final check after server verification
  if (!user || !allowedTeacherRoles.includes((user.role || '').toLowerCase())) {
    if (window.location.port === '5173') {
      window.location.href = `http://${window.location.hostname}:5172`;
    } else {
      window.location.href = '/';
    }
    return null;
  }

  // 2. Active Quiz Arena (Projector Fullscreen Experience)
  if (activeGameId && gameState) {
    const { game, currentQuestion, optionCounts, answeredCount, totalPlayers, topLeaderboard, players } = gameState;

    return (
      <div className="h-screen flex flex-col bg-black text-white relative overflow-hidden select-none">
        {/* Universal Top-Center Shiny ZYNC + Top-Right Settings Pod (Settings hidden after quiz starts) */}
        <PortalSwitcher current="presentor" currentUser={user} hideSettings={game.status !== 'lobby'} />

        {/* Minimal Floating Back Button on Top-Left (Matches Settings Gear Style) */}
        <div className="fixed top-3.5 left-4 z-50">
          <button
            type="button"
            onClick={() => {
              if (confirm('Leave arena view? The game session will remain active.')) {
                setActiveGameId(null);
              }
            }}
            className="w-11 h-11 rounded-2xl bg-[#121214]/90 hover:bg-[#1f1f24] border border-white/20 hover:border-white/40 backdrop-blur-2xl shadow-2xl flex items-center justify-center text-white/80 hover:text-white transition-all cursor-pointer active:scale-95"
            title="Back to Quizzes"
          >
            <ArrowLeft size={20} />
          </button>
        </div>

        {/* React Bits: Squares Interactive Drift Grid (Emerald Cubic Theme) */}
        <Squares
          direction="diagonal"
          speed={0.35}
          squareSize={44}
          borderColor="rgba(255, 255, 255, 0.04)"
          hoverFillColor="rgba(52, 211, 153, 0.22)"
        />

        {/* Ambient Spotlight Aura */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-emerald-500/10 rounded-full blur-[180px] pointer-events-none z-1" />

        {/* Dynamic Projector Body */}
        <main className="relative z-10 flex-1 flex flex-col pt-16 pb-6 px-6 sm:px-8 max-w-7xl w-full mx-auto min-h-0">
          {/* State: Lobby or Countdown */}
          {(game.status === 'lobby' || game.status === 'countdown') && (() => {
            const selectedStudent = (players && players.find((p) => p._id === selectedStudentId)) || players?.[0];
            const selectedCharId = selectedStudent?.avatarConfig?.presetOutfit || 'naruto';
            const selectedCharData = characterRegistry[selectedCharId] || {
              name: 'Student Hero',
              animeName: 'Anime Universe',
              color: '#34D399'
            };
            const isCountdown = game.status === 'countdown';
            const syncedNowMs = liveTickNow + serverOffsetRef.current;
            const cDuration = Number(gameState.countdownDuration || game.countdownDuration || 5);
            const countdownRemaining = isCountdown && game.countdownStartedAt
              ? Math.max(0, Math.ceil(cDuration - (syncedNowMs - new Date(game.countdownStartedAt).getTime()) / 1000))
              : (gameState.countdownRemaining !== undefined ? gameState.countdownRemaining : cDuration);

            return (
              <div className="flex-1 flex flex-col justify-between gap-5 min-h-0">
                {/* Centered Prominent Room Code Display */}
                <div className="flex flex-col items-center justify-center text-center pt-1 shrink-0">
                  <div className="inline-flex flex-col items-center px-10 py-4 rounded-3xl bg-white/[0.03] backdrop-blur-2xl border border-emerald-500/30 shadow-[0_0_50px_rgba(16,185,129,0.12)]">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-[0.35em] text-emerald-400/90 mb-1">
                      Room Code
                    </span>
                    <span className="text-5xl sm:text-6xl font-black font-mono tracking-[0.28em] text-white pl-[0.28em] drop-shadow-[0_0_25px_rgba(52,211,153,0.35)]">
                      {game.pin}
                    </span>
                  </div>
                </div>

                {/* Main 2-Column Split: Left = Scrollable Joined List, Right = Selected Character & Username */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-0">
                  {/* Left Column (5 cols): Scrollable Joined Players List */}
                  <div className="lg:col-span-5 bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-3xl p-5 sm:p-6 flex flex-col shadow-2xl min-h-0">
                    <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3 shrink-0">
                      <div className="flex items-center gap-2.5">
                        <Users size={18} className="text-emerald-400" />
                        <h3 className="text-sm font-bold tracking-wider uppercase font-mono text-white">
                          Joined ({players?.length || 0})
                        </h3>
                      </div>
                    </div>

                    {/* Scrollable list */}
                    <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-0">
                      {players && players.length > 0 ? (
                        players.map((p) => {
                          const isSelected = p._id === selectedStudent?._id;
                          const pCharId = p.avatarConfig?.presetOutfit || 'naruto';
                          const pChar = characterRegistry[pCharId];

                          return (
                            <button
                              key={p._id}
                              type="button"
                              onClick={() => setSelectedStudentId(p._id)}
                              className={`w-full flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer text-left ${
                                isSelected
                                  ? 'bg-emerald-500/15 border-emerald-500/60 shadow-[0_0_20px_rgba(52,211,153,0.18)] ring-1 ring-emerald-500/40'
                                  : 'bg-white/[0.04] border-white/5 hover:border-white/20 hover:bg-white/[0.08]'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="shrink-0">
                                  <CharacterAvatar
                                    config={p.avatarConfig}
                                    mode="bust"
                                    size={42}
                                    characterRegistry={characterRegistry}
                                  />
                                </div>

                                <div className="min-w-0">
                                  <div className="text-sm font-bold text-white truncate">
                                    {p.nickname}
                                  </div>
                                </div>
                              </div>

                              <ChevronRight
                                size={18}
                                className={`shrink-0 transition-transform ${
                                  isSelected ? 'text-emerald-400 translate-x-1' : 'text-neutral-500'
                                }`}
                              />
                            </button>
                          );
                        })
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center p-8 text-neutral-400 space-y-3">
                          <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center">
                            <Users size={24} className="text-neutral-500" />
                          </div>
                          <p className="text-sm font-semibold text-white/80">Waiting for players to join...</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Column (7 cols): Character Avatar + Username + Character Name */}
                  <div className="lg:col-span-7 bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-3xl p-6 flex flex-col items-center justify-center text-center relative overflow-hidden shadow-2xl min-h-0">
                    {selectedStudent ? (
                      <>
                        {/* Ambient Character Radial Glow */}
                        <div
                          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full blur-[120px] pointer-events-none opacity-30 transition-colors duration-500"
                          style={{ backgroundColor: selectedCharData?.color || '#34D399' }}
                        />

                        {/* Character Avatar with Pedestal Glow */}
                        <div className="relative flex flex-col items-center z-10">
                          <div
                            className="absolute bottom-2 w-64 h-12 rounded-[100%] blur-2xl pointer-events-none opacity-70 transition-colors duration-500"
                            style={{
                              backgroundColor: selectedCharData?.color ? `${selectedCharData.color}60` : 'rgba(52, 211, 153, 0.5)'
                            }}
                          />
                          <div className="absolute bottom-3 w-44 h-5 bg-white/20 rounded-[100%] blur-md pointer-events-none" />

                          <CharacterAvatar
                            config={selectedStudent.avatarConfig}
                            mode="fullBody"
                            size={270}
                            characterRegistry={characterRegistry}
                          />
                        </div>

                        {/* Username & Character Name */}
                        <div className="z-10 w-full pt-3 space-y-0.5">
                          <h2 className="text-3xl sm:text-4xl font-black text-white tracking-wide">
                            {selectedStudent.nickname}
                          </h2>
                          <p
                            className="text-sm sm:text-base font-extrabold tracking-wider"
                            style={{ color: selectedCharData?.color || '#34D399' }}
                          >
                            {selectedCharData?.name || selectedCharId}
                          </p>
                        </div>
                      </>
                    ) : (
                      <div className="text-center space-y-3 z-10">
                        <div className="w-16 h-16 rounded-full bg-white/[0.04] border border-white/10 flex items-center justify-center mx-auto">
                          <Users size={28} className="text-neutral-500" />
                        </div>
                        <p className="text-sm text-neutral-400 max-w-xs">
                          Click any joined player on the left to view their character
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom-Right Action Area: Frosted Glass Pill Start Button (Matching User Leave Style) */}
                <div className="flex items-center justify-end gap-4 shrink-0">
                  {isCountdown ? (
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-3 px-5 h-11 rounded-2xl bg-sky-500/15 border border-sky-400/35 backdrop-blur-2xl">
                        <Timer size={18} className="text-sky-400 animate-spin" />
                        <span className="text-sm font-bold text-white">
                          Starting in <span className="font-mono text-sky-300 text-base">{countdownRemaining}s</span>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleBypassGame}
                        className="group flex items-center gap-2 h-11 px-5 rounded-2xl bg-white/[0.06] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/40 text-white/80 hover:text-amber-300 font-bold text-xs transition-all cursor-pointer shadow-lg active:scale-95 backdrop-blur-xl"
                      >
                        <Zap size={15} className="group-hover:scale-110 transition-transform" />
                        <span>Start Now</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartGame(false)}
                      disabled={!players || players.length === 0}
                      className={`group flex items-center gap-2.5 h-12 px-6 rounded-2xl bg-white/[0.06] border border-white/10 font-bold text-sm transition-all shadow-lg backdrop-blur-xl ${
                        !players || players.length === 0
                          ? 'opacity-35 cursor-not-allowed text-white/50'
                          : 'hover:bg-emerald-500/15 hover:border-emerald-500/40 text-white/85 hover:text-emerald-300 cursor-pointer active:scale-95'
                      }`}
                    >
                      <Play size={16} className="text-emerald-400 group-hover:translate-x-0.5 transition-transform" />
                      <span>Start Quiz</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* State: Active Question (iOS Style, Top-Center Timer, Floating Question, A/B/C/D Options, Auto-Reveal) */}
          {game.status === 'question' && currentQuestion && (() => {
            const syncedNowMs = liveTickNow + serverOffsetRef.current;
            const qLimit = Number(gameState.questionTimeLimit || currentQuestion.timeLimit || 20);
            const qElapsed = game.questionStartedAt
              ? Math.max(0, (syncedNowMs - new Date(game.questionStartedAt).getTime()) / 1000)
              : 0;
            const qRemainingExact = Math.max(0, qLimit - qElapsed);
            const qSecondsLeft = Math.ceil(qRemainingExact);
            const qPct = Math.max(0, Math.min(100, (qRemainingExact / qLimit) * 100));

            const timerAccent =
              qSecondsLeft <= 4
                ? 'text-[#FF453A]'
                : qSecondsLeft <= 8
                ? 'text-[#FF9F0A]'
                : 'text-white';
            const barColor =
              qSecondsLeft <= 4
                ? 'bg-[#FF453A]'
                : qSecondsLeft <= 8
                ? 'bg-[#FF9F0A]'
                : 'bg-[#30D158]';

            const optionStyles = [
              { letter: 'A', label: currentQuestion.options[0], accent: '#FF453A', tint: 'from-[#FF453A]/20 to-[#FF453A]/5', border: 'border-[#FF453A]/35', badgeBg: 'bg-[#FF453A]' },
              { letter: 'B', label: currentQuestion.options[1], accent: '#0A84FF', tint: 'from-[#0A84FF]/20 to-[#0A84FF]/5', border: 'border-[#0A84FF]/35', badgeBg: 'bg-[#0A84FF]' },
              { letter: 'C', label: currentQuestion.options[2], accent: '#FF9F0A', tint: 'from-[#FF9F0A]/20 to-[#FF9F0A]/5', border: 'border-[#FF9F0A]/35', badgeBg: 'bg-[#FF9F0A]' },
              { letter: 'D', label: currentQuestion.options[3], accent: '#30D158', tint: 'from-[#30D158]/20 to-[#30D158]/5', border: 'border-[#30D158]/35', badgeBg: 'bg-[#30D158]' }
            ];

            return (
              <div className="flex-1 flex flex-col justify-between gap-4 min-h-0">
                {/* Top-Center Floating Timer Card (Matches Lobby Room Code Spot) */}
                <div className="flex flex-col items-center justify-center text-center pt-1 shrink-0">
                  <div className="inline-flex flex-col items-center min-w-[290px] sm:min-w-[340px] px-8 py-3.5 rounded-[28px] bg-white/[0.07] backdrop-blur-3xl border border-white/[0.15] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_20px_50px_rgba(0,0,0,0.5)]">
                    <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60 mb-1">
                      <span>Question {(game.currentIndex || 0) + 1} of {gameState.quiz?.totalQuestions || 1}</span>
                      <span className="w-1 h-1 rounded-full bg-white/30" />
                      <span className="text-emerald-300/90 tabular-nums">{answeredCount}/{totalPlayers} answered</span>
                    </div>

                    <div className={`text-4xl sm:text-5xl font-bold tracking-tight tabular-nums leading-none my-0.5 transition-colors ${timerAccent}`}>
                      {qSecondsLeft}s
                    </div>

                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mt-2.5">
                      <div
                        className={`h-full rounded-full transition-all duration-100 ease-linear ${barColor}`}
                        style={{ width: `${qPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Center Floating Question Text (No Container Box) */}
                <div className="flex-1 flex items-center justify-center px-4 text-center min-h-0">
                  <h2 className="max-w-5xl text-3xl sm:text-5xl lg:text-[52px] font-bold tracking-tight text-white leading-[1.15] drop-shadow-[0_6px_28px_rgba(0,0,0,0.65)]">
                    {currentQuestion.text}
                  </h2>
                </div>

                {/* Bottom 2x2 iOS Frosted A / B / C / D Option Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-2 shrink-0">
                  {optionStyles.map((opt, idx) => (
                    <div
                      key={idx}
                      className={`p-5 sm:p-6 rounded-[26px] bg-gradient-to-br ${opt.tint} backdrop-blur-3xl border ${opt.border} flex items-center gap-4 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_14px_34px_rgba(0,0,0,0.4)]`}
                    >
                      <div
                        className={`w-12 h-12 rounded-[16px] ${opt.badgeBg} flex items-center justify-center shrink-0 text-white font-extrabold text-xl shadow-lg`}
                        style={{ boxShadow: `0 6px 18px ${opt.accent}55` }}
                      >
                        {opt.letter}
                      </div>
                      <span className="text-lg sm:text-xl font-semibold tracking-tight leading-snug text-white/95 line-clamp-2">
                        {opt.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* State: Results ("Results" + Question #, Animated Swapping Top Leaderboard Above, 2x2 A/B/C/D Answer Grid Below) */}
          {game.status === 'results' && currentQuestion && (() => {
            const syncedNowMs = liveTickNow + serverOffsetRef.current;
            const rDuration = Number(gameState.resultsDuration || 6);
            const rElapsed = game.resultsStartedAt
              ? Math.max(0, (syncedNowMs - new Date(game.resultsStartedAt).getTime()) / 1000)
              : 0;
            const rRemainingExact = Math.max(0, rDuration - rElapsed);
            const rSecondsLeft = Math.ceil(rRemainingExact);
            const rPct = Math.max(0, Math.min(100, (rRemainingExact / rDuration) * 100));

            const totalQuestions = gameState.quiz?.totalQuestions || 1;
            const currentQNum = (game.currentIndex || 0) + 1;
            const isLastQuestion = currentQNum >= totalQuestions;

            // Compute initial slot index by prevRank so rows smoothly slide & swap to new rank
            const topRows = (topLeaderboard || []).slice(0, 5);
            const prevSortedIds = [...topRows]
              .sort((a, b) => (a.prevRank ?? a.rank ?? 99) - (b.prevRank ?? b.rank ?? 99))
              .map((item) => String(item._id));

            const ROW_HEIGHT = 54;
            const ROW_GAP = 10;
            const ROW_STRIDE = ROW_HEIGHT + ROW_GAP;

            const resultOptions = [
              { letter: 'A', label: currentQuestion.options[0], count: optionCounts[0] || 0, accent: '#FF453A', tint: 'from-[#FF453A]/20 to-[#FF453A]/5', border: 'border-[#FF453A]/35', badgeBg: 'bg-[#FF453A]' },
              { letter: 'B', label: currentQuestion.options[1], count: optionCounts[1] || 0, accent: '#0A84FF', tint: 'from-[#0A84FF]/20 to-[#0A84FF]/5', border: 'border-[#0A84FF]/35', badgeBg: 'bg-[#0A84FF]' },
              { letter: 'C', label: currentQuestion.options[2], count: optionCounts[2] || 0, accent: '#FF9F0A', tint: 'from-[#FF9F0A]/20 to-[#FF9F0A]/5', border: 'border-[#FF9F0A]/35', badgeBg: 'bg-[#FF9F0A]' },
              { letter: 'D', label: currentQuestion.options[3], count: optionCounts[3] || 0, accent: '#30D158', tint: 'from-[#30D158]/20 to-[#30D158]/5', border: 'border-[#30D158]/35', badgeBg: 'bg-[#30D158]' }
            ];

            return (
              <div className="flex-1 flex flex-col justify-between gap-4 min-h-0">
                {/* Top: "Results" + Question Number + Auto-Advance Timer (No Header Line, No Question Text) */}
                <div className="flex flex-col items-center justify-center text-center pt-1 shrink-0">
                  <div className="inline-flex flex-col items-center min-w-[290px] sm:min-w-[350px] px-8 py-3 rounded-[28px] bg-white/[0.07] backdrop-blur-3xl border border-white/[0.15] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_20px_50px_rgba(0,0,0,0.5)]">
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg sm:text-xl font-bold tracking-tight text-white">Results</span>
                      <span className="w-1 h-1 rounded-full bg-white/30" />
                      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/60">
                        Question {currentQNum} of {totalQuestions}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-xs font-medium text-white/70">
                        {isLastQuestion ? 'Final results in' : 'Next question in'}
                      </span>
                      <span className="text-xl sm:text-2xl font-bold tabular-nums text-[#30D158]">
                        {rSecondsLeft}s
                      </span>
                    </div>

                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mt-2">
                      <div
                        className="h-full rounded-full bg-[#30D158] transition-all duration-100 ease-linear"
                        style={{ width: `${rPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Middle / Above Options: Animated Swapping Leaderboard */}
                <div className="flex-1 bg-white/[0.06] backdrop-blur-3xl rounded-[28px] border border-white/[0.14] p-5 sm:p-6 flex flex-col shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_20px_50px_rgba(0,0,0,0.45)] min-h-0 overflow-hidden">
                  <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3 shrink-0">
                    <h3 className="text-sm font-semibold tracking-tight text-white/90">
                      Top Leaderboard
                    </h3>
                    <Award size={18} className="text-[#FF9F0A]" />
                  </div>

                  <div className="flex-1 overflow-y-auto min-h-0">
                    {topRows.length > 0 ? (
                      <div
                        className="relative w-full"
                        style={{ height: `${Math.max(ROW_HEIGHT, topRows.length * ROW_STRIDE - ROW_GAP)}px` }}
                      >
                        {topRows.map((lb, newSlot) => {
                          const prevSlot = Math.max(0, prevSortedIds.indexOf(String(lb._id)));
                          const displaySlot = leaderboardSettled ? newSlot : prevSlot;
                          const displayRank = leaderboardSettled ? (lb.rank || newSlot + 1) : (lb.prevRank || prevSlot + 1);
                          const displayScore = leaderboardSettled ? lb.score : (lb.prevScore ?? lb.score);
                          const delta = lb.rankDelta || 0;
                          const movedUp = leaderboardSettled && delta > 0;
                          const movedDown = leaderboardSettled && delta < 0;

                          return (
                            <div
                              key={lb._id}
                              style={{
                                height: `${ROW_HEIGHT}px`,
                                transform: `translateY(${displaySlot * ROW_STRIDE}px)`,
                                transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1), background-color 450ms ease, border-color 450ms ease'
                              }}
                              className={`absolute inset-x-0 top-0 flex items-center justify-between px-4 rounded-2xl border ${
                                movedUp
                                  ? 'bg-[#30D158]/18 border-[#30D158]/50 shadow-[0_8px_28px_rgba(48,209,88,0.18)] z-20'
                                  : displaySlot === 0
                                  ? 'bg-[#FFD60A]/12 border-[#FFD60A]/35 z-10'
                                  : 'bg-white/[0.04] border-white/[0.08] z-1'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs tabular-nums shrink-0 transition-colors ${
                                    displayRank === 1
                                      ? 'bg-[#FFD60A] text-black shadow-md shadow-[#FFD60A]/30'
                                      : displayRank === 2
                                      ? 'bg-slate-200 text-black'
                                      : displayRank === 3
                                      ? 'bg-[#FF9F0A] text-black'
                                      : 'bg-white/[0.1] text-white/85'
                                  }`}
                                >
                                  {displayRank}
                                </span>

                                <CharacterAvatar
                                  config={lb.avatarConfig}
                                  mode="bust"
                                  size={34}
                                  characterRegistry={characterRegistry}
                                />

                                <span className="font-semibold text-sm sm:text-base text-white truncate">
                                  {lb.nickname}
                                </span>

                                {movedUp && (
                                  <span className="inline-flex items-center gap-0.5 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#30D158]/25 text-[#30D158] border border-[#30D158]/40 shrink-0">
                                    <TrendingUp size={12} /> +{delta}
                                  </span>
                                )}
                                {movedDown && (
                                  <span className="inline-flex items-center gap-0.5 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FF453A]/20 text-[#FF453A] border border-[#FF453A]/35 shrink-0">
                                    <TrendingDown size={12} /> {delta}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-3 shrink-0 ml-2">
                                {leaderboardSettled && (lb.roundPoints || 0) > 0 && (
                                  <span className="text-xs font-semibold tabular-nums text-emerald-300/90">
                                    +{lb.roundPoints}
                                  </span>
                                )}
                                <span className="font-bold text-sm sm:text-base tabular-nums text-white">
                                  {displayScore} pts
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="h-full flex items-center justify-center text-sm text-white/40 py-6">
                        No players ranked yet
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom 2x2 Options Grid (Same A, B Top Row; C, D Bottom Row Format as Question Screen) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-2 shrink-0">
                  {resultOptions.map((opt, idx) => {
                    const isCorrect = idx === currentQuestion.correctIndex;
                    return (
                      <div
                        key={idx}
                        className={`p-5 sm:p-6 rounded-[26px] backdrop-blur-3xl border flex items-center justify-between gap-4 transition-all ${
                          isCorrect
                            ? 'bg-gradient-to-br from-[#30D158]/30 to-[#30D158]/10 border-[#30D158] ring-2 ring-[#30D158]/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_16px_40px_rgba(48,209,88,0.25)]'
                            : `bg-gradient-to-br ${opt.tint} ${opt.border} opacity-40`
                        }`}
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <div
                            className={`w-12 h-12 rounded-[16px] flex items-center justify-center shrink-0 text-white font-extrabold text-xl shadow-lg ${
                              isCorrect ? 'bg-[#30D158]' : opt.badgeBg
                            }`}
                          >
                            {opt.letter}
                          </div>
                          <span className="text-lg sm:text-xl font-semibold tracking-tight leading-snug text-white line-clamp-2">
                            {opt.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isCorrect && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#30D158] text-black text-xs font-bold shadow-md">
                              <Check size={13} className="stroke-[3]" />
                              Correct
                            </span>
                          )}
                          <span className="text-xs font-semibold tabular-nums px-2.5 py-1 rounded-full bg-black/30 text-white/85">
                            {opt.count}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* State: Final Results (No Header, No "Championship Podium"/"Quiz Completed", 1st/2nd/3rd+ Placements & Exit) */}
          {game.status === 'ended' && (() => {
            const rankings = (gameState.fullLeaderboard && gameState.fullLeaderboard.length > 0)
              ? gameState.fullLeaderboard
              : (topLeaderboard || []);
            const first = rankings[0];
            const second = rankings[1];
            const third = rankings[2];
            const rest = rankings.slice(3);

            const formatOrdinal = (n) => {
              const s = ['th', 'st', 'nd', 'rd'];
              const v = n % 100;
              return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
            };

            return (
              <div className="flex-1 flex flex-col justify-between gap-4 py-2 min-h-0">
                {/* Clean Centered Title Only (No Header Bar, No Championship/Completed Labels) */}
                <div className="text-center pt-1 shrink-0">
                  <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                    Final Results
                  </h1>
                </div>

                {/* Top 3 Visual Podium */}
                <div className="flex items-end justify-center gap-4 sm:gap-6 max-w-3xl mx-auto w-full shrink-0 pt-2">
                  {/* 2nd Place */}
                  {second && (
                    <div className="flex-1 flex flex-col items-center gap-1.5 max-w-[200px]">
                      <CharacterAvatar
                        config={second.avatarConfig}
                        mode="bust"
                        size={56}
                        characterRegistry={characterRegistry}
                      />
                      <div className="font-semibold text-sm truncate max-w-[140px] text-white">{second.nickname}</div>
                      <div className="text-xs font-semibold tabular-nums text-white/65">{second.score} pts</div>
                      <div className="w-full h-24 bg-gradient-to-t from-slate-600/80 to-slate-400/90 rounded-t-[24px] flex items-center justify-center font-bold text-xl text-black shadow-xl border-t border-slate-200/70">
                        2nd
                      </div>
                    </div>
                  )}

                  {/* 1st Place */}
                  {first && (
                    <div className="flex-1 flex flex-col items-center gap-1.5 max-w-[220px]">
                      <Crown size={26} className="text-[#FFD60A] drop-shadow-[0_0_12px_rgba(255,214,10,0.6)]" />
                      <CharacterAvatar
                        config={first.avatarConfig}
                        mode="bust"
                        size={72}
                        characterRegistry={characterRegistry}
                      />
                      <div className="font-bold text-base truncate max-w-[160px] text-[#FFD60A]">
                        {first.nickname}
                      </div>
                      <div className="text-xs font-bold tabular-nums text-[#30D158]">{first.score} pts</div>
                      <div className="w-full h-32 bg-gradient-to-t from-amber-500 to-[#FFD60A] rounded-t-[24px] flex items-center justify-center font-extrabold text-3xl text-black shadow-2xl shadow-amber-500/25 border-t border-yellow-200">
                        1st
                      </div>
                    </div>
                  )}

                  {/* 3rd Place */}
                  {third && (
                    <div className="flex-1 flex flex-col items-center gap-1.5 max-w-[200px]">
                      <CharacterAvatar
                        config={third.avatarConfig}
                        mode="bust"
                        size={50}
                        characterRegistry={characterRegistry}
                      />
                      <div className="font-semibold text-sm truncate max-w-[140px] text-white">{third.nickname}</div>
                      <div className="text-xs font-semibold tabular-nums text-white/65">{third.score} pts</div>
                      <div className="w-full h-20 bg-gradient-to-t from-amber-900/90 to-[#FF9F0A]/80 rounded-t-[24px] flex items-center justify-center font-bold text-lg text-black shadow-xl border-t border-amber-400/50">
                        3rd
                      </div>
                    </div>
                  )}
                </div>

                {/* Remaining Placements (4th, 5th, 6th, etc.) */}
                {rest.length > 0 && (
                  <div className="flex-1 max-w-3xl w-full mx-auto bg-white/[0.05] backdrop-blur-2xl border border-white/12 rounded-[24px] p-3.5 overflow-y-auto space-y-2 min-h-0">
                    {rest.map((p, idx) => {
                      const place = idx + 4;
                      return (
                        <div
                          key={p._id}
                          className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-10 text-xs font-bold tabular-nums text-white/60 shrink-0">
                              {formatOrdinal(place)}
                            </span>
                            <CharacterAvatar
                              config={p.avatarConfig}
                              mode="bust"
                              size={30}
                              characterRegistry={characterRegistry}
                            />
                            <span className="font-semibold text-sm text-white truncate">{p.nickname}</span>
                          </div>
                          <span className="text-xs font-bold tabular-nums text-white/80 shrink-0 ml-2">
                            {p.score} pts
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Bottom Exit Button */}
                <div className="flex justify-center pt-1 pb-2 shrink-0">
                  <StarBorder
                    as="button"
                    type="button"
                    onClick={() => {
                      setActiveGameId(null);
                      setGameState(null);
                      setSelectedStudentId(null);
                    }}
                    color="#10B981"
                    speed="3.5s"
                    className="cursor-pointer active:scale-95 transition-transform shadow-2xl"
                    innerClassName="h-12 px-10 bg-[#141416]/90 hover:bg-[#1C1C1E] text-white font-bold text-sm flex items-center gap-2 border border-white/15"
                  >
                    <ArrowLeft size={16} />
                    <span>Exit</span>
                  </StarBorder>
                </div>
              </div>
            );
          })()}
        </main>
      </div>
    );
  }

  // 3. Presentor Dashboard View
  return (
    <div className="min-h-screen flex flex-col bg-black text-white relative overflow-hidden select-none">
      {/* React Bits: Squares Interactive Drift Grid (Emerald Aesthetic) */}
      <Squares
        direction="diagonal"
        speed={0.35}
        squareSize={44}
        borderColor="rgba(255, 255, 255, 0.04)"
        hoverFillColor="rgba(52, 211, 153, 0.22)"
      />

      {/* Ambient Top Spotlight */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[700px] bg-emerald-500/10 rounded-full blur-[180px] pointer-events-none z-1" />

      {/* Fixed Top-Right Unified ZYNC Control Pod */}
      <PortalSwitcher current="presentor" currentUser={user} />

      {/* Top Navbar */}
      <header className="relative z-10 h-16 flex items-center justify-between px-6 sm:px-8 bg-[#121214]/85 backdrop-blur-2xl border-b border-white/10">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-black shadow-md shadow-emerald-500/30">
              <Presentation size={18} strokeWidth={2} />
            </div>
            <span className="text-lg font-black tracking-tight text-white flex items-center gap-1.5">
              <ShinyText text="ZYNC" speed={3} />
              <span className="text-xs font-mono font-bold tracking-widest uppercase px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Presenter
              </span>
            </span>
          </div>

          {/* Module Switcher: Present | History */}
          <div className="flex bg-white/[0.05] p-1 rounded-2xl border border-white/10">
            <button
              type="button"
              onClick={() => {
                setDashboardTab('present');
                setSelectedReport(null);
              }}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                dashboardTab === 'present'
                  ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-black shadow-md font-black'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Play size={13} />
              <span>Present</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDashboardTab('history');
                setSelectedReport(null);
              }}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                dashboardTab === 'history'
                  ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-black shadow-md font-black'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <History size={13} />
              <span>History</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content: Present vs History */}
      <main className="flex-1 p-6 sm:p-8 max-w-6xl w-full mx-auto space-y-6 z-10 overflow-y-auto">
        {dashboardTab === 'present' ? (
          <>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">Present Quizzes</h1>
                <p className="text-xs sm:text-sm text-white/50 font-medium">
                  Launch live classroom quiz games with automated universal timers
                </p>
              </div>
            </div>

            {/* Quizzes Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {quizzes.length > 0 ? (
                quizzes.map((q) => (
                  <div
                    key={q._id}
                    className="bg-white/[0.03] backdrop-blur-2xl rounded-3xl p-6 border border-white/10 hover:border-emerald-500/40 transition shadow-2xl flex flex-col justify-between group space-y-5"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase tracking-wider font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          {q.categoryId?.name || 'General'}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleOpenEditQuiz(q)}
                            className="p-1.5 text-neutral-500 hover:text-white transition rounded-lg hover:bg-white/10"
                            title="Edit Quiz Settings"
                          >
                            <Edit size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteQuiz(q._id)}
                            className="p-1.5 text-neutral-500 hover:text-rose-400 transition rounded-lg hover:bg-rose-500/10"
                            title="Delete Quiz"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      <h3 className="text-lg font-bold text-white group-hover:text-emerald-300 transition line-clamp-1">
                        {q.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400 font-mono">
                        <span className="flex items-center gap-1">
                          <Clock size={13} />
                          <span>{q.questions?.length || 0} Qs</span>
                        </span>
                        <span className="flex items-center gap-1 text-emerald-300/90">
                          <Timer size={13} />
                          <span>{q.lobbyCountdown ?? 5}s start</span>
                        </span>
                        <span>{q.questionTimeLimit || q.questions?.[0]?.timeLimit || 20}s / Q</span>
                        <span>{q.resultsDuration ?? 6}s res</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleHostQuiz(q._id)}
                      className="w-full h-12 bg-white/[0.06] hover:bg-emerald-500 hover:text-black border border-white/10 hover:border-emerald-500 text-white font-extrabold rounded-2xl transition active:scale-95 flex items-center justify-center gap-2 cursor-pointer text-sm shadow-lg shadow-black/40"
                    >
                      <Play size={16} />
                      <span>Launch Arena</span>
                    </button>
                  </div>
                ))
              ) : (
                <div className="col-span-full py-16 text-center text-neutral-500 space-y-3">
                  <Presentation size={36} className="mx-auto text-neutral-600" />
                  <p className="text-sm">No quizzes found. Create quizzes in the Creator module to present them here.</p>
                </div>
              )}
            </div>
          </>
        ) : (
          /* TAB 2: PRESENTER HISTORY & SESSION ANALYTICS */
          <div className="space-y-6">
            {!selectedReport ? (
              <>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">Quiz History</h1>
                    <p className="text-xs sm:text-sm text-white/50 font-medium">
                      Inspect past sessions, joined participants, per-question answer picks, unanswered counts, and final standings
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={loadHistory}
                    className="h-10 px-4 rounded-2xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-bold text-white/80 hover:text-white transition cursor-pointer"
                  >
                    Refresh
                  </button>
                </div>

                {historyLoading || reportLoading ? (
                  <div className="py-20 flex flex-col items-center justify-center gap-3 text-white/60">
                    <div className="w-6 h-6 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                    <span className="text-xs font-mono">
                      {reportLoading ? 'Loading detailed quiz report...' : 'Loading quiz history...'}
                    </span>
                  </div>
                ) : historySessions.length === 0 ? (
                  <div className="py-20 text-center bg-white/[0.03] border border-white/10 rounded-3xl space-y-3">
                    <History size={38} className="mx-auto text-neutral-600" />
                    <h3 className="text-base font-bold text-white">No Quiz Sessions Yet</h3>
                    <p className="text-xs text-neutral-400 max-w-md mx-auto">
                      Host a quiz in the Present tab and completed or live sessions will appear here with full analytics.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {historySessions.map((item) => (
                      <div
                        key={item._id}
                        className="bg-white/[0.04] backdrop-blur-2xl rounded-3xl p-6 border border-white/10 hover:border-emerald-500/40 transition shadow-2xl flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-white/[0.08] text-white/85">
                              PIN {item.pin}
                            </span>
                            <span className={`text-[11px] font-bold uppercase px-2.5 py-1 rounded-full border ${
                              item.status === 'ended'
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                            }`}>
                              {item.status}
                            </span>
                          </div>

                          <div>
                            <h3 className="text-xl font-bold text-white line-clamp-1">{item.quizTitle}</h3>
                            <p className="text-xs text-neutral-400 mt-0.5">
                              {new Date(item.endedAt || item.createdAt).toLocaleString()}
                            </p>
                          </div>

                          <div className="grid grid-cols-3 gap-2 pt-1">
                            <div className="p-2.5 rounded-2xl bg-black/40 border border-white/5 text-center">
                              <div className="text-[10px] font-mono uppercase text-neutral-400">Joined</div>
                              <div className="text-base font-bold tabular-nums text-white mt-0.5">{item.participantCount}</div>
                            </div>
                            <div className="p-2.5 rounded-2xl bg-black/40 border border-white/5 text-center">
                              <div className="text-[10px] font-mono uppercase text-neutral-400">Questions</div>
                              <div className="text-base font-bold tabular-nums text-white mt-0.5">{item.totalQuestions}</div>
                            </div>
                            <div className="p-2.5 rounded-2xl bg-black/40 border border-white/5 text-center">
                              <div className="text-[10px] font-mono uppercase text-neutral-400">Accuracy</div>
                              <div className="text-base font-bold tabular-nums text-emerald-400 mt-0.5">{item.accuracyRate}%</div>
                            </div>
                          </div>

                          {item.winner && (
                            <div className="flex items-center justify-between px-3.5 py-2 rounded-2xl bg-amber-400/10 border border-amber-400/25 text-xs">
                              <span className="flex items-center gap-1.5 font-semibold text-amber-300">
                                <Crown size={14} />
                                <span>Winner: {item.winner.nickname}</span>
                              </span>
                              <span className="font-bold tabular-nums text-white">{item.winner.score} pts</span>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => loadSessionReport(item._id)}
                          className="w-full h-11 rounded-2xl bg-white/[0.06] hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-500/40 text-white/90 hover:text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer active:scale-95"
                        >
                          <BarChart3 size={15} />
                          <span>View Detailed Stats</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              /* DETAILED SESSION REPORT DRILL-DOWN */
              <div className="space-y-6 pb-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedReport(null)}
                      className="w-10 h-10 rounded-2xl bg-white/[0.06] hover:bg-white/15 border border-white/10 flex items-center justify-center text-white transition cursor-pointer active:scale-95 shrink-0"
                    >
                      <ArrowLeft size={18} />
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                          {selectedReport.session.quizTitle}
                        </h1>
                        <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-white/10 text-white/80">
                          PIN {selectedReport.session.pin}
                        </span>
                      </div>
                      <p className="text-xs text-white/50 mt-0.5">
                        Hosted by {selectedReport.session.hostName} &bull; {new Date(selectedReport.session.endedAt || selectedReport.session.createdAt).toLocaleString()} &bull; {selectedReport.session.questionTimeLimit}s / question
                      </p>
                    </div>
                  </div>
                </div>

                {/* Top Summary KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="p-4 rounded-2xl bg-white/[0.05] border border-white/10">
                    <div className="text-[11px] font-mono uppercase text-neutral-400">Participants</div>
                    <div className="text-2xl font-bold tabular-nums text-white mt-1">
                      {selectedReport.session.totalParticipants}
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/[0.05] border border-white/10">
                    <div className="text-[11px] font-mono uppercase text-neutral-400">Questions</div>
                    <div className="text-2xl font-bold tabular-nums text-white mt-1">
                      {selectedReport.session.totalQuestions}
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/[0.05] border border-white/10">
                    <div className="text-[11px] font-mono uppercase text-neutral-400">Accuracy</div>
                    <div className="text-2xl font-bold tabular-nums text-[#30D158] mt-1">
                      {selectedReport.session.overallAccuracy}%
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/[0.05] border border-white/10">
                    <div className="text-[11px] font-mono uppercase text-neutral-400">Avg Speed</div>
                    <div className="text-2xl font-bold tabular-nums text-sky-400 mt-1">
                      {(selectedReport.session.avgResponseMs / 1000).toFixed(1)}s
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/[0.05] border border-white/10">
                    <div className="text-[11px] font-mono uppercase text-neutral-400">Unanswered</div>
                    <div className="text-2xl font-bold tabular-nums text-amber-400 mt-1">
                      {selectedReport.session.totalUnansweredSlots}
                    </div>
                  </div>
                </div>

                {/* Final Standings & Participants */}
                <div className="bg-white/[0.04] backdrop-blur-2xl rounded-3xl border border-white/10 p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <Award size={18} className="text-[#FFD60A]" />
                      <span>Participants & Final Results</span>
                    </h2>
                    <span className="text-xs font-mono text-white/60">
                      {selectedReport.participants.length} joined
                    </span>
                  </div>

                  {selectedReport.participants.length === 0 ? (
                    <p className="text-sm text-neutral-400 py-4 text-center">No participants joined this session.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-white/10 text-[11px] font-mono uppercase text-neutral-400">
                            <th className="py-2.5 px-3">Rank</th>
                            <th className="py-2.5 px-3">Participant</th>
                            <th className="py-2.5 px-3 text-right">Score</th>
                            <th className="py-2.5 px-3 text-center">Correct</th>
                            <th className="py-2.5 px-3 text-center">Wrong</th>
                            <th className="py-2.5 px-3 text-center">Unanswered</th>
                            <th className="py-2.5 px-3 text-right">Accuracy</th>
                            <th className="py-2.5 px-3 text-right">Avg Speed</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {selectedReport.participants.map((p) => (
                            <tr key={p._id} className="hover:bg-white/[0.03]">
                              <td className="py-3 px-3 font-bold tabular-nums">
                                <span className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs ${
                                  p.rank === 1 ? 'bg-[#FFD60A] text-black' : p.rank === 2 ? 'bg-slate-200 text-black' : p.rank === 3 ? 'bg-[#FF9F0A] text-black' : 'bg-white/10 text-white/80'
                                }`}>
                                  {p.rank}
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-2.5">
                                  <CharacterAvatar
                                    config={p.avatarConfig}
                                    mode="bust"
                                    size={30}
                                    characterRegistry={characterRegistry}
                                  />
                                  <span className="font-semibold text-white">{p.nickname}</span>
                                </div>
                              </td>
                              <td className="py-3 px-3 text-right font-bold tabular-nums text-[#30D158]">{p.score} pts</td>
                              <td className="py-3 px-3 text-center tabular-nums text-emerald-300">{p.correctCount}</td>
                              <td className="py-3 px-3 text-center tabular-nums text-rose-300">{p.wrongCount}</td>
                              <td className="py-3 px-3 text-center tabular-nums text-amber-300">{p.unansweredCount}</td>
                              <td className="py-3 px-3 text-right tabular-nums text-white/85">{p.accuracy}%</td>
                              <td className="py-3 px-3 text-right tabular-nums text-white/60">
                                {p.avgTimeMs > 0 ? `${(p.avgTimeMs / 1000).toFixed(2)}s` : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Per-Question Answer Breakdown */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <HelpCircle size={18} className="text-emerald-400" />
                      <span>Per-Question Stats & Option Choices</span>
                    </h2>
                  </div>

                  {selectedReport.questionStats.map((qs) => (
                    <div
                      key={qs.questionIndex}
                      className="bg-white/[0.04] backdrop-blur-2xl rounded-3xl border border-white/10 p-6 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold uppercase text-emerald-400">
                              Question {qs.questionNumber}
                            </span>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-[#30D158]/20 text-[#30D158] font-bold">
                              Correct: {qs.correctLetter}
                            </span>
                          </div>
                          <h3 className="text-base sm:text-lg font-bold text-white">{qs.text}</h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-semibold tabular-nums">
                          <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                            Answered: {qs.answeredCount}/{selectedReport.session.totalParticipants}
                          </span>
                          <span className={`px-3 py-1 rounded-full border ${
                            qs.unansweredCount > 0
                              ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                              : 'bg-white/5 border-white/10 text-white/60'
                          }`}>
                            Unanswered: {qs.unansweredCount}
                          </span>
                          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/75">
                            Accuracy: {qs.accuracyRate}%
                          </span>
                        </div>
                      </div>

                      {/* 2x2 A/B/C/D Option Selection Breakdown */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {qs.options.map((opt) => {
                          const colors = ['#FF453A', '#0A84FF', '#FF9F0A', '#30D158'];
                          const hex = colors[opt.index] || '#5E5CE6';
                          return (
                            <div
                              key={opt.index}
                              className={`p-4 rounded-2xl border space-y-2 ${
                                opt.isCorrect
                                  ? 'bg-[#30D158]/12 border-[#30D158]/50'
                                  : 'bg-white/[0.03] border-white/[0.08]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                                    style={{ backgroundColor: opt.isCorrect ? '#30D158' : hex }}
                                  >
                                    {opt.letter}
                                  </span>
                                  <span className="text-sm font-semibold text-white truncate">{opt.text}</span>
                                  {opt.isCorrect && <Check size={14} className="text-[#30D158] shrink-0 stroke-[3]" />}
                                </div>
                                <span className="text-xs font-bold tabular-nums text-white/85 shrink-0">
                                  {opt.count} ({opt.percentage}%)
                                </span>
                              </div>

                              <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${opt.percentage}%`,
                                    backgroundColor: opt.isCorrect ? '#30D158' : hex
                                  }}
                                />
                              </div>

                              {opt.chosenBy.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {opt.chosenBy.map((u, i) => (
                                    <span
                                      key={i}
                                      className="text-[11px] px-2 py-0.5 rounded-full bg-black/40 border border-white/10 text-white/80"
                                    >
                                      {u.nickname}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {qs.unansweredBy && qs.unansweredBy.length > 0 && (
                        <div className="px-4 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-400/25 flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-amber-300">Did not answer ({qs.unansweredBy.length}):</span>
                          {qs.unansweredBy.map((name, i) => (
                            <span key={i} className="px-2 py-0.5 rounded-full bg-black/40 text-amber-200 border border-amber-400/20">
                              {name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal: Create Quiz */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
          <div className="bg-[#121214] border border-white/10 rounded-3xl p-8 max-w-lg w-full space-y-6 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h2 className="text-xl font-bold text-white">Create New Quiz</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-neutral-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateQuiz} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase text-neutral-400">Title</label>
                <input
                  type="text"
                  placeholder="e.g. Modern Fullstack Architecture"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-emerald-400"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase text-neutral-400">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl bg-[#1e1e24] border border-white/10 text-white focus:outline-none focus:border-emerald-400"
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono uppercase text-neutral-400">Start (s)</label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={newLobbyCountdown}
                    onChange={(e) => setNewLobbyCountdown(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-white/5 border border-white/10 text-white font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono uppercase text-neutral-400">Question (s)</label>
                  <input
                    type="number"
                    min="5"
                    max="120"
                    value={newQuestionTime}
                    onChange={(e) => setNewQuestionTime(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-white/5 border border-white/10 text-white font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono uppercase text-neutral-400">Results (s)</label>
                  <input
                    type="number"
                    min="2"
                    max="60"
                    value={newResultsDuration}
                    onChange={(e) => setNewResultsDuration(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-white/5 border border-white/10 text-white font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="h-12 px-6 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-12 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs shadow-lg shadow-emerald-500/20"
                >
                  Create Quiz
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Quiz */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
          <div className="bg-[#121214] border border-white/10 rounded-3xl p-8 max-w-lg w-full space-y-6 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h2 className="text-xl font-bold text-white">Edit Quiz Settings</h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-neutral-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveEditQuiz} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase text-neutral-400">Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-emerald-400"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase text-neutral-400">Category</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl bg-[#1e1e24] border border-white/10 text-white focus:outline-none focus:border-emerald-400"
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono uppercase text-neutral-400">Start (s)</label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={editLobbyCountdown}
                    onChange={(e) => setEditLobbyCountdown(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-white/5 border border-white/10 text-white font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono uppercase text-neutral-400">Question (s)</label>
                  <input
                    type="number"
                    min="5"
                    max="120"
                    value={editQuestionTime}
                    onChange={(e) => setEditQuestionTime(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-white/5 border border-white/10 text-white font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono uppercase text-neutral-400">Results (s)</label>
                  <input
                    type="number"
                    min="2"
                    max="60"
                    value={editResultsDuration}
                    onChange={(e) => setEditResultsDuration(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-white/5 border border-white/10 text-white font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="h-12 px-6 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-12 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs shadow-lg shadow-emerald-500/20"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
