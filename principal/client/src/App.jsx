import React, { useState, useEffect, useRef } from 'react';
import CharacterAvatar from './components/CharacterAvatar';
import StarBorder from './components/reactbits/StarBorder';
import ShinyText from './components/reactbits/ShinyText';
import Hyperspeed from './components/reactbits/Hyperspeed';
import PortalSwitcher from './components/PortalSwitcher';
import {
  Palette,
  Sparkles,
  HelpCircle,
  Plus,
  Trash2,
  Edit,
  Copy,
  Check,
  LogOut,
  Clock,
  Timer,
  Layers,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  X,
  UploadCloud,
  FileCode,
  Image as ImageIcon,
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
    leftCars: [0x38bdf8, 0x0284c7, 0x0369a1],
    rightCars: [0x818cf8, 0x6366f1, 0x4f46e5],
    sticks: 0x38bdf8
  }
};

const MASTER_VECTOR_PROMPT = `You are a master vector character artist and senior frontend SVG engineer.

I need a 100% authentic, canonical, full-body vector SVG character design for:
- Anime Universe: [ANIME_NAME]
- Character Name: [CHARACTER_NAME]
- Form / Variation: [DEFAULT / CLASSIC ICONIC FORM]

CRITICAL PROPORTION & ANATOMY RULES (DO NOT USE A GENERIC MANNEQUIN):
1. ANATOMY & SILHOUETTE ACCURACY:
   - Do NOT use standard humanoid proportions if the character has unique proportions!
   - Capture the true canonical silhouette and head-to-body ratio of this specific character (e.g., squat 2-head chibi toddler for Shinchan with his signature potato-shaped head and chubby cheeks; round spherical 2-head ratio with no neck and stubby legs for Doraemon; pear-shaped electric rodent body for Pikachu; muscular anime hero 6-head athletic anatomy for Goku; etc.).
   - Include all iconic anatomical quirks: exact eye style, nose shape (or lack thereof), mouth, ears, brows, hairstyle, and body posture.

2. OFFICIAL COLOR PALETTE:
   - Use the exact official hexadecimal color codes for skin, hair, clothes, pupils, highlights, and signature accessories.
   - Use proper flat vector cel-shading (base color, shadow tones, highlight tints) to give high-end modern cinematic depth.

3. CODE FORMAT & VIEWPORT:
   - Output ONLY valid, clean SVG / React JSX vector code wrapped inside a single <g id="[CHARACTER_NAME_LOWERCASE]"> tag.
   - Target ViewBox coordinate space: 0 0 200 280 (Center X = 100, Base ground Y ≈ 255).
   - Use native SVG elements only: <path>, <polygon>, <circle>, <ellipse>, <rect>.
   - Ensure the character stands centered, facing forward, in an iconic idle stance.
   - Do NOT include any background rectangle or wrapper <svg> tag—just the inner <g> group containing the complete layered character (Shadow -> Base Body / Limbs -> Outfit -> Face / Head -> Accessories -> Highlights).

Generate the complete, ready-to-use vector code for [CHARACTER_NAME] now.`;

