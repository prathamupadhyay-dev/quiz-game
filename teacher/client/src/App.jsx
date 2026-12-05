import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import AvatarSvg from './components/AvatarSvg';
import CharacterAvatar from './components/CharacterAvatar';
import StarBorder from './components/reactbits/StarBorder';
import ShinyText from './components/reactbits/ShinyText';
import Hyperspeed from './components/reactbits/Hyperspeed';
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
  HelpCircle,
  Menu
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
        const roles = Array.isArray(data.user?.roles) ? data.user.roles.map((r) => String(r).toLowerCase()) : [];
        const allowedRoles = ['presentor', 'teacher', 'admin', 'creator', 'principal'];
        if (allowedRoles.includes(role) || roles.some((r) => allowedRoles.includes(r))) {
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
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
  const [joinQrDataUrl, setJoinQrDataUrl] = useState('');

  useEffect(() => {
    QRCode.toDataURL('https://zync-quiz.vercel.app', {
      width: 380,
      margin: 2,
      color: { dark: '#000000', light: '#FFFFFF' }
    })
      .then((url) => setJoinQrDataUrl(url))
      .catch(() => {});
  }, []);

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

  const presenterPhaseKey = activeGameId && gameState?.game
    ? `arena-${gameState.game.status}-${gameState.game.currentIndex ?? 0}`
    : `dash-${dashboardTab}-${selectedReport ? 'report' : 'list'}`;
  const prevPresenterPhaseRef = useRef(presenterPhaseKey);
  useEffect(() => {
    if (prevPresenterPhaseRef.current !== presenterPhaseKey) {
      prevPresenterPhaseRef.current = presenterPhaseKey;
      window.dispatchEvent(new CustomEvent('zync:warp', { detail: { duration: 550 } }));
    }
  }, [presenterPhaseKey]);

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

  if (verifyingAuth) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-white font-mono text-sm">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          <span>Loading...</span>
        </div>
      </div>
    );
  }

  // Final check after server verification
  const teacherAllowed = ['presentor', 'teacher', 'admin', 'creator', 'principal'];
  const userRolesList = Array.isArray(user?.roles) ? user.roles.map((r) => String(r).toLowerCase()) : [];
  if (!user || (!teacherAllowed.includes((user.role || '').toLowerCase()) && !userRolesList.some((r) => teacherAllowed.includes(r)))) {
    if (window.location.port === '5173') {
      window.location.href = `http://${window.location.hostname}:5172`;
    } else {
      window.location.href = '/';
    }
    return null;
  }

  const renderContent = () => {
    // Active Quiz Arena (Projector Fullscreen Experience)
    if (activeGameId && gameState) {
      const { game, currentQuestion, optionCounts, answeredCount, totalPlayers, topLeaderboard, players } = gameState;

      return (
        <div className="relative z-10 h-screen flex flex-col text-white select-none zync-screen-enter">
          <PortalSwitcher
            current="presentor"
            currentUser={user}
            hideSettings={game.status !== 'lobby'}
            hideBrand={game.status !== 'lobby'}
          />

          {/* Minimal Floating Back Button */}
          <div className="fixed top-3.5 left-4 z-50">
            <button
              type="button"
              onClick={() => {
                if (confirm('Leave arena view? The game session will remain active.')) {
                  setActiveGameId(null);
                }
              }}
              className="w-11 h-11 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/20 hover:border-white/45 backdrop-blur-xl flex items-center justify-center text-zinc-300 hover:text-white transition-all cursor-pointer active:scale-95"
              title="Back"
            >
              <ArrowLeft size={18} />
            </button>
          </div>

          <main className="relative z-10 flex-1 flex flex-col pt-16 pb-6 px-6 sm:px-10 max-w-7xl w-full mx-auto min-h-0">
            {/* State: Lobby or Countdown */}
            {(game.status === 'lobby' || game.status === 'countdown') && (() => {
              const selectedStudent = (players && players.find((p) => p._id === selectedStudentId)) || players?.[0];
              const selectedCharId = selectedStudent?.avatarConfig?.presetOutfit || 'naruto';
              const selectedCharData = characterRegistry[selectedCharId] || { name: 'Hero' };
              const isCountdown = game.status === 'countdown';
              const syncedNowMs = liveTickNow + serverOffsetRef.current;
              const cDuration = Number(gameState.countdownDuration || game.countdownDuration || 5);
              const countdownRemaining = isCountdown && game.countdownStartedAt
                ? Math.max(0, Math.ceil(cDuration - (syncedNowMs - new Date(game.countdownStartedAt).getTime()) / 1000))
                : (gameState.countdownRemaining !== undefined ? gameState.countdownRemaining : cDuration);

              return (
                <div className="flex-1 flex flex-col justify-between gap-4 min-h-0">
                  {/* 2-Column Split Screen: Left = Code & Joined Players, Right = How to Join + Big QR */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 flex-1 min-h-0 items-stretch">
                    {/* LEFT HALF: Room Code + Joined Players & Selected Character */}
                    <div className="flex flex-col justify-between gap-4 min-h-0 px-2">
                      {/* Floating Room Code */}
                      <div className="flex flex-col items-center justify-center text-center pt-1 shrink-0">
                        <span className="text-xs font-mono font-bold uppercase tracking-[0.35em] text-zinc-400 mb-1">
                          Room Code
                        </span>
                        <span className="text-5xl sm:text-7xl font-black font-mono tracking-[0.28em] pl-[0.28em]">
                          <ShinyText text={String(game.pin)} speed={2.8} />
                        </span>
                      </div>

                      {/* Selected Player Showcase (compact when players join) */}
                      {selectedStudent && (
                        <div className="flex flex-col items-center justify-center text-center shrink-0">
                          <div className="relative flex flex-col items-center">
                            <div className="absolute bottom-1 w-44 h-8 rounded-[100%] bg-white/10 blur-xl pointer-events-none" />
                            <CharacterAvatar
                              config={selectedStudent.avatarConfig}
                              mode="fullBody"
                              size={150}
                              characterRegistry={characterRegistry}
                            />
                          </div>
                          <h2 className="text-2xl sm:text-3xl font-black tracking-wide mt-1">
                            <ShinyText text={selectedStudent.nickname} speed={3} />
                          </h2>
                          <p className="text-xs sm:text-sm font-semibold tracking-wider text-zinc-400">
                            {selectedCharData?.name || selectedCharId}
                          </p>
                        </div>
                      )}

                      {/* Joined Players List */}
                      <div className="flex-1 flex flex-col min-h-0">
                        <div className="flex items-center justify-between pb-2.5 shrink-0">
                          <h3 className="text-sm font-bold tracking-wider uppercase font-mono">
                            <ShinyText text={`Joined (${players?.length || 0})`} speed={3.2} />
                          </h3>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-0 no-scrollbar">
                          {players && players.length > 0 ? (
                            players.map((p) => {
                              const isSelected = p._id === selectedStudent?._id;
                              return (
                                <button
                                  key={p._id}
                                  type="button"
                                  onClick={() => setSelectedStudentId(p._id)}
                                  className={`w-full flex items-center justify-between p-3 rounded-full border transition-all cursor-pointer text-left backdrop-blur-md ${
                                    isSelected
                                      ? 'bg-white/[0.1] border-white/45 text-white'
                                      : 'bg-white/[0.02] border-white/10 hover:border-white/30 hover:bg-white/[0.06]'
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <CharacterAvatar
                                      config={p.avatarConfig}
                                      mode="bust"
                                      size={36}
                                      characterRegistry={characterRegistry}
                                    />
                                    <div className="text-sm font-bold text-white truncate">{p.nickname}</div>
                                  </div>

                                  <ChevronRight
                                    size={16}
                                    className={`shrink-0 transition-transform ${
                                      isSelected ? 'text-white translate-x-1' : 'text-zinc-500'
                                    }`}
                                  />
                                </button>
                              );
                            })
                          ) : (
                            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-400">
                              <p className="text-sm font-medium">Waiting for players to join...</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* RIGHT HALF: How to Join + Big QR Code + URL Below */}
                    <div className="flex flex-col items-center justify-center text-center min-h-0 px-4 gap-5">
                      <div className="space-y-1.5">
                        <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
                          <ShinyText text="How to Join" speed={2.8} />
                        </h2>
                        <p className="text-xs sm:text-sm text-zinc-400 font-medium">
                          Scan QR code and enter code <span className="font-mono font-bold text-white">{game.pin}</span>
                        </p>
                      </div>

                      {joinQrDataUrl ? (
                        <div className="p-4 sm:p-5 bg-white rounded-[32px] shadow-[0_0_60px_rgba(255,255,255,0.14)]">
                          <img
                            src={joinQrDataUrl}
                            alt="QR code to join zync-quiz.vercel.app"
                            className="w-56 h-56 sm:w-72 sm:h-72 block select-none"
                          />
                        </div>
                      ) : (
                        <div className="w-64 h-64 rounded-[32px] bg-white/[0.04] flex items-center justify-center text-xs text-zinc-400">
                          Generating QR...
                        </div>
                      )}

                      <div className="space-y-1">
                        <div className="text-2xl sm:text-3xl font-mono font-black tracking-wide">
                          <ShinyText text="zync-quiz.vercel.app" speed={3} />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom-Right Floating Action Area */}
                  <div className="flex items-center justify-end gap-3 shrink-0">
                    {isCountdown ? (
                      <div className="flex items-center gap-4">
                        <span className="text-sm font-semibold text-zinc-300">
                          Starting in <span className="font-mono font-black text-white text-xl">{countdownRemaining}s</span>
                        </span>
                        <StarBorder
                          as="button"
                          type="button"
                          onClick={handleBypassGame}
                          color="#FFFFFF"
                          speed="3.5s"
                          className="cursor-pointer active:scale-95 transition-transform"
                          innerClassName="h-12 px-7 text-sm font-bold text-white flex items-center gap-1.5"
                        >
                          <Zap size={15} />
                          <ShinyText text="Start Now" speed={2.8} />
                        </StarBorder>
                      </div>
                    ) : (
                      <StarBorder
                        as="button"
                        type="button"
                        onClick={() => handleStartGame(false)}
                        disabled={!players || players.length === 0}
                        color="#FFFFFF"
                        speed="3.5s"
                        className={`transition-transform active:scale-95 ${
                          !players || players.length === 0 ? 'opacity-35 pointer-events-none' : 'cursor-pointer'
                        }`}
                        innerClassName="h-13 px-9 text-base font-bold text-white flex items-center gap-2"
                      >
                        <Play size={16} />
                        <ShinyText text="Start Quiz" speed={2.8} />
                      </StarBorder>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* State: Active Question (Containerless Silver Timer, Floating Question, Floating A/B/C/D) */}
            {game.status === 'question' && currentQuestion && (() => {
              const syncedNowMs = liveTickNow + serverOffsetRef.current;
              const qLimit = Number(gameState.questionTimeLimit || currentQuestion.timeLimit || 20);
              const qElapsed = game.questionStartedAt
                ? Math.max(0, (syncedNowMs - new Date(game.questionStartedAt).getTime()) / 1000)
                : 0;
              const qRemainingExact = Math.max(0, qLimit - qElapsed);
              const qSecondsLeft = Math.ceil(qRemainingExact);
              const qPct = Math.max(0, Math.min(100, (qRemainingExact / qLimit) * 100));

              const optionStyles = [
                { letter: 'A', label: currentQuestion.options[0] },
                { letter: 'B', label: currentQuestion.options[1] },
                { letter: 'C', label: currentQuestion.options[2] },
                { letter: 'D', label: currentQuestion.options[3] }
              ];

              return (
                <div className="flex-1 flex flex-col justify-between gap-5 min-h-0">
                  {/* Containerless Top Timer */}
                  <div className="flex flex-col items-center justify-center text-center pt-1 shrink-0 w-full max-w-md mx-auto">
                    <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400 mb-1.5">
                      <span>Question {(game.currentIndex || 0) + 1} of {gameState.quiz?.totalQuestions || 1}</span>
                      <span className="w-1 h-1 rounded-full bg-white/30" />
                      <span className="text-white tabular-nums">{answeredCount}/{totalPlayers} answered</span>
                    </div>

                    <div className="text-5xl sm:text-6xl font-black tracking-tight tabular-nums leading-none my-1">
                      <ShinyText text={`${qSecondsLeft}s`} speed={2.2} />
                    </div>

                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mt-3">
                      <div
                        className="h-full rounded-full transition-all duration-100 ease-linear bg-gradient-to-r from-zinc-400 via-white to-zinc-300"
                        style={{ width: `${qPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Floating Question Text */}
                  <div className="flex-1 flex items-center justify-center px-4 text-center min-h-0">
                    <h2 className="max-w-5xl text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.15]">
                      <ShinyText text={currentQuestion.text} speed={3.5} />
                    </h2>
                  </div>

                  {/* Bottom 2x2 Floating Silver A / B / C / D Options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-2 shrink-0">
                    {optionStyles.map((opt, idx) => (
                      <div
                        key={idx}
                        className="p-5 sm:p-6 rounded-[28px] bg-white/[0.025] backdrop-blur-xl border border-white/15 flex items-center gap-4 text-white"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-white text-black flex items-center justify-center shrink-0 font-extrabold text-xl">
                          {opt.letter}
                        </div>
                        <span className="text-lg sm:text-xl font-semibold tracking-tight leading-snug line-clamp-2">
                          <ShinyText text={opt.label} speed={3.8} />
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* State: Results (Containerless Animated Leaderboard + Monochrome A/B/C/D Answer Cards) */}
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

              const topRows = (topLeaderboard || []).slice(0, 5);
              const prevSortedIds = [...topRows]
                .sort((a, b) => (a.prevRank ?? a.rank ?? 99) - (b.prevRank ?? b.rank ?? 99))
                .map((item) => String(item._id));

              const ROW_HEIGHT = 56;
              const ROW_GAP = 10;
              const ROW_STRIDE = ROW_HEIGHT + ROW_GAP;

              const resultOptions = [
                { letter: 'A', label: currentQuestion.options[0], count: optionCounts[0] || 0 },
                { letter: 'B', label: currentQuestion.options[1], count: optionCounts[1] || 0 },
                { letter: 'C', label: currentQuestion.options[2], count: optionCounts[2] || 0 },
                { letter: 'D', label: currentQuestion.options[3], count: optionCounts[3] || 0 }
              ];

              return (
                <div className="flex-1 flex flex-col justify-between gap-5 min-h-0">
                  <div className="flex flex-col items-center justify-center text-center pt-1 shrink-0 w-full max-w-md mx-auto">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl sm:text-3xl font-black tracking-tight">
                        <ShinyText text="Results" speed={2.8} />
                      </span>
                      <span className="w-1 h-1 rounded-full bg-white/30" />
                      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">
                        Question {currentQNum} of {totalQuestions}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-xs font-medium text-zinc-300">
                        {isLastQuestion ? 'Final results in' : 'Next question in'}
                      </span>
                      <span className="text-2xl font-black tabular-nums">
                        <ShinyText text={`${rSecondsLeft}s`} speed={2.2} />
                      </span>
                    </div>

                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mt-2.5">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-zinc-400 via-white to-zinc-300 transition-all duration-100 ease-linear"
                        style={{ width: `${rPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Containerless Animated Swapping Leaderboard */}
                  <div className="flex-1 px-2 flex flex-col min-h-0 overflow-hidden">
                    <div className="flex-1 overflow-y-auto min-h-0 no-scrollbar">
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
                                className={`absolute inset-x-0 top-0 flex items-center justify-between px-5 rounded-full border backdrop-blur-md ${
                                  movedUp || displaySlot === 0
                                    ? 'bg-white/[0.1] border-white/40 z-20'
                                    : 'bg-white/[0.025] border-white/10 z-1'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span
                                    className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs tabular-nums shrink-0 ${
                                      displayRank === 1
                                        ? 'bg-white text-black'
                                        : displayRank <= 3
                                        ? 'bg-zinc-400 text-black'
                                        : 'border border-white/25 text-white'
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
                                    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-black shrink-0">
                                      <TrendingUp size={12} /> +{delta}
                                    </span>
                                  )}
                                  {movedDown && (
                                    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold px-2 py-0.5 rounded-full border border-white/25 text-zinc-300 shrink-0">
                                      <TrendingDown size={12} /> {delta}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-3 shrink-0 ml-2">
                                  {leaderboardSettled && (lb.roundPoints || 0) > 0 && (
                                    <span className="text-xs font-semibold tabular-nums text-zinc-300">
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
                        <div className="h-full flex items-center justify-center text-sm text-zinc-500 py-6">
                          No players ranked yet
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bottom 2x2 Options Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-2 shrink-0">
                    {resultOptions.map((opt, idx) => {
                      const isCorrect = idx === currentQuestion.correctIndex;
                      return (
                        <div
                          key={idx}
                          className={`p-5 sm:p-6 rounded-[28px] backdrop-blur-xl border flex items-center justify-between gap-4 transition-all ${
                            isCorrect
                              ? 'bg-white text-black border-white shadow-[0_0_35px_rgba(255,255,255,0.22)]'
                              : 'bg-white/[0.02] border-white/10 text-white opacity-40'
                          }`}
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <div
                              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 font-extrabold text-xl ${
                                isCorrect ? 'bg-black text-white' : 'bg-white/15 text-white'
                              }`}
                            >
                              {opt.letter}
                            </div>
                            <span className="text-lg sm:text-xl font-semibold tracking-tight leading-snug line-clamp-2">
                              {opt.label}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {isCorrect && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black text-white text-xs font-bold">
                                <Check size={13} className="stroke-[3]" />
                                Correct
                              </span>
                            )}
                            <span
                              className={`text-xs font-semibold tabular-nums px-2.5 py-1 rounded-full ${
                                isCorrect ? 'bg-black/15 text-black' : 'bg-white/10 text-zinc-300'
                              }`}
                            >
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

            {/* State: Final Results (Monochrome Silver/White 1st/2nd/3rd Podium + Exit) */}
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
                  <div className="text-center pt-1 shrink-0">
                    <h1 className="text-4xl sm:text-5xl font-black tracking-tight">
                      <ShinyText text="Final Results" speed={2.8} />
                    </h1>
                  </div>

                  {/* Top 3 Monochrome Podium */}
                  <div className="flex items-end justify-center gap-4 sm:gap-6 max-w-3xl mx-auto w-full shrink-0 pt-2">
                    {second && (
                      <div className="flex-1 flex flex-col items-center gap-1.5 max-w-[200px]">
                        <CharacterAvatar
                          config={second.avatarConfig}
                          mode="bust"
                          size={56}
                          characterRegistry={characterRegistry}
                        />
                        <div className="font-semibold text-sm truncate max-w-[140px] text-white">{second.nickname}</div>
                        <div className="text-xs font-semibold tabular-nums text-zinc-400">{second.score} pts</div>
                        <div className="w-full h-24 bg-gradient-to-t from-zinc-600 to-zinc-300 rounded-t-[24px] flex items-center justify-center font-bold text-xl text-black">
                          2nd
                        </div>
                      </div>
                    )}

                    {first && (
                      <div className="flex-1 flex flex-col items-center gap-1.5 max-w-[220px]">
                        <CharacterAvatar
                          config={first.avatarConfig}
                          mode="bust"
                          size={72}
                          characterRegistry={characterRegistry}
                        />
                        <div className="font-bold text-base truncate max-w-[160px]">
                          <ShinyText text={first.nickname} speed={2.8} />
                        </div>
                        <div className="text-xs font-bold tabular-nums text-zinc-300">{first.score} pts</div>
                        <div className="w-full h-32 bg-gradient-to-t from-zinc-300 to-white rounded-t-[24px] flex items-center justify-center font-extrabold text-3xl text-black shadow-2xl">
                          1st
                        </div>
                      </div>
                    )}

                    {third && (
                      <div className="flex-1 flex flex-col items-center gap-1.5 max-w-[200px]">
                        <CharacterAvatar
                          config={third.avatarConfig}
                          mode="bust"
                          size={50}
                          characterRegistry={characterRegistry}
                        />
                        <div className="font-semibold text-sm truncate max-w-[140px] text-white">{third.nickname}</div>
                        <div className="text-xs font-semibold tabular-nums text-zinc-400">{third.score} pts</div>
                        <div className="w-full h-20 bg-gradient-to-t from-zinc-800 to-zinc-600 rounded-t-[24px] flex items-center justify-center font-bold text-lg text-white">
                          3rd
                        </div>
                      </div>
                    )}
                  </div>

                  {rest.length > 0 && (
                    <div className="flex-1 max-w-3xl w-full mx-auto p-2 overflow-y-auto space-y-2 min-h-0 no-scrollbar">
                      {rest.map((p, idx) => {
                        const place = idx + 4;
                        return (
                          <div
                            key={p._id}
                            className="flex items-center justify-between px-5 py-2.5 rounded-full bg-white/[0.03]"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-10 text-xs font-bold tabular-nums text-zinc-400 shrink-0">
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
                            <span className="text-xs font-bold tabular-nums text-zinc-300 shrink-0 ml-2">
                              {p.score} pts
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex justify-center pt-1 pb-2 shrink-0">
                    <StarBorder
                      as="button"
                      type="button"
                      onClick={() => {
                        setActiveGameId(null);
                        setGameState(null);
                        setSelectedStudentId(null);
                      }}
                      color="#E4E4E7"
                      speed="3.5s"
                      className="cursor-pointer active:scale-95 transition-transform"
                      innerClassName="h-12 px-10 text-white font-bold text-sm flex items-center gap-2"
                    >
                      <ArrowLeft size={16} />
                      <ShinyText text="Exit" speed={3} />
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
      <div className="relative z-10 min-h-screen flex flex-col text-white select-none zync-screen-enter">
        {/* Fixed Top-Right Unified Control Pod */}
        <PortalSwitcher current="presentor" currentUser={user} />

        {/* Minimal Top Bar */}
        <header className="fixed top-0 left-0 right-0 z-40 h-16 flex items-center justify-between px-4 md:px-8 bg-transparent pointer-events-none">
          <div className="flex items-center gap-3 pointer-events-auto">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="min-[900px]:hidden w-10 h-10 rounded-full flex items-center justify-center bg-black/70 border border-white/20 text-zinc-300 hover:text-white cursor-pointer"
              aria-label="Toggle navigation"
            >
              <Menu size={18} strokeWidth={2} />
            </button>
          </div>
        </header>

        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            className="min-[900px]:hidden fixed inset-0 bg-black/80 backdrop-blur-sm z-40"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Borderless Floating Left Sidebar */}
        <aside
          className={`fixed top-16 bottom-0 left-0 w-[240px] bg-black/95 min-[900px]:bg-transparent backdrop-blur-2xl min-[900px]:backdrop-blur-none z-40 flex flex-col transition-transform duration-250 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full min-[900px]:translate-x-0'
          }`}
        >
          <div className="min-[900px]:hidden flex items-center justify-between p-4">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-widest">Menu</span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="w-8 h-8 rounded-full flex items-center justify-center border border-white/15 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <nav className="flex-1 px-5 py-6 space-y-3 overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                setDashboardTab('present');
                setSelectedReport(null);
                setSidebarOpen(false);
              }}
              className={`w-full h-12 flex items-center justify-center rounded-full text-sm font-semibold transition-all duration-200 cursor-pointer ${
                dashboardTab === 'present'
                  ? 'bg-white/[0.1] text-white border border-white/35'
                  : 'text-zinc-400 hover:text-white border border-white/10 hover:border-white/25'
              }`}
            >
              {dashboardTab === 'present' ? <ShinyText text="Present" speed={3} /> : 'Present'}
            </button>

            <button
              type="button"
              onClick={() => {
                setDashboardTab('history');
                setSelectedReport(null);
                setSidebarOpen(false);
              }}
              className={`w-full h-12 flex items-center justify-center rounded-full text-sm font-semibold transition-all duration-200 cursor-pointer ${
                dashboardTab === 'history'
                  ? 'bg-white/[0.1] text-white border border-white/35'
                  : 'text-zinc-400 hover:text-white border border-white/10 hover:border-white/25'
              }`}
            >
              {dashboardTab === 'history' ? <ShinyText text="History" speed={3} /> : 'History'}
            </button>
          </nav>
        </aside>

        {/* Main Content: Present vs History */}
        <main className="relative z-10 flex-1 min-[900px]:ml-[240px] pt-20 overflow-y-auto">
          <div className="max-w-6xl p-6 sm:p-10 mx-auto w-full space-y-8">
          {dashboardTab === 'present' ? (
            <>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <h1 className="text-4xl sm:text-5xl font-black tracking-tight">
                  <ShinyText text="Quizzes" speed={3} />
                </h1>
                <StarBorder
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  innerClassName="h-12 px-7 text-sm font-semibold"
                >
                  <ShinyText text="+ Create Quiz" speed={3} />
                </StarBorder>
              </div>

              {/* Quizzes Grid — Containerless Floating Glass */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {quizzes.length > 0 ? (
                  quizzes.map((q) => (
                    <div
                      key={q._id}
                      className="bg-white/[0.02] hover:bg-white/[0.04] backdrop-blur-md rounded-3xl p-6 transition flex flex-col justify-between group space-y-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium px-3 py-1 rounded-full bg-white/[0.06] text-zinc-300">
                            {q.categoryId?.name || 'General'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditQuiz(q)}
                              className="px-3 py-1 text-xs font-medium text-zinc-300 hover:text-white border border-white/15 hover:border-white/35 rounded-full transition cursor-pointer"
                              title="Edit Quiz Settings"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuiz(q._id)}
                              className="p-1.5 text-zinc-500 hover:text-white transition rounded-full hover:bg-white/10 cursor-pointer"
                              title="Delete Quiz"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        <h3 className="text-xl font-bold line-clamp-1">
                          <ShinyText text={q.title} speed={3.5} />
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                          <span>{q.questions?.length || 0} Qs</span>
                          <span>&bull;</span>
                          <span>{q.lobbyCountdown ?? 5}s start</span>
                          <span>&bull;</span>
                          <span>{q.questionTimeLimit || q.questions?.[0]?.timeLimit || 20}s / Q</span>
                          <span>&bull;</span>
                          <span>{q.resultsDuration ?? 6}s res</span>
                        </div>
                      </div>

                      <StarBorder
                        type="button"
                        onClick={() => handleHostQuiz(q._id)}
                        className="w-full"
                        innerClassName="w-full h-12 text-sm font-semibold"
                      >
                        <ShinyText text="Launch Arena" speed={3} />
                      </StarBorder>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full py-20 text-center text-zinc-500">
                    <p className="text-sm">No quizzes available yet.</p>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* TAB 2: PRESENTER HISTORY & SESSION ANALYTICS */
            <div className="space-y-8">
              {!selectedReport ? (
                <>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <h1 className="text-4xl sm:text-5xl font-black tracking-tight">
                      <ShinyText text="History" speed={3} />
                    </h1>

                    <StarBorder
                      type="button"
                      onClick={loadHistory}
                      innerClassName="h-11 px-7 text-sm font-semibold"
                    >
                      <ShinyText text="Refresh" speed={3} />
                    </StarBorder>
                  </div>

                  {historyLoading || reportLoading ? (
                    <div className="py-20 flex flex-col items-center justify-center gap-3 text-zinc-400">
                      <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs">
                        {reportLoading ? 'Loading quiz report...' : 'Loading quiz history...'}
                      </span>
                    </div>
                  ) : historySessions.length === 0 ? (
                    <div className="py-20 text-center space-y-2">
                      <h3 className="text-base font-semibold text-white">No Quiz Sessions Yet</h3>
                      <p className="text-xs text-zinc-500">
                        Hosted sessions will appear here after completion.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {historySessions.map((item) => (
                        <div
                          key={item._id}
                          className="bg-white/[0.02] hover:bg-white/[0.04] backdrop-blur-md rounded-3xl p-6 transition flex flex-col justify-between gap-5"
                        >
                          <div className="space-y-4">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-mono font-semibold px-3 py-1 rounded-full bg-white/[0.06] text-zinc-200">
                                PIN {item.pin}
                              </span>
                              <span className="text-[11px] font-semibold uppercase px-3 py-1 rounded-full bg-white/[0.05] text-zinc-300">
                                {item.status}
                              </span>
                            </div>

                            <div>
                              <h3 className="text-xl font-bold line-clamp-1">
                                <ShinyText text={item.quizTitle} speed={3.5} />
                              </h3>
                              <p className="text-xs text-zinc-400 mt-1">
                                {new Date(item.endedAt || item.createdAt).toLocaleString()}
                              </p>
                            </div>

                            <div className="grid grid-cols-3 gap-3 pt-1">
                              <div className="p-3 rounded-2xl bg-white/[0.025] text-center">
                                <div className="text-[11px] uppercase tracking-wider text-zinc-400">Joined</div>
                                <div className="text-lg font-bold tabular-nums text-white mt-0.5">{item.participantCount}</div>
                              </div>
                              <div className="p-3 rounded-2xl bg-white/[0.025] text-center">
                                <div className="text-[11px] uppercase tracking-wider text-zinc-400">Questions</div>
                                <div className="text-lg font-bold tabular-nums text-white mt-0.5">{item.totalQuestions}</div>
                              </div>
                              <div className="p-3 rounded-2xl bg-white/[0.025] text-center">
                                <div className="text-[11px] uppercase tracking-wider text-zinc-400">Accuracy</div>
                                <div className="text-lg font-bold tabular-nums text-white mt-0.5">{item.accuracyRate}%</div>
                              </div>
                            </div>

                            {item.winner && (
                              <div className="flex items-center justify-between px-4 py-2.5 rounded-full bg-white/[0.05] text-xs">
                                <span className="font-semibold text-white">
                                  Winner: {item.winner.nickname}
                                </span>
                                <span className="font-bold tabular-nums text-zinc-200">{item.winner.score} pts</span>
                              </div>
                            )}
                          </div>

                          <StarBorder
                            type="button"
                            onClick={() => loadSessionReport(item._id)}
                            className="w-full"
                            innerClassName="w-full h-11 text-xs font-semibold"
                          >
                            <ShinyText text="Details" speed={3} />
                          </StarBorder>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                /* DETAILED SESSION REPORT DRILL-DOWN */
                <div className="space-y-8 pb-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <StarBorder
                        type="button"
                        onClick={() => setSelectedReport(null)}
                        innerClassName="h-10 px-5 text-xs font-semibold"
                      >
                        <ShinyText text="Back" speed={3} />
                      </StarBorder>
                      <div>
                        <div className="flex items-center gap-3">
                          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                            <ShinyText text={selectedReport.session.quizTitle} speed={3} />
                          </h1>
                          <span className="text-xs font-mono px-3 py-0.5 rounded-full bg-white/[0.08] text-zinc-200">
                            PIN {selectedReport.session.pin}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 mt-1">
                          Hosted by {selectedReport.session.hostName} &bull; {new Date(selectedReport.session.endedAt || selectedReport.session.createdAt).toLocaleString()} &bull; {selectedReport.session.questionTimeLimit}s / question
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Top Summary KPI Metrics (Containerless) */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                    <div className="p-4 rounded-2xl bg-white/[0.02] backdrop-blur-md">
                      <div className="text-[11px] uppercase tracking-wider text-zinc-400">Participants</div>
                      <div className="text-2xl font-bold tabular-nums text-white mt-1">
                        {selectedReport.session.totalParticipants}
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-white/[0.02] backdrop-blur-md">
                      <div className="text-[11px] uppercase tracking-wider text-zinc-400">Questions</div>
                      <div className="text-2xl font-bold tabular-nums text-white mt-1">
                        {selectedReport.session.totalQuestions}
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-white/[0.02] backdrop-blur-md">
                      <div className="text-[11px] uppercase tracking-wider text-zinc-400">Accuracy</div>
                      <div className="text-2xl font-bold tabular-nums text-white mt-1">
                        {selectedReport.session.overallAccuracy}%
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-white/[0.02] backdrop-blur-md">
                      <div className="text-[11px] uppercase tracking-wider text-zinc-400">Avg Speed</div>
                      <div className="text-2xl font-bold tabular-nums text-zinc-200 mt-1">
                        {(selectedReport.session.avgResponseMs / 1000).toFixed(1)}s
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-white/[0.02] backdrop-blur-md">
                      <div className="text-[11px] uppercase tracking-wider text-zinc-400">Unanswered</div>
                      <div className="text-2xl font-bold tabular-nums text-zinc-200 mt-1">
                        {selectedReport.session.totalUnansweredSlots}
                      </div>
                    </div>
                  </div>

                  {/* Final Standings & Participants */}
                  <div className="bg-white/[0.02] backdrop-blur-md rounded-3xl p-6 space-y-4">
                    <div className="flex items-center justify-between pb-2">
                      <h2 className="text-lg font-bold">
                        <ShinyText text="Participants & Final Results" speed={3.2} />
                      </h2>
                      <span className="text-xs font-mono text-zinc-400">
                        {selectedReport.participants.length} joined
                      </span>
                    </div>

                    {selectedReport.participants.length === 0 ? (
                      <p className="text-sm text-zinc-400 py-4 text-center">No participants joined this session.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="text-[11px] uppercase tracking-wider text-zinc-400">
                              <th className="py-3 px-3">Rank</th>
                              <th className="py-3 px-3">Participant</th>
                              <th className="py-3 px-3 text-right">Score</th>
                              <th className="py-3 px-3 text-center">Correct</th>
                              <th className="py-3 px-3 text-center">Wrong</th>
                              <th className="py-3 px-3 text-center">Unanswered</th>
                              <th className="py-3 px-3 text-right">Accuracy</th>
                              <th className="py-3 px-3 text-right">Avg Speed</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.04]">
                            {selectedReport.participants.map((p) => (
                              <tr key={p._id} className="hover:bg-white/[0.03]">
                                <td className="py-3.5 px-3 font-bold tabular-nums">
                                  <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs ${
                                    p.rank === 1
                                      ? 'bg-white text-black'
                                      : p.rank === 2
                                        ? 'bg-zinc-300 text-black'
                                        : p.rank === 3
                                          ? 'bg-zinc-500 text-white'
                                          : 'bg-white/10 text-zinc-300'
                                  }`}>
                                    {p.rank}
                                  </span>
                                </td>
                                <td className="py-3.5 px-3">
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
                                <td className="py-3.5 px-3 text-right font-bold tabular-nums text-white">{p.score} pts</td>
                                <td className="py-3.5 px-3 text-center tabular-nums text-white">{p.correctCount}</td>
                                <td className="py-3.5 px-3 text-center tabular-nums text-zinc-400">{p.wrongCount}</td>
                                <td className="py-3.5 px-3 text-center tabular-nums text-zinc-400">{p.unansweredCount}</td>
                                <td className="py-3.5 px-3 text-right tabular-nums text-zinc-200">{p.accuracy}%</td>
                                <td className="py-3.5 px-3 text-right tabular-nums text-zinc-400">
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
                    <h2 className="text-lg font-bold">
                      <ShinyText text="Per-Question Stats" speed={3.2} />
                    </h2>

                    {selectedReport.questionStats.map((qs) => (
                      <div
                        key={qs.questionIndex}
                        className="bg-white/[0.02] backdrop-blur-md rounded-3xl p-6 space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono font-semibold uppercase text-zinc-400">
                                Question {qs.questionNumber}
                              </span>
                              <span className="text-xs px-2.5 py-0.5 rounded-full bg-white text-black font-bold">
                                Correct: {qs.correctLetter}
                              </span>
                            </div>
                            <h3 className="text-base sm:text-lg font-bold text-white">{qs.text}</h3>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-semibold tabular-nums">
                            <span className="px-3 py-1 rounded-full bg-white/[0.06] text-zinc-200">
                              Answered: {qs.answeredCount}/{selectedReport.session.totalParticipants}
                            </span>
                            <span className="px-3 py-1 rounded-full bg-white/[0.04] text-zinc-300">
                              Unanswered: {qs.unansweredCount}
                            </span>
                            <span className="px-3 py-1 rounded-full bg-white/[0.04] text-zinc-300">
                              Accuracy: {qs.accuracyRate}%
                            </span>
                          </div>
                        </div>

                        {/* 2x2 A/B/C/D Option Selection Breakdown */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {qs.options.map((opt) => (
                            <div
                              key={opt.index}
                              className={`p-4 rounded-2xl space-y-2 ${
                                opt.isCorrect
                                  ? 'bg-white/[0.08]'
                                  : 'bg-white/[0.02]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                                      opt.isCorrect
                                        ? 'bg-white text-black'
                                        : 'bg-white/10 text-zinc-300'
                                    }`}
                                  >
                                    {opt.letter}
                                  </span>
                                  <span className="text-sm font-semibold text-white truncate">{opt.text}</span>
                                  {opt.isCorrect && <Check size={14} className="text-white shrink-0 stroke-[3]" />}
                                </div>
                                <span className="text-xs font-bold tabular-nums text-zinc-200 shrink-0">
                                  {opt.count} ({opt.percentage}%)
                                </span>
                              </div>

                              <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${opt.isCorrect ? 'bg-white' : 'bg-zinc-500'}`}
                                  style={{ width: `${opt.percentage}%` }}
                                />
                              </div>

                              {opt.chosenBy.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {opt.chosenBy.map((u, i) => (
                                    <span
                                      key={i}
                                      className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/[0.05] text-zinc-300"
                                    >
                                      {u.nickname}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        {qs.unansweredBy && qs.unansweredBy.length > 0 && (
                          <div className="px-4 py-2.5 rounded-full bg-white/[0.04] flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-zinc-300">Did not answer ({qs.unansweredBy.length}):</span>
                            {qs.unansweredBy.map((name, i) => (
                              <span key={i} className="px-2.5 py-0.5 rounded-full bg-white/[0.06] text-zinc-300">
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
          </div>
        </main>

        {/* Modal: Create Quiz */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-2xl">
            <div className="bg-white/[0.03] border border-white/15 backdrop-blur-3xl rounded-3xl p-8 max-w-lg w-full space-y-6 shadow-2xl relative">
              <div className="flex items-center justify-between pb-2">
                <h2 className="text-xl font-bold">
                  <ShinyText text="Create New Quiz" speed={3} />
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateQuiz} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs uppercase tracking-wider text-zinc-400">Title</label>
                  <input
                    type="text"
                    placeholder="e.g. Modern Fullstack Architecture"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-white/15 text-white focus:outline-none focus:border-white/45"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs uppercase tracking-wider text-zinc-400">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full h-12 px-4 rounded-2xl bg-[#0D0D10] border border-white/15 text-white focus:outline-none focus:border-white/45"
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
                    <label className="text-[11px] uppercase tracking-wider text-zinc-400">Start (s)</label>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      value={newLobbyCountdown}
                      onChange={(e) => setNewLobbyCountdown(e.target.value)}
                      className="w-full h-11 px-3 rounded-2xl bg-white/[0.04] border border-white/15 text-white font-mono focus:outline-none focus:border-white/45"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] uppercase tracking-wider text-zinc-400">Question (s)</label>
                    <input
                      type="number"
                      min="5"
                      max="120"
                      value={newQuestionTime}
                      onChange={(e) => setNewQuestionTime(e.target.value)}
                      className="w-full h-11 px-3 rounded-2xl bg-white/[0.04] border border-white/15 text-white font-mono focus:outline-none focus:border-white/45"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] uppercase tracking-wider text-zinc-400">Results (s)</label>
                    <input
                      type="number"
                      min="2"
                      max="60"
                      value={newResultsDuration}
                      onChange={(e) => setNewResultsDuration(e.target.value)}
                      className="w-full h-11 px-3 rounded-2xl bg-white/[0.04] border border-white/15 text-white font-mono focus:outline-none focus:border-white/45"
                    />
                  </div>
                </div>

                <div className="pt-4 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="h-11 px-6 rounded-full border border-white/15 hover:border-white/30 text-zinc-300 hover:text-white text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <StarBorder type="submit" innerClassName="h-11 px-6 text-xs font-semibold">
                    Create Quiz
                  </StarBorder>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Edit Quiz */}
        {showEditModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-2xl">
            <div className="bg-white/[0.03] border border-white/15 backdrop-blur-3xl rounded-3xl p-8 max-w-lg w-full space-y-6 shadow-2xl relative">
              <div className="flex items-center justify-between pb-2">
                <h2 className="text-xl font-bold">
                  <ShinyText text="Edit Quiz Settings" speed={3} />
                </h2>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveEditQuiz} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs uppercase tracking-wider text-zinc-400">Title</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-white/15 text-white focus:outline-none focus:border-white/45"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs uppercase tracking-wider text-zinc-400">Category</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full h-12 px-4 rounded-2xl bg-[#0D0D10] border border-white/15 text-white focus:outline-none focus:border-white/45"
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
                    <label className="text-[11px] uppercase tracking-wider text-zinc-400">Start (s)</label>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      value={editLobbyCountdown}
                      onChange={(e) => setEditLobbyCountdown(e.target.value)}
                      className="w-full h-11 px-3 rounded-2xl bg-white/[0.04] border border-white/15 text-white font-mono focus:outline-none focus:border-white/45"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] uppercase tracking-wider text-zinc-400">Question (s)</label>
                    <input
                      type="number"
                      min="5"
                      max="120"
                      value={editQuestionTime}
                      onChange={(e) => setEditQuestionTime(e.target.value)}
                      className="w-full h-11 px-3 rounded-2xl bg-white/[0.04] border border-white/15 text-white font-mono focus:outline-none focus:border-white/45"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] uppercase tracking-wider text-zinc-400">Results (s)</label>
                    <input
                      type="number"
                      min="2"
                      max="60"
                      value={editResultsDuration}
                      onChange={(e) => setEditResultsDuration(e.target.value)}
                      className="w-full h-11 px-3 rounded-2xl bg-white/[0.04] border border-white/15 text-white font-mono focus:outline-none focus:border-white/45"
                    />
                  </div>
                </div>

                <div className="pt-4 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="h-11 px-6 rounded-full border border-white/15 hover:border-white/30 text-zinc-300 hover:text-white text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <StarBorder type="submit" innerClassName="h-11 px-6 text-xs font-semibold">
                    Save Changes
                  </StarBorder>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-black text-white relative overflow-x-hidden select-none">
      <Hyperspeed speed={1.35} warpSpeed={34} trailColor="#E4E4E7" />
      {renderContent()}
    </div>
  );
}