function getStoredZyncToken() {
  return (
    localStorage.getItem('zync_token') ||
    localStorage.getItem('zync_creator_token') ||
    localStorage.getItem('zync_principal_token') ||
    localStorage.getItem('zync_admin_token') ||
    localStorage.getItem('zync_teacher_token') ||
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
        localStorage.setItem('zync_creator_token', qToken);
        localStorage.setItem('zync_principal_token', qToken);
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
      const saved = localStorage.getItem('zync_user') || localStorage.getItem('zync_creator_user') || localStorage.getItem('zync_principal_user');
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

  // Verify server session and Creator role permissions
  useEffect(() => {
    async function verifyCreatorAccess() {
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
        const allowedRoles = ['creator', 'principal', 'admin'];
        if (allowedRoles.includes(role) || roles.some((r) => allowedRoles.includes(r))) {
          setUser(data.user);
          localStorage.setItem('zync_token', currentToken);
          localStorage.setItem('zync_user', JSON.stringify(data.user));
          setVerifyingAuth(false);
        } else {
          // Block unauthorized role and redirect to student pad
          if (window.location.port === '5175') {
            window.location.href = `http://${window.location.hostname}:5172`;
          } else {
            window.location.href = '/';
          }
        }
      } catch (err) {
        setVerifyingAuth(false);
      }
    }

    verifyCreatorAccess();
  }, [token]);

  // Active Tab: 'quizzes' | 'avatars'
  const [activeTab, setActiveTab] = useState('quizzes');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [masterPrompt, setMasterPrompt] = useState(MASTER_VECTOR_PROMPT);

  // Creator Quizzes & Guardrails
  const [quizzes, setQuizzes] = useState([]);
  const [guardrails, setGuardrails] = useState({
    maxQuestionDuration: 120,
    maxQuestionsCount: 50,
    maxPlayersPerGame: 100
  });

  // Creator Characters
  const [characters, setCharacters] = useState([]);
  const [animeCategories, setAnimeCategories] = useState([]);

  // Create Quiz Modal State
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [editingQuizId, setEditingQuizId] = useState(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizCategory, setQuizCategory] = useState('');
  const [quizLobbyCountdown, setQuizLobbyCountdown] = useState(5);
  const [quizQuestionTime, setQuizQuestionTime] = useState(20);
  const [quizResultsDuration, setQuizResultsDuration] = useState(6);
  const [questions, setQuestions] = useState([
    {
      text: '',
      options: ['', '', '', ''],
      correctIndex: 0
    }
  ]);

  // Create Character Sheet State
  const [showCharModal, setShowCharModal] = useState(false);
  const [charName, setCharName] = useState('');
  const [charAnimeName, setCharAnimeName] = useState('');
  const [charGender, setCharGender] = useState('male');
  const [charSvgCode, setCharSvgCode] = useState('');
  const [charImagePreview, setCharImagePreview] = useState(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [savingChar, setSavingChar] = useState(false);

  // Load guardrails, quizzes, characters, and read-only prompt
  useEffect(() => {
    if (!token) return;

    fetch('/api/creator/guardrails', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => res.json())
      .then((data) => setGuardrails(data))
      .catch(() => {});

    fetch('/api/creator/character-prompt', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => res.json())
      .then((data) => {
        if (data?.prompt) setMasterPrompt(data.prompt);
      })
      .catch(() => {});

    loadQuizzes();
    loadCharacters();
  }, [token]);

  const loadQuizzes = () => {
    fetch('/api/creator/quizzes', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setQuizzes(data);
      })
      .catch(() => {});
  };

  const loadCharacters = () => {
    fetch('/api/creator/characters', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setCharacters(data);
      })
      .catch(() => {});

    fetch('/api/creator/anime-categories', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setAnimeCategories(data);
      })
      .catch(() => {});
  };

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
      localStorage.setItem('zync_creator_token', data.token);
      localStorage.setItem('zync_creator_user', JSON.stringify(data.user));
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
  };

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(masterPrompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  // Graphic Upload handler (restricted to .svg and .png only)
  const handleGraphicUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isSvg = file.type === 'image/svg+xml' || file.name.endsWith('.svg');
    const isPng = file.type === 'image/png' || file.name.endsWith('.png');

    if (!isSvg && !isPng) {
      alert('Only .svg and .png graphics are supported!');
      return;
    }

    if (isSvg) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result;
        setCharSvgCode(text);
        setCharImagePreview(null);
      };
      reader.readAsText(file);
    } else {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result;
        setCharImagePreview(dataUrl);
        setCharSvgCode(dataUrl); // store base64 as graphic payload
      };
      reader.readAsDataURL(file);
    }
  };

  // Save Character
  const handleSaveCharacter = async (e) => {
    e.preventDefault();
    if (!charName.trim() || !charSvgCode) {
      alert('Character name and graphic upload are required');
      return;
    }

    setSavingChar(true);
    try {
      const res = await fetch('/api/creator/characters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: charName.trim(),
          animeName: charAnimeName.trim() || 'Anime Universe',
          gender: charGender,
          svg: charSvgCode
        })
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to save character');
      }

      setShowCharModal(false);
      setCharName('');
      setCharAnimeName('');
      setCharSvgCode('');
      setCharImagePreview(null);
      loadCharacters();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingChar(false);
    }
  };

  const handleDeleteCharacter = async (id) => {
    if (!confirm('Delete this character avatar?')) return;
    try {
      const res = await fetch(`/api/creator/characters/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) loadCharacters();
    } catch (err) {}
  };

  // Quiz Builder Handlers
  const handleOpenCreateQuiz = () => {
    setEditingQuizId(null);
    setQuizTitle('');
    setQuizCategory('');
    setQuizLobbyCountdown(5);
    setQuizQuestionTime(Math.min(20, guardrails.maxQuestionDuration || 120));
    setQuizResultsDuration(6);
    setQuestions([
      {
        text: '',
        options: ['', '', '', ''],
        correctIndex: 0
      }
    ]);
    setShowQuizModal(true);
  };

  const handleOpenEditQuiz = (q) => {
    setEditingQuizId(q._id);
    setQuizTitle(q.title);
    setQuizCategory(q.categoryId?._id || q.categoryId || '');
    setQuizLobbyCountdown(q.lobbyCountdown !== undefined ? q.lobbyCountdown : 5);
    setQuizQuestionTime(Math.min(q.questionTimeLimit || q.questions?.[0]?.timeLimit || 20, guardrails.maxQuestionDuration || 120));
    setQuizResultsDuration(q.resultsDuration !== undefined ? q.resultsDuration : 6);
    setQuestions(
      q.questions && q.questions.length > 0
        ? q.questions.map((item) => ({
            text: item.text,
            options: item.options || ['', '', '', ''],
            correctIndex: item.correctIndex || 0
          }))
        : [{ text: '', options: ['', '', '', ''], correctIndex: 0 }]
    );
    setShowQuizModal(true);
  };

  const handleAddQuestion = () => {
    if (questions.length >= (guardrails.maxQuestionsCount || 50)) {
      alert(`Cannot exceed Admin guardrail of ${guardrails.maxQuestionsCount} questions per quiz.`);
      return;
    }
    setQuestions([
      ...questions,
      {
        text: '',
        options: ['', '', '', ''],
        correctIndex: 0
      }
    ]);
  };

  const handleRemoveQuestion = (idx) => {
    if (questions.length <= 1) {
      alert('A quiz must contain at least 1 question.');
      return;
    }
    setQuestions(questions.filter((_, i) => i !== idx));
  };

  const handleSaveQuiz = async (e) => {
    e.preventDefault();
    if (!quizTitle.trim()) {
      alert('Quiz title is required');
      return;
    }

    const qTime = Number(quizQuestionTime);
    if (Number.isNaN(qTime) || qTime < 5 || qTime > (guardrails.maxQuestionDuration || 120)) {
      alert(`Question timer must be between 5s and ${guardrails.maxQuestionDuration || 120}s.`);
      return;
    }

    const resSec = Number(quizResultsDuration);
    if (Number.isNaN(resSec) || resSec < 2 || resSec > 60) {
      alert('Results display timer must be between 2s and 60s.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) {
        alert(`Question #${i + 1} is missing question text.`);
        return;
      }
      const validOptions = q.options.filter((o) => o && o.trim().length > 0);
      if (validOptions.length < 2) {
        alert(`Question #${i + 1} must have at least 2 options.`);
        return;
      }
    }

    try {
      const url = editingQuizId ? `/api/creator/quizzes/${editingQuizId}` : '/api/creator/quizzes';
      const method = editingQuizId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: quizTitle.trim(),
          categoryId: quizCategory || undefined,
          lobbyCountdown: quizLobbyCountdown === '' ? 5 : Number(quizLobbyCountdown),
          questionTimeLimit: qTime,
          resultsDuration: resSec,
          questions: questions.map((q) => ({
            ...q,
            timeLimit: qTime
          }))
        })
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to save quiz');
      }

      setShowQuizModal(false);
      loadQuizzes();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteQuiz = async (id) => {
    if (!confirm('Are you sure you want to delete this quiz?')) return;
    try {
      const res = await fetch(`/api/creator/quizzes/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) loadQuizzes();
    } catch (err) {}
  };

  const prevCreatorTabRef = useRef(activeTab);
  useEffect(() => {
    if (prevCreatorTabRef.current !== activeTab) {
      prevCreatorTabRef.current = activeTab;
      window.dispatchEvent(new CustomEvent('zync:warp', { detail: { duration: 550 } }));
    }
  }, [activeTab]);

  const allowedCreatorRoles = ['creator', 'principal', 'admin'];
  const userRole = (user?.role || '').toLowerCase();

  // 1. Redirect if unauthenticated
  if (!token) {
    if (window.location.port === '5175') {
      window.location.href = `http://${window.location.hostname}:5172/?redirect=${encodeURIComponent(`http://${window.location.hostname}:5175`)}`;
      return null;
    }
    if (window.location.pathname !== '/' || !window.location.search.includes('redirect')) {
      window.location.href = '/?redirect=/creator';
      return null;
    }
    return null;
  }

  // 2. Loading state while verifying server session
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
  if (!user || (!allowedCreatorRoles.includes((user.role || '').toLowerCase()) && !userRolesList.some((r) => allowedCreatorRoles.includes(r)))) {
    if (window.location.port === '5175') {
      window.location.href = `http://${window.location.hostname}:5172`;
    } else {
      window.location.href = '/';
    }
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-black text-white relative overflow-hidden select-none">
      <PortalSwitcher current="creator" currentUser={user} />

      <Hyperspeed speed={1.35} warpSpeed={34} trailColor="#E4E4E7" />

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

      {/* Clean Containerless Iconless Sidebar */}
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
          <button
            type="button"
            onClick={() => {
              setActiveTab('quizzes');
              setSidebarOpen(false);
            }}
            className={`w-full h-12 flex items-center justify-center rounded-full text-base transition-all duration-200 cursor-pointer ${
              activeTab === 'quizzes'
                ? 'bg-white/[0.1] text-white border border-white/35 font-bold'
                : 'text-zinc-400 hover:text-white border border-white/10 hover:border-white/25 font-medium'
            }`}
          >
            {activeTab === 'quizzes' ? <ShinyText text="Quizzes" speed={3} /> : <span>Quizzes</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('avatars');
              setSidebarOpen(false);
            }}
            className={`w-full h-12 flex items-center justify-center rounded-full text-base transition-all duration-200 cursor-pointer ${
              activeTab === 'avatars'
                ? 'bg-white/[0.1] text-white border border-white/35 font-bold'
                : 'text-zinc-400 hover:text-white border border-white/10 hover:border-white/25 font-medium'
            }`}
          >
            {activeTab === 'avatars' ? <ShinyText text="Characters" speed={3} /> : <span>Characters</span>}
          </button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="relative z-10 flex-1 min-[900px]:ml-[240px] pt-20 overflow-y-auto">
        <div className="max-w-6xl p-6 sm:p-10 mx-auto w-full space-y-8">
          {/* TAB 1: QUIZZES */}
          {activeTab === 'quizzes' && (
            <div key="tab-quizzes" className="space-y-8 zync-screen-enter">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <h1 className="text-4xl sm:text-5xl font-black tracking-tight">
                  <ShinyText text="Quizzes" speed={3} />
                </h1>

                <StarBorder
                  as="button"
                  onClick={handleOpenCreateQuiz}
                  color="#E4E4E7"
                  speed="3.5s"
                  className="cursor-pointer active:scale-95 transition-transform"
                  innerClassName="h-12 px-7 font-bold text-sm text-white flex items-center gap-2"
                >
                  <Plus size={16} />
                  <ShinyText text="Create Quiz" speed={3} />
                </StarBorder>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {quizzes && quizzes.length > 0 ? (
                  quizzes.map((q) => (
                    <div
                      key={q._id}
                      className="bg-white/[0.02] hover:bg-white/[0.045] backdrop-blur-md rounded-3xl p-6 transition flex flex-col justify-between group space-y-5"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-mono uppercase tracking-wider font-semibold px-3 py-1 rounded-full bg-white/[0.06] text-zinc-300">
                            {q.categoryId?.name || 'General'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditQuiz(q)}
                              className="w-8 h-8 rounded-full border border-white/15 hover:border-white/45 text-zinc-300 hover:text-white flex items-center justify-center transition cursor-pointer"
                              title="Edit Quiz"
                            >
                              <Edit size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuiz(q._id)}
                              className="w-8 h-8 rounded-full border border-white/15 hover:border-white/45 text-zinc-400 hover:text-white flex items-center justify-center transition cursor-pointer"
                              title="Delete Quiz"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                        <h3 className="text-xl font-bold line-clamp-1">
                          <ShinyText text={q.title} speed={3.5} />
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400 font-mono">
                          <span>{q.questions?.length || 0} Qs</span>
                          <span>{q.lobbyCountdown ?? 5}s start</span>
                          <span>{q.questionTimeLimit || q.questions?.[0]?.timeLimit || 20}s / Q</span>
                          <span>{q.resultsDuration ?? 6}s results</span>
                        </div>
                      </div>

                      <div className="pt-2 flex items-center justify-between">
                        <span className="text-xs text-zinc-400">{q.ownerId?.name || 'Creator'}</span>
                        <StarBorder
                          as="button"
                          type="button"
                          onClick={() => handleOpenEditQuiz(q)}
                          color="#E4E4E7"
                          speed="4s"
                          className="cursor-pointer active:scale-95"
                          innerClassName="h-9 px-5 text-xs font-bold text-white flex items-center"
                        >
                          <ShinyText text="Edit" speed={3} />
                        </StarBorder>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full py-16 text-center text-zinc-500 text-sm">
                    No quizzes created yet.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CHARACTERS */}
          {activeTab === 'avatars' && (
            <div key="tab-avatars" className="space-y-8 zync-screen-enter">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <h1 className="text-4xl sm:text-5xl font-black tracking-tight">
                  <ShinyText text="Characters" speed={3} />
                </h1>

                <StarBorder
                  as="button"
                  onClick={() => setShowCharModal(true)}
                  color="#E4E4E7"
                  speed="3.5s"
                  className="cursor-pointer active:scale-95 transition-transform"
                  innerClassName="h-12 px-7 font-bold text-sm text-white flex items-center gap-2"
                >
                  <Plus size={16} />
                  <ShinyText text="Add Character" speed={3} />
                </StarBorder>
              </div>

              {/* Character Prompt Region (Containerless) */}
              <div className="bg-white/[0.02] backdrop-blur-md rounded-3xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-2">
                  <h3 className="text-base font-bold">
                    <ShinyText text="Character Vector Prompt" speed={3.2} />
                  </h3>

                  <StarBorder
                    as="button"
                    type="button"
                    onClick={handleCopyPrompt}
                    color="#E4E4E7"
                    speed="3.8s"
                    className="cursor-pointer active:scale-95"
                    innerClassName="h-9 px-5 text-xs font-bold text-white flex items-center gap-1.5"
                  >
                    {copiedPrompt ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedPrompt ? 'Copied' : 'Copy'}</span>
                  </StarBorder>
                </div>

                <div className="bg-black/40 rounded-2xl p-4 font-mono text-xs text-zinc-300 max-h-44 overflow-y-auto leading-relaxed whitespace-pre-wrap select-all">
                  {masterPrompt}
                </div>
              </div>

              {/* Characters Roster Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
                {characters && characters.length > 0 ? (
                  characters.map((char) => {
                    const charMap = { [char.characterId]: char };
                    return (
                      <div
                        key={char._id}
                        className="bg-white/[0.02] hover:bg-white/[0.05] backdrop-blur-md rounded-3xl p-4 transition flex flex-col items-center justify-between text-center relative group"
                      >
                        <button
                          onClick={() => handleDeleteCharacter(char._id)}
                          className="absolute top-3 right-3 w-7 h-7 rounded-full border border-white/20 text-zinc-400 hover:text-white opacity-0 group-hover:opacity-100 transition flex items-center justify-center cursor-pointer"
                          title="Delete character"
                        >
                          <Trash2 size={12} />
                        </button>

                        <div className="py-2">
                          <CharacterAvatar
                            config={{ presetOutfit: char.characterId }}
                            mode="bust"
                            size={76}
                            characterRegistry={charMap}
                          />
                        </div>

                        <div className="w-full mt-2">
                          <div className="text-sm font-bold text-white truncate">{char.name}</div>
                          <div className="text-[10px] text-zinc-400 font-mono uppercase truncate mt-0.5">
                            {char.animeName || 'Category'}
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="col-span-full py-16 text-center text-zinc-500 text-sm">
                    No characters added yet.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Modal: Create / Edit Quiz */}
      {showQuizModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-2xl overflow-y-auto">
          <div className="bg-white/[0.03] border border-white/15 backdrop-blur-3xl rounded-3xl p-6 sm:p-8 max-w-2xl w-full space-y-6 shadow-2xl relative my-8">
            <div className="flex items-center justify-between pb-2">
              <h2 className="text-xl font-bold">
                <ShinyText text={editingQuizId ? 'Edit Quiz' : 'Create Quiz'} speed={3} />
              </h2>
              <button
                onClick={() => setShowQuizModal(false)}
                className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveQuiz} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase text-zinc-400">Title</label>
                <input
                  type="text"
                  placeholder="Quiz title"
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-white/15 text-white focus:outline-none focus:border-white/50"
                  required
                />
              </div>

              {/* Universal Quiz Timers */}
              <div className="p-4 rounded-2xl bg-white/[0.025] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-white">
                    Timers
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400">
                    {questions.length} / {guardrails.maxQuestionsCount || 50} questions
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-mono uppercase text-zinc-400">Start (s)</label>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      value={quizLobbyCountdown}
                      onChange={(e) => setQuizLobbyCountdown(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-2xl bg-white/[0.04] border border-white/15 text-white text-sm font-mono focus:outline-none focus:border-white/50"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-mono uppercase text-zinc-400">Question (s)</label>
                    <input
                      type="number"
                      min="5"
                      max={guardrails.maxQuestionDuration || 120}
                      value={quizQuestionTime}
                      onChange={(e) => setQuizQuestionTime(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-2xl bg-white/[0.04] border border-white/15 text-white text-sm font-mono focus:outline-none focus:border-white/50"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-mono uppercase text-zinc-400">Results (s)</label>
                    <input
                      type="number"
                      min="2"
                      max="60"
                      value={quizResultsDuration}
                      onChange={(e) => setQuizResultsDuration(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-2xl bg-white/[0.04] border border-white/15 text-white text-sm font-mono focus:outline-none focus:border-white/50"
                    />
                  </div>
                </div>
              </div>

              {/* Questions List */}
              <div className="space-y-4 pt-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                    Questions ({questions.length})
                  </h3>
                  <StarBorder
                    as="button"
                    type="button"
                    onClick={handleAddQuestion}
                    color="#E4E4E7"
                    speed="4s"
                    className="cursor-pointer"
                    innerClassName="h-9 px-4 text-xs font-bold text-white flex items-center gap-1.5"
                  >
                    <Plus size={14} />
                    <span>Add Question</span>
                  </StarBorder>
                </div>

                <div className="space-y-4 max-h-72 overflow-y-auto pr-1">
                  {questions.map((q, qIdx) => (
                    <div key={qIdx} className="p-4 rounded-2xl bg-white/[0.02] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-white">Question #{qIdx + 1}</span>
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveQuestion(qIdx)}
                            className="text-zinc-400 hover:text-white p-1 cursor-pointer"
                            title="Remove question"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        placeholder="Question text"
                        value={q.text}
                        onChange={(e) => {
                          const updated = [...questions];
                          updated[qIdx].text = e.target.value;
                          setQuestions(updated);
                        }}
                        className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/15 text-white text-sm focus:outline-none focus:border-white/50"
                        required
                      />

                      <div className="grid grid-cols-2 gap-2">
                        {q.options.map((opt, optIdx) => (
                          <div key={optIdx} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={`correct_${qIdx}`}
                              checked={q.correctIndex === optIdx}
                              onChange={() => {
                                const updated = [...questions];
                                updated[qIdx].correctIndex = optIdx;
                                setQuestions(updated);
                              }}
                              className="accent-white cursor-pointer"
                              title="Correct option"
                            />
                            <input
                              type="text"
                              placeholder={`Option ${['A', 'B', 'C', 'D'][optIdx] || optIdx + 1}`}
                              value={opt}
                              onChange={(e) => {
                                const updated = [...questions];
                                updated[qIdx].options[optIdx] = e.target.value;
                                setQuestions(updated);
                              }}
                              className="flex-1 h-9 px-3 rounded-xl bg-white/[0.04] border border-white/15 text-white text-xs focus:outline-none focus:border-white/50"
                              required={optIdx < 2}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowQuizModal(false)}
                  className="h-11 px-6 rounded-full border border-white/20 text-zinc-300 hover:text-white text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <StarBorder
                  as="button"
                  type="submit"
                  color="#FFFFFF"
                  speed="3.5s"
                  className="cursor-pointer"
                  innerClassName="h-11 px-8 text-xs font-bold text-white flex items-center justify-center"
                >
                  Save Quiz
                </StarBorder>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Character Avatar */}
      {showCharModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-2xl overflow-y-auto">
          <div className="bg-white/[0.03] border border-white/15 backdrop-blur-3xl rounded-3xl p-6 sm:p-8 max-w-lg w-full space-y-6 shadow-2xl relative my-8">
            <div className="flex items-center justify-between pb-2">
              <h2 className="text-xl font-bold">
                <ShinyText text="Add Character" speed={3} />
              </h2>
              <button
                onClick={() => setShowCharModal(false)}
                className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveCharacter} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase text-zinc-400">Character Name</label>
                <input
                  type="text"
                  placeholder="Character name"
                  value={charName}
                  onChange={(e) => setCharName(e.target.value)}
                  className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-white/15 text-white focus:outline-none focus:border-white/50"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase text-zinc-400">Category</label>
                <input
                  type="text"
                  placeholder="Category name"
                  value={charAnimeName}
                  onChange={(e) => setCharAnimeName(e.target.value)}
                  className="w-full h-12 px-4 rounded-2xl bg-white/[0.04] border border-white/15 text-white focus:outline-none focus:border-white/50"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase text-zinc-400">
                  Vector Graphic (.svg or .png)
                </label>

                <div className="border-2 border-dashed border-white/20 rounded-2xl p-6 text-center hover:border-white/50 transition cursor-pointer relative bg-white/[0.02]">
                  <input
                    type="file"
                    accept=".svg,.png,image/svg+xml,image/png"
                    onChange={handleGraphicUpload}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <div className="flex flex-col items-center justify-center space-y-2 pointer-events-none">
                    <UploadCloud size={28} className="text-white" />
                    <p className="text-xs font-bold text-white">Select .svg or .png file</p>
                  </div>
                </div>
              </div>

              {charSvgCode && (
                <div className="p-4 rounded-2xl bg-black/50 flex flex-col items-center justify-center relative overflow-hidden">
                  <div className="w-32 h-6 bg-white/15 rounded-full blur-md" />
                  {charImagePreview ? (
                    <img
                      src={charImagePreview}
                      alt="Preview"
                      className="w-24 h-28 object-contain"
                    />
                  ) : (
                    <div
                      className="w-24 h-28 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:object-contain"
                      dangerouslySetInnerHTML={{ __html: charSvgCode }}
                    />
                  )}
                </div>
              )}

              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCharModal(false)}
                  className="h-11 px-6 rounded-full border border-white/20 text-zinc-300 hover:text-white text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <StarBorder
                  as="button"
                  type="submit"
                  disabled={savingChar}
                  color="#FFFFFF"
                  speed="3.5s"
                  className="cursor-pointer"
                  innerClassName="h-11 px-8 text-xs font-bold text-white flex items-center justify-center"
                >
                  {savingChar ? 'Confirming...' : 'Confirm'}
                </StarBorder>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
