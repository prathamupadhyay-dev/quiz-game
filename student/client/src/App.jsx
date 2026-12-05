import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import confetti from 'canvas-confetti';
import {
  Sparkles,
  Shirt,
  CheckCircle2,
  XCircle,
  Pencil,
  Check,
  X,
  LogOut,
  HelpCircle,
  Send,
  Trophy,
  Users,
  Timer,
  TrendingUp,
  TrendingDown,
  Minus,
  Crown,
  Medal,
  Award,
  ArrowLeft,
  ArrowRight,
  Layers,
  AlertTriangle,
  Dices,
  Shuffle,
  Repeat,
  Lock
} from 'lucide-react';

import CharacterAvatar from './components/CharacterAvatar';
import WardrobeDrawer from './components/WardrobeDrawer';
import Hyperspeed from './components/reactbits/Hyperspeed';
import StarBorder from './components/reactbits/StarBorder';
import ShinyText from './components/reactbits/ShinyText';
import PortalSwitcher from './components/PortalSwitcher';

// Google Client ID
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const hasValidGoogleClientId = Boolean(
  GOOGLE_CLIENT_ID &&
  GOOGLE_CLIENT_ID.includes('.apps.googleusercontent.com') &&
  !GOOGLE_CLIENT_ID.includes('dummy')
);

// A / B / C / D monochrome options for anti-cheat pad & results stats
const PAD_OPTIONS = [
  {
    index: 0,
    letter: 'A',
    name: 'Option A',
    color: 'bg-white',
    hex: '#FFFFFF',
    border: 'border-white/25',
    shadow: 'shadow-white/10'
  },
  {
    index: 1,
    letter: 'B',
    name: 'Option B',
    color: 'bg-white',
    hex: '#FFFFFF',
    border: 'border-white/25',
    shadow: 'shadow-white/10'
  },
  {
    index: 2,
    letter: 'C',
    name: 'Option C',
    color: 'bg-white',
    hex: '#FFFFFF',
    border: 'border-white/25',
    shadow: 'shadow-white/10'
  },
  {
    index: 3,
    letter: 'D',
    name: 'Option D',
    color: 'bg-white',
    hex: '#FFFFFF',
    border: 'border-white/25',
    shadow: 'shadow-white/10'
  }
];

const AUTH_STORAGE_KEYS = [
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
];

function clearAllAuthStorage() {
  AUTH_STORAGE_KEYS.forEach((k) => localStorage.removeItem(k));
}

function getStoredAuthToken() {
  return (
    localStorage.getItem('zync_token') ||
    localStorage.getItem('zync_student_auth_token') ||
    localStorage.getItem('zync_student_token') ||
    localStorage.getItem('zync_admin_token') ||
    localStorage.getItem('zync_creator_token') ||
    localStorage.getItem('zync_principal_token') ||
    localStorage.getItem('zync_teacher_token') ||
    localStorage.getItem('zync_moderator_token') ||
    ''
  );
}

// Clear all auth keys immediately if arriving from a cross-portal signout
try {
  const initParams = new URLSearchParams(window.location.search);
  if (initParams.get('signout') === '1') {
    clearAllAuthStorage();
    initParams.delete('signout');
    const cleanQs = initParams.toString();
    window.history.replaceState({}, document.title, window.location.pathname + (cleanQs ? `?${cleanQs}` : ''));
  }
} catch (e) {}

export default function App() {
  // Responsive avatar size to ensure strict zero vertical scroll on mobile/phone viewports
  const [avatarStageSize, setAvatarStageSize] = useState(() => {
    if (typeof window === 'undefined') return 260;
    if (window.innerWidth < 640 || window.innerHeight < 680) return 155;
    if (window.innerWidth < 768 || window.innerHeight < 780) return 200;
    return 270;
  });

  useEffect(() => {
    const updateSize = () => {
      if (window.innerWidth < 640 || window.innerHeight < 680) setAvatarStageSize(155);
      else if (window.innerWidth < 768 || window.innerHeight < 780) setAvatarStageSize(200);
      else setAvatarStageSize(270);
    };
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // -------------------------------------------------------------
  // STATE: AUTH & STUDENT PROFILE
  // -------------------------------------------------------------
  const [authToken, setAuthToken] = useState(() => getStoredAuthToken());
  const [student, setStudent] = useState(() => {
    try {
      const saved = localStorage.getItem('zync_user');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [podiumComments, setPodiumComments] = useState([]);
  const [newPodiumComment, setNewPodiumComment] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [isWarping, setIsWarping] = useState(false);
  const [showStage, setShowStage] = useState(() => Boolean(getStoredAuthToken()));
  const warpTimeoutRef = useRef(null);

  const triggerWarp = (duration = 550) => {
    if (warpTimeoutRef.current) clearTimeout(warpTimeoutRef.current);
    setIsWarping(true);
    window.dispatchEvent(new CustomEvent('zync:warp', { detail: { duration } }));
    warpTimeoutRef.current = setTimeout(() => {
      setIsWarping(false);
    }, duration);
  };

  // -------------------------------------------------------------
  // STATE: CHARACTER CUSTOMIZER & WARDROBE
  // -------------------------------------------------------------
  const [isWardrobeOpen, setIsWardrobeOpen] = useState(false);
  const [avatarConfig, setAvatarConfig] = useState({
    skinColor: '#F5C7A9',
    hairStyle: 'curly',
    hairColor: '#24252D',
    faceExpression: 'smile',
    topType: 'hoodie',
    topColor: '#5E5CE6',
    bottomType: 'jeans',
    bottomColor: '#1E293B',
    shoesType: 'sneakers',
    shoesColor: '#F8FAFC',
    accessory: 'none',
    presetOutfit: 'naruto'
  });
  const initialAvatarConfigRef = useRef(null);
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);

  // -------------------------------------------------------------
  // STATE: DYNAMIC ANIME CATEGORIES & CHARACTERS (FROM MONGODB)
  // -------------------------------------------------------------
  const [animeCategories, setAnimeCategories] = useState([]);
  const [characterList, setCharacterList] = useState([]);
  const [characterRegistry, setCharacterRegistry] = useState({});

  useEffect(() => {
    fetch('/api/student/characters')
      .then(res => res.json())
      .then(data => {
        if (data.categories && data.characters) {
          setAnimeCategories(data.categories);
          setCharacterList(data.characters);
          const reg = {};
          data.characters.forEach(c => {
            const key = c.characterId || c._id;
            reg[key] = c;
          });
          setCharacterRegistry(reg);
        }
      })
      .catch(err => console.error('Failed to load dynamic characters:', err));
  }, []);

  // -------------------------------------------------------------
  // STATE: IN-GAME MATCH NICKNAME (SEPARATE FROM ACCOUNT USERNAME)
  // -------------------------------------------------------------
  const [gameNickname, setGameNickname] = useState(() => {
    try {
      const saved = localStorage.getItem('zync_user');
      const u = saved ? JSON.parse(saved) : null;
      return u?.username || '';
    } catch (e) {
      return '';
    }
  });
  const [isEditingNickname, setIsEditingNickname] = useState(false);
  const [tempNickname, setTempNickname] = useState('');
  const [nicknameError, setNicknameError] = useState('');

  useEffect(() => {
    if (student?.username && !gameNickname) {
      setGameNickname(student.username);
    }
  }, [student?.username]);

  // -------------------------------------------------------------
  // STATE: ROOM PIN & IN-GAME SESSION
  // -------------------------------------------------------------
  const [pin, setPin] = useState('');
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [session, setSession] = useState(() => {
    const saved = localStorage.getItem('zync_student_session');
    return saved ? JSON.parse(saved) : null;
  });
  const [gameState, setGameState] = useState(null);
  const [isRemoved, setIsRemoved] = useState(false);

  // -------------------------------------------------------------
  // STATE: QUIZ & PRESENTATION ACTIONS
  // -------------------------------------------------------------
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [slideComment, setSlideComment] = useState('');
  const [confusedSent, setConfusedSent] = useState(false);
  const [repeatSent, setRepeatSent] = useState(false);
  const [showAskDoubt, setShowAskDoubt] = useState(false);
  const [doubtText, setDoubtText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [resultsActiveTab, setResultsActiveTab] = useState('stats');

  const confettiFiredRef = useRef(false);

  // -------------------------------------------------------------
  // AUTH INITIALIZATION
  // -------------------------------------------------------------
  useEffect(() => {
    if (authToken) {
      fetch('/api/student/me', {
        headers: { Authorization: `Bearer ${authToken}` }
      })
        .then(res => {
          if (!res.ok) throw new Error('Session expired');
          return res.json();
        })
        .then(data => {
          if (data.student) {
            setStudent(data.student);
            localStorage.setItem('zync_token', authToken);
            localStorage.setItem('zync_user', JSON.stringify(data.student));
            if (data.student.avatarConfig) {
              setAvatarConfig(data.student.avatarConfig);
            }
          }
        })
        .catch(() => {
          clearAllAuthStorage();
          setAuthToken('');
          setStudent(null);
          setShowStage(false);
        });
    }
  }, [authToken]);

  // Real Google Login Success
  const handleGoogleSuccess = async credentialResponse => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: credentialResponse.credential })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to authenticate');

      localStorage.setItem('zync_token', data.token);
      localStorage.setItem('zync_user', JSON.stringify(data.student));
      localStorage.setItem('zync_student_auth_token', data.token);
      setAuthToken(data.token);
      setStudent(data.student);
      setShowStage(true);
      if (data.student.avatarConfig) {
        setAvatarConfig(data.student.avatarConfig);
      }
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  // Submit Login or Register
  const handleAuthSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!authUsername.trim() || !authPassword) {
      setAuthError('Please fill in all required fields');
      return;
    }

    if (authMode === 'register' && authPassword !== authConfirmPassword) {
      setAuthError('Passwords do not match');
      return;
    }

    setAuthLoading(true);
    setAuthError('');

    try {
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body = authMode === 'register'
        ? {
            username: authUsername.toLowerCase().trim(),
            password: authPassword,
            confirmPassword: authConfirmPassword
          }
        : {
            username: authUsername.toLowerCase().trim(),
            password: authPassword
          };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      setIsWarping(true);
      const authenticatedUser = data.user || data.student;
      localStorage.setItem('zync_token', data.token);
      localStorage.setItem('zync_user', JSON.stringify(authenticatedUser));
      localStorage.setItem('zync_student_auth_token', data.token);
      localStorage.setItem('zync_admin_token', data.token);
      localStorage.setItem('zync_creator_token', data.token);
      localStorage.setItem('zync_principal_token', data.token);
      localStorage.setItem('zync_teacher_token', data.token);
      localStorage.setItem('zync_moderator_token', data.token);

      setAuthToken(data.token);
      setStudent(authenticatedUser);
      if (authenticatedUser?.avatarConfig) {
        setAvatarConfig(authenticatedUser.avatarConfig);
      }

      // Check role redirection or ?redirect= query param
      const params = new URLSearchParams(window.location.search);
      const redirectParam = params.get('redirect');
      const userRole = (authenticatedUser?.role || 'user').toLowerCase();
      const isMultiPortDev = window.location.port === '5172';

      const roleAllowedPortals = {
        admin: ['/admin', '/creator', '/principal', '/presentor', '/teacher', '/presenter', '/moderator'],
        creator: ['/creator', '/principal'],
        principal: ['/creator', '/principal'],
        presentor: ['/presentor', '/teacher', '/presenter'],
        teacher: ['/presentor', '/teacher', '/presenter'],
        moderator: ['/moderator'],
        user: [],
        student: []
      };

      const allowedDestinations = roleAllowedPortals[userRole] || [];
      const isAllowedRedirect = redirectParam && allowedDestinations.some(allowed => redirectParam.startsWith(allowed));

      if (isAllowedRedirect) {
        let dest = redirectParam;
        if (isMultiPortDev) {
          if (dest.startsWith('/')) {
            const portMap = {
              '/admin': '5171',
              '/creator': '5175',
              '/principal': '5175',
              '/presentor': '5173',
              '/teacher': '5173',
              '/moderator': '5174'
            };
            const targetPort = portMap[dest] || '5172';
            dest = `http://${window.location.hostname}:${targetPort}`;
          }
          const hasQuery = dest.includes('?');
          window.location.href = `${dest}${hasQuery ? '&' : '?'}token=${encodeURIComponent(data.token)}&user=${encodeURIComponent(JSON.stringify(authenticatedUser))}`;
          return;
        } else {
          window.location.href = dest;
          return;
        }
      }

      if (redirectParam && !isAllowedRedirect) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      if (isMultiPortDev) {
        const portMap = {
          admin: '5171',
          creator: '5175',
          principal: '5175',
          presentor: '5173',
          teacher: '5173',
          moderator: '5174'
        };
        const targetPort = portMap[userRole];
        if (targetPort) {
          window.location.href = `http://${window.location.hostname}:${targetPort}/?token=${encodeURIComponent(data.token)}&user=${encodeURIComponent(JSON.stringify(authenticatedUser))}`;
          return;
        }
      } else {
        const pathMap = {
          admin: '/admin',
          creator: '/creator',
          principal: '/creator',
          presentor: '/presentor',
          teacher: '/presentor',
          moderator: '/moderator'
        };
        const targetPath = pathMap[userRole];
        if (targetPath) {
          window.location.href = targetPath;
          return;
        }
      }

      setTimeout(() => {
        setShowStage(true);
        setIsWarping(false);
      }, 900);
    } catch (err) {
      setAuthError(err.message);
      setIsWarping(false);
    } finally {
      setAuthLoading(false);
    }
  };

  // Send celebratory live comment on podium
  const handleSendPodiumComment = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!newPodiumComment.trim() || !session) return;
    setSendingComment(true);
    try {
      await fetch('/api/comments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.sessionToken}`,
          'x-session-token': session.sessionToken
        },
        body: JSON.stringify({
          text: newPodiumComment.trim()
        })
      });
      setNewPodiumComment('');
    } catch (err) {
      console.error('Failed to send comment:', err);
    } finally {
      setSendingComment(false);
    }
  };

  const handleGuestLogin = async () => {
    if (authLoading || isWarping) return;
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/auth/guest', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to start guest session');
      }

      setIsWarping(true);
      window.dispatchEvent(new CustomEvent('zync:warp', { detail: { duration: 750 } }));
      const guestUser = data.user || data.student;
      localStorage.setItem('zync_token', data.token);
      localStorage.setItem('zync_user', JSON.stringify(guestUser));
      localStorage.setItem('zync_student_auth_token', data.token);

      setAuthToken(data.token);
      setStudent(guestUser);
      setGameNickname(guestUser?.username || 'Guest');
      if (guestUser?.avatarConfig) {
        setAvatarConfig(guestUser.avatarConfig);
      }

      setTimeout(() => {
        setShowStage(true);
        setIsWarping(false);
      }, 650);
    } catch (err) {
      setAuthError(err.message || 'Unable to join as guest');
      setIsWarping(false);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = () => {
    clearAllAuthStorage();
    setAuthToken('');
    setStudent(null);
    setGameNickname('');
    setSession(null);
    setGameState(null);
    setIsWardrobeOpen(false);
    setShowStage(false);
    setIsWarping(false);
  };

  // 1-Click Auto-generate new match nickname (in-game display only, does not change account username)
  const handleRandomizeNickname = async () => {
    try {
      const res = await fetch('/api/student/generate-username');
      const data = await res.json();
      if (data.username) {
        setGameNickname(data.username);
      }
    } catch (e) {
      const fallbackNames = ['ShadowNinja', 'CyberPulse', 'NeonVortex', 'PixelTiger', 'NovaStrike', 'QuantumRider'];
      const randomName = fallbackNames[Math.floor(Math.random() * fallbackNames.length)] + Math.floor(Math.random() * 99 + 1);
      setGameNickname(randomName);
    }
  };

  // 1-Click Auto-generate new avatar outfit
  const handleRandomizeOutfit = async () => {
    try {
      const res = await fetch('/api/student/generate-avatar');
      const data = await res.json();
      if (data.avatarConfig) {
        setAvatarConfig(data.avatarConfig);
        // If wardrobe is NOT open, auto-persist to database immediately
        // While customizing in wardrobe, dice rolls are previews until "Save Character" is clicked!
        if (authToken && !isWardrobeOpen) {
          await fetch('/api/student/profile', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`
            },
            body: JSON.stringify({ avatarConfig: data.avatarConfig })
          });
          setStudent(prev => ({ ...prev, avatarConfig: data.avatarConfig }));
        }
      }
    } catch (e) {}
  };

  // -------------------------------------------------------------
  // OPEN & CANCEL WARDROBE (WITH BACKUP / REVERT)
  // -------------------------------------------------------------
  const handleOpenWardrobe = () => {
    initialAvatarConfigRef.current = { ...avatarConfig };
    setIsWardrobeOpen(true);
  };

  const handleCancelWardrobe = () => {
    if (initialAvatarConfigRef.current) {
      setAvatarConfig({ ...initialAvatarConfigRef.current });
    }
    setIsWardrobeOpen(false);
  };

  // -------------------------------------------------------------
  // RANDOMIZE CHARACTERS (MALE & FEMALE DICE BUTTONS FROM MONGODB)
  // -------------------------------------------------------------
  const handleRandomMale = () => {
    const maleChars = characterList.filter(c => c.gender === 'male');
    const poolList = maleChars.length > 0 ? maleChars : characterList;
    if (!poolList.length) return;
    const currentId = avatarConfig.presetOutfit || 'naruto';
    const pool = poolList.filter(c => (c.characterId || c._id) !== currentId);
    const pick = pool.length > 0
      ? pool[Math.floor(Math.random() * pool.length)]
      : poolList[Math.floor(Math.random() * poolList.length)];
    setAvatarConfig(prev => ({
      ...prev,
      presetOutfit: pick.characterId || pick._id
    }));
  };

  const handleRandomFemale = () => {
    const femaleChars = characterList.filter(c => c.gender === 'female');
    if (!femaleChars.length) return;
    const currentId = avatarConfig.presetOutfit || 'naruto';
    const pool = femaleChars.filter(c => (c.characterId || c._id) !== currentId);
    const pick = pool.length > 0
      ? pool[Math.floor(Math.random() * pool.length)]
      : femaleChars[Math.floor(Math.random() * femaleChars.length)];
    setAvatarConfig(prev => ({
      ...prev,
      presetOutfit: pick.characterId || pick._id
    }));
  };

  // -------------------------------------------------------------
  // SAVE AVATAR CONFIG
  // -------------------------------------------------------------
  const handleSaveAvatar = async () => {
    if (!authToken) return;
    setIsSavingAvatar(true);
    try {
      const res = await fetch('/api/student/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({ avatarConfig })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.token) {
          localStorage.setItem('zync_token', data.token);
          localStorage.setItem('zync_student_auth_token', data.token);
          setAuthToken(data.token);
        }
        if (data.student) {
          localStorage.setItem('zync_user', JSON.stringify(data.student));
          setStudent(data.student);
        }
        initialAvatarConfigRef.current = { ...avatarConfig };
        setIsWardrobeOpen(false);
      }
    } catch (err) {
      console.error('Failed to save avatar:', err);
    } finally {
      setIsSavingAvatar(false);
    }
  };

  // -------------------------------------------------------------
  // UPDATE MATCH NICKNAME (IN-GAME DISPLAY ONLY)
  // -------------------------------------------------------------
  const handleSaveNickname = () => {
    const clean = tempNickname.trim();
    if (!clean) {
      setNicknameError('Nickname cannot be empty');
      return;
    }
    if (clean.length < 2 || clean.length > 24) {
      setNicknameError('Nickname must be 2-24 characters');
      return;
    }
    setGameNickname(clean);
    setNicknameError('');
    setIsEditingNickname(false);
  };

  // -------------------------------------------------------------
  // JOIN GAME ROOM
  // -------------------------------------------------------------
  const handleJoinGame = async e => {
    e.preventDefault();
    if (!pin.trim()) {
      setJoinError('Enter 6-digit code');
      return;
    }

    setJoinLoading(true);
    setJoinError('');

    try {
      const matchNickname = (gameNickname || student?.username || `Player${Math.floor(Math.random() * 1000)}`).trim();
      const res = await fetch('/api/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin: pin.trim(),
          nickname: matchNickname,
          avatarConfig,
          studentId: student ? student._id : null
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to join');
      }

      const sessionData = {
        sessionToken: data.player.sessionToken,
        playerId: data.player._id,
        nickname: data.player.nickname || matchNickname,
        avatarConfig: data.player.avatarConfig || avatarConfig,
        pin: data.game.pin,
        gameId: data.game._id
      };

      localStorage.setItem('zync_student_session', JSON.stringify(sessionData));
      setSession(sessionData);
      setIsRemoved(false);
      confettiFiredRef.current = false;
    } catch (err) {
      setJoinError(err.message);
    } finally {
      setJoinLoading(false);
    }
  };

  const handleLeaveGame = async () => {
    const token = session?.sessionToken;
    const pId = session?.playerId;
    const pPin = session?.pin || gameState?.pin || pin;
    const pNickname = session?.nickname || gameNickname || student?.username;
    const sId = student?._id || null;

    localStorage.removeItem('zync_student_session');
    setSession(null);
    setGameState(null);
    setSelectedChoice(null);
    setIsRemoved(false);

    try {
      await fetch('/api/game/leave', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          sessionToken: token,
          playerId: pId,
          nickname: pNickname,
          pin: pPin,
          studentId: sId
        })
      });
    } catch (e) {
      console.error('Leave game error:', e);
    }
  };

  // -------------------------------------------------------------
  // REAL-TIME SSE GAME SYNC + CLOCK-OFFSET 100MS TIMER
  // -------------------------------------------------------------
  const serverOffsetRef = useRef(0);
  const [liveTickNow, setLiveTickNow] = useState(() => Date.now());
  const sseGameId = session?.gameId || gameState?.gameId || null;

  useEffect(() => {
    if (!session) return;
    const tick = setInterval(() => {
      setLiveTickNow(Date.now());
    }, 100);
    return () => clearInterval(tick);
  }, [session]);

  useEffect(() => {
    if (!session || !session.sessionToken) return;

    let isMounted = true;
    const pollState = async () => {
      try {
        const res = await fetch('/api/game/state', {
          headers: {
            Authorization: `Bearer ${session.sessionToken}`
          }
        });

        if (res.status === 403) {
          if (isMounted) setIsRemoved(true);
          return;
        }

        if (res.status === 401) {
          if (isMounted) {
            localStorage.removeItem('zync_student_session');
            setSession(null);
          }
          return;
        }

        if (res.ok) {
          const data = await res.json();
          if (data.serverNow) {
            serverOffsetRef.current = data.serverNow - Date.now();
          }
          if (isMounted) {
            setGameState(data);
            if (data.hasAnswered && data.answerChoice !== null && data.answerChoice !== undefined) {
              setSelectedChoice(data.answerChoice);
            }
          }
        }
      } catch (err) {}
    };

    pollState();
    const interval = setInterval(pollState, 1500);

    let es = null;
    if (sseGameId) {
      try {
        es = new EventSource(`/api/games/${sseGameId}/events`);
        es.onmessage = (event) => {
          if (!isMounted) return;
          try {
            const payload = JSON.parse(event.data);
            if (payload.serverNow) {
              serverOffsetRef.current = payload.serverNow - Date.now();
            }
            setLiveTickNow(Date.now());
            pollState();
          } catch (err) {
            pollState();
          }
        };
      } catch (err) {}
    }

    return () => {
      isMounted = false;
      clearInterval(interval);
      if (es) es.close();
    };
  }, [session, sseGameId]);

  // Reset answer choice on question change
  const prevQuestionIndex = useRef(null);
  useEffect(() => {
    if (gameState && gameState.status === 'question') {
      if (prevQuestionIndex.current !== gameState.currentIndex) {
        prevQuestionIndex.current = gameState.currentIndex;
        if (!gameState.hasAnswered) {
          setSelectedChoice(null);
        }
      }
    }
  }, [gameState]);

  // Confetti on game end + Hyperspeed warp on screen transition
  const currentScreenPhase =
    !authToken || !student || !showStage
      ? `auth-${authMode}`
      : isRemoved
        ? 'removed'
        : !session
          ? `stage-${isWardrobeOpen ? 'wardrobe' : 'join'}`
          : !gameState
            ? 'syncing'
            : `${gameState.status}-${gameState.currentIndex ?? 0}`;

  const prevScreenPhaseRef = useRef(currentScreenPhase);
  useEffect(() => {
    if (prevScreenPhaseRef.current !== currentScreenPhase) {
      prevScreenPhaseRef.current = currentScreenPhase;
      triggerWarp(550);
    }
  }, [currentScreenPhase]);

  useEffect(() => {
    if (gameState && gameState.status === 'ended' && !confettiFiredRef.current) {
      confettiFiredRef.current = true;
      try {
        confetti({
          particleCount: 90,
          spread: 70,
          colors: ['#FFFFFF', '#E4E4E7', '#D4D4D8', '#A1A1AA'],
          origin: { y: 0.6 }
        });
      } catch (e) {}
    }
  }, [gameState]);

  // Poll live Danmaku comments during podium celebration
  useEffect(() => {
    if (!session || !gameState || gameState.status !== 'ended') return;
    let isMounted = true;
    const fetchComments = async () => {
      try {
        const res = await fetch('/api/comments', {
          headers: {
            Authorization: `Bearer ${session.sessionToken}`,
            'x-session-token': session.sessionToken
          }
        });
        if (res.ok && isMounted) {
          const data = await res.json();
          if (data.comments) setPodiumComments(data.comments);
        }
      } catch (e) {}
    };
    fetchComments();
    const interval = setInterval(fetchComments, 2000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [session, gameState?.status]);


  // Submit Answer
  const handleAnswer = async choiceIndex => {
    if (selectedChoice !== null || !session) return;
    setSelectedChoice(choiceIndex);

    try {
      await fetch('/api/answer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.sessionToken}`
        },
        body: JSON.stringify({
          questionIndex: gameState?.currentIndex || 0,
          choice: choiceIndex
        })
      });
    } catch (err) {
      console.error('Answer error:', err);
    }
  };

  const handleSlideComment = async e => {
    if (e && e.preventDefault) e.preventDefault();
    if (!slideComment.trim() || !session) return;
    setCommentError('');
    try {
      const res = await fetch('/api/presentations/comment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.sessionToken}`,
          'x-session-token': session.sessionToken
        },
        body: JSON.stringify({
          slideIndex: gameState?.currentIndex || 0,
          text: slideComment.trim()
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setCommentError(data.error || 'Live commenting disabled by Class Monitor');
        setTimeout(() => setCommentError(''), 3000);
        return;
      }

      setSlideComment('');
    } catch (err) {
      setCommentError('Failed to send comment');
      setTimeout(() => setCommentError(''), 3000);
    }
  };

  const handleConfused = async () => {
    if (confusedSent || !session) return;
    try {
      await fetch('/api/presentations/confused', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.sessionToken}`,
          'x-session-token': session.sessionToken
        },
        body: JSON.stringify({
          slideIndex: gameState?.currentIndex || 0
        })
      });
      setConfusedSent(true);
      setTimeout(() => setConfusedSent(false), 2500);
    } catch (err) {}
  };

  const handleRepeat = async () => {
    if (repeatSent || !session) return;
    try {
      await fetch('/api/presentations/repeat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.sessionToken}`,
          'x-session-token': session.sessionToken
        },
        body: JSON.stringify({
          slideIndex: gameState?.currentIndex || 0
        })
      });
      setRepeatSent(true);
      setTimeout(() => setRepeatSent(false), 2500);
    } catch (err) {}
  };

  const handleSendDoubt = async e => {
    if (e && e.preventDefault) e.preventDefault();
    if (!doubtText.trim() || !session) return;
    try {
      await fetch('/api/presentations/doubt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.sessionToken}`,
          'x-session-token': session.sessionToken
        },
        body: JSON.stringify({
          slideIndex: gameState?.currentIndex || 0,
          text: doubtText.trim()
        })
      });
      setDoubtText('');
      setShowAskDoubt(false);
      alert('Your question was sent to the teacher!');
    } catch (err) {
      alert('Failed to send question');
    }
  };

  // ---------------------------------------------------------------------------
  // SCREEN RENDERER INSIDE PERSISTENT HYPERSPEED STARFIELD
  // ---------------------------------------------------------------------------
  const renderScreen = () => {
    // SCREEN 1: CONTAINERLESS LOGIN / SIGN UP (CENTERED, NO SCROLL)
    if (!authToken || !student || !showStage) {
      return (
        <motion.div
          key={`auth-${authMode}`}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={
            isWarping
              ? { opacity: 0, scale: 0.85, filter: 'blur(12px)', transition: { duration: 0.45 } }
              : { opacity: 1, scale: 1, filter: 'blur(0px)', transition: { duration: 0.4 } }
          }
          className="relative z-10 h-full w-full flex flex-col items-center justify-center px-6 py-4 select-none"
        >
          <div className="w-full max-w-md flex flex-col items-center text-center">
            <h1 className="text-4xl sm:text-6xl font-black tracking-[0.26em] mb-6 sm:mb-8">
              <ShinyText text="ZYNC" speed={2.6} />
            </h1>

            {authError && (
              <div className="w-full mb-4 px-4 py-2 rounded-full bg-white/[0.06] border border-white/25 text-white text-xs sm:text-sm font-medium text-center">
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="w-full space-y-3.5 sm:space-y-4">
              <div className="space-y-1.5 text-center">
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
                  <ShinyText text="Username" speed={3.8} />
                </label>
                <input
                  type="text"
                  value={authUsername}
                  onChange={(e) => {
                    const val = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
                    setAuthUsername(val);
                  }}
                  placeholder="username"
                  maxLength={24}
                  required
                  className="w-full h-12 sm:h-14 px-6 bg-white/[0.03] border border-white/20 focus:border-white/60 rounded-full text-base sm:text-lg font-mono text-center text-white placeholder:text-zinc-600 outline-none transition-all backdrop-blur-md"
                />
              </div>

              <div className="space-y-1.5 text-center">
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
                  <ShinyText text="Password" speed={3.8} />
                </label>
                <input
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full h-12 sm:h-14 px-6 bg-white/[0.03] border border-white/20 focus:border-white/60 rounded-full text-base sm:text-lg text-center text-white placeholder:text-zinc-600 outline-none transition-all backdrop-blur-md"
                />
              </div>

              {authMode === 'register' && (
                <div className="space-y-1.5 text-center">
                  <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
                    <ShinyText text="Confirm Password" speed={3.8} />
                  </label>
                  <input
                    type="password"
                    value={authConfirmPassword}
                    onChange={(e) => setAuthConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full h-12 sm:h-14 px-6 bg-white/[0.03] border border-white/20 focus:border-white/60 rounded-full text-base sm:text-lg text-center text-white placeholder:text-zinc-600 outline-none transition-all backdrop-blur-md"
                  />
                </div>
              )}

              <div className="pt-1">
                <StarBorder
                  as="button"
                  type="submit"
                  disabled={authLoading || isWarping}
                  color="#E4E4E7"
                  speed="3.5s"
                  className="w-full cursor-pointer active:scale-95 transition-transform"
                  innerClassName="h-12 sm:h-14 px-8 flex items-center justify-center"
                >
                  <div className="font-bold text-base sm:text-lg tracking-wide flex items-center justify-center gap-2.5 text-white">
                    <ShinyText
                      text={isWarping ? 'Entering...' : authLoading ? 'Verifying...' : authMode === 'login' ? 'Login' : 'Sign Up'}
                      speed={2.8}
                    />
                    <ArrowRight size={19} />
                  </div>
                </StarBorder>
              </div>
            </form>

            {/* Instant 1-Tap Temporary Guest Login */}
            <div className="w-full mt-3">
              <StarBorder
                as="button"
                type="button"
                onClick={handleGuestLogin}
                disabled={authLoading || isWarping}
                color="#A1A1AA"
                speed="4.2s"
                className="w-full cursor-pointer active:scale-95 transition-transform"
                innerClassName="h-11 sm:h-12 px-6 flex items-center justify-center"
              >
                <div className="font-bold text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 text-white">
                  <ShinyText text="Guest Login" speed={3} />
                  <ArrowRight size={16} />
                </div>
              </StarBorder>
            </div>

            <div className="mt-5 flex flex-col items-center gap-2.5 w-full">
              <span className="text-xs sm:text-sm text-zinc-400">
                {authMode === 'login' ? "Don't have an account?" : 'Already have an account?'}
              </span>
              <StarBorder
                as="button"
                type="button"
                onClick={() => {
                  triggerWarp(420);
                  setAuthError('');
                  setAuthMode(authMode === 'login' ? 'register' : 'login');
                }}
                color="#E4E4E7"
                speed="4s"
                className="cursor-pointer active:scale-95 transition-transform"
                innerClassName="h-10 sm:h-11 px-8 flex items-center justify-center text-sm font-bold text-white"
              >
                <ShinyText text={authMode === 'login' ? 'Sign Up' : 'Login'} speed={3} />
              </StarBorder>
            </div>
          </div>
        </motion.div>
      );
    }

    // REMOVED / KICKED MODAL
    if (isRemoved) {
      return (
        <div className="relative z-10 h-full w-full flex items-center justify-center p-6 zync-screen-enter">
          <div className="max-w-xs w-full text-center space-y-5">
            <XCircle className="w-12 h-12 text-white/85 mx-auto" />
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold">
                <ShinyText text="Removed from Room" speed={3} />
              </h2>
              <p className="text-xs text-zinc-400">You were disconnected from this session.</p>
            </div>
            <StarBorder
              as="button"
              type="button"
              onClick={handleLeaveGame}
              color="#E4E4E7"
              className="w-full cursor-pointer"
              innerClassName="h-12 flex items-center justify-center font-bold text-sm text-white"
            >
              <ShinyText text="Return" speed={3} />
            </StarBorder>
          </div>
        </div>
      );
    }

    // SCREEN 2: CHARACTER STAGE & JOIN SPACE (ZERO SCROLL ON MOBILE & DESKTOP)
    if (!session) {
      const currentCharId = avatarConfig.presetOutfit || 'naruto';
      const currentCharData =
        characterRegistry[currentCharId] ||
        characterList.find((c) => c.characterId === currentCharId) ||
        characterList[0] || {
          name: 'Naruto Uzumaki'
        };

      return (
        <div className="relative z-10 h-full w-full flex flex-col justify-between pt-14 pb-3 px-4 sm:px-8 select-none zync-screen-enter">
          <PortalSwitcher current="user" currentUser={student} />

          {/* Single Zero-Scroll Stage: Controls FIRST on mobile so CODE & Enter are immediately visible */}
          <main className="w-full max-w-5xl mx-auto flex-1 flex items-center justify-center min-h-0">
            <div className="w-full flex flex-col md:flex-row items-center justify-center gap-5 sm:gap-10 md:gap-16 min-h-0">
              {/* LEFT / TOP ON MOBILE: Nickname + Room Code + Enter */}
              <div className="w-full md:w-1/2 flex flex-col justify-center min-w-0 max-w-md shrink-0">
                <AnimatePresence mode="wait">
                  {!isWardrobeOpen ? (
                    <motion.div
                      key="room-controls"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.18 }}
                      className="w-full flex flex-col gap-3.5 sm:gap-5"
                    >
                      {/* 1. Nickname Row + Dice */}
                      <div className="flex flex-col gap-1.5 w-full">
                        <div className="flex items-center gap-3 w-full">
                          <StarBorder
                            as="div"
                            color="#E4E4E7"
                            speed="4s"
                            className="flex-1"
                            innerClassName="h-14 sm:h-15 px-5 flex items-center justify-between"
                          >
                            {isEditingNickname ? (
                              <div className="flex items-center gap-2 w-full">
                                <input
                                  type="text"
                                  value={tempNickname}
                                  onChange={(e) => setTempNickname(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveNickname();
                                    if (e.key === 'Escape') setIsEditingNickname(false);
                                  }}
                                  maxLength={24}
                                  placeholder="Nickname"
                                  className="bg-transparent border-none text-white text-base sm:text-lg font-bold px-1 focus:outline-none flex-1 font-mono tracking-wide text-center"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={handleSaveNickname}
                                  className="w-8 h-8 rounded-full bg-white text-black hover:opacity-90 flex items-center justify-center transition-all cursor-pointer active:scale-95 shrink-0"
                                  title="Save"
                                >
                                  <Check size={16} className="stroke-[2.5]" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setIsEditingNickname(false)}
                                  className="w-8 h-8 rounded-full bg-transparent text-zinc-300 hover:text-white border border-white/25 flex items-center justify-center transition-all cursor-pointer active:scale-95 shrink-0"
                                  title="Cancel"
                                >
                                  <X size={16} />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setTempNickname(gameNickname || student?.username || '');
                                  setIsEditingNickname(true);
                                }}
                                className="flex items-center justify-center hover:opacity-85 transition-opacity cursor-pointer text-center w-full truncate py-1"
                                title="Edit Nickname"
                              >
                                <ShinyText
                                  text={gameNickname || student?.username || 'Player'}
                                  speed={3.2}
                                  className="font-extrabold text-lg sm:text-xl tracking-wider truncate"
                                />
                              </button>
                            )}
                          </StarBorder>

                          <button
                            type="button"
                            onClick={handleRandomizeNickname}
                            title="Random Nickname"
                            className="w-14 h-14 sm:w-15 sm:h-15 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/25 hover:border-white/55 text-white transition-all cursor-pointer flex items-center justify-center active:scale-95 shrink-0 backdrop-blur-md"
                          >
                            <Dices size={21} />
                          </button>
                        </div>

                        {nicknameError && (
                          <p className="text-zinc-200 text-xs font-medium px-3 text-center">{nicknameError}</p>
                        )}
                      </div>

                      {/* 2. CODE Input + Floating Join Button */}
                      <div className="flex flex-col gap-1.5 w-full">
                        <form onSubmit={handleJoinGame} className="flex items-center gap-3 w-full">
                          <StarBorder
                            as="div"
                            color="#E4E4E7"
                            speed="4s"
                            className="flex-1"
                            innerClassName="h-14 sm:h-15 px-5 flex items-center justify-center"
                          >
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={6}
                              value={pin}
                              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                              placeholder="CODE"
                              className="w-full text-center text-2xl sm:text-3xl tracking-[0.28em] font-black bg-transparent border-none text-white placeholder-white/25 focus:outline-none font-mono"
                            />
                          </StarBorder>

                          <StarBorder
                            as="button"
                            type="submit"
                            disabled={joinLoading || pin.length < 4}
                            title="Join Room"
                            color="#FFFFFF"
                            speed="3.5s"
                            className={`cursor-pointer transition-transform active:scale-95 shrink-0 ${
                              pin.length < 4 ? 'opacity-35 pointer-events-none' : ''
                            }`}
                            innerClassName="w-14 h-14 sm:w-15 sm:h-15 flex items-center justify-center"
                          >
                            {joinLoading ? (
                              <Sparkles size={20} className="animate-spin text-white" />
                            ) : (
                              <ArrowRight size={22} className="text-white stroke-[2.5]" />
                            )}
                          </StarBorder>
                        </form>

                        {joinError && (
                          <div className="py-1.5 px-3 rounded-full bg-white/[0.06] border border-white/20 text-white text-xs text-center font-medium">
                            {joinError}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="wardrobe-catalog"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.18 }}
                      className="w-full"
                    >
                      <WardrobeDrawer
                        config={avatarConfig}
                        onChange={(newConfig) => setAvatarConfig(newConfig)}
                        categories={animeCategories}
                        characters={characterList}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* RIGHT / BOTTOM ON MOBILE: Character Preview + Switch */}
              <div className="w-full md:w-1/2 flex flex-col items-center justify-center text-center select-none min-h-0">
                <div className="relative flex flex-col items-center mb-1.5 sm:mb-3">
                  <div className="absolute bottom-2 w-56 sm:w-72 h-12 rounded-[100%] bg-white/[0.08] blur-2xl pointer-events-none" />
                  <div className="absolute bottom-2 w-40 sm:w-52 h-6 bg-white/15 rounded-[100%] blur-md pointer-events-none" />

                  <CharacterAvatar
                    config={avatarConfig}
                    mode="fullBody"
                    size={isWardrobeOpen ? Math.min(avatarStageSize, 145) : avatarStageSize}
                    animate="idle"
                    characterRegistry={characterRegistry}
                  />
                </div>

                <div className="mb-2 sm:mb-4">
                  <h2 className="text-xl sm:text-3xl font-black tracking-wide">
                    <ShinyText text={currentCharData?.name || 'Naruto Uzumaki'} speed={3.2} />
                  </h2>
                </div>

                <div className="flex flex-col items-center w-full min-h-[48px] justify-center">
                  <AnimatePresence mode="wait">
                    {!isWardrobeOpen ? (
                      <motion.div
                        key="switch-button-wrap"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="flex justify-center"
                      >
                        <StarBorder
                          onClick={handleOpenWardrobe}
                          color="#E4E4E7"
                          speed="3.5s"
                          className="cursor-pointer active:scale-95 transition-all"
                          innerClassName="h-12 px-9 flex items-center justify-center gap-2.5 font-bold text-sm sm:text-base text-white"
                        >
                          <Shirt size={17} />
                          <ShinyText text="Switch" speed={3} />
                        </StarBorder>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="save-cancel-actions-wrap"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="flex items-center justify-center gap-2.5 w-full"
                      >
                        <button
                          type="button"
                          onClick={handleRandomMale}
                          title="Random Male Character"
                          className="w-11 h-11 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/25 text-white flex items-center justify-center transition cursor-pointer active:scale-90"
                        >
                          <Dices size={17} />
                        </button>
                        <button
                          type="button"
                          onClick={handleRandomFemale}
                          title="Random Female Character"
                          className="w-11 h-11 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/25 text-zinc-300 hover:text-white flex items-center justify-center transition cursor-pointer active:scale-90"
                        >
                          <Shuffle size={16} />
                        </button>

                        <StarBorder
                          as="button"
                          type="button"
                          onClick={handleSaveAvatar}
                          disabled={isSavingAvatar}
                          color="#FFFFFF"
                          speed="3.5s"
                          className="cursor-pointer active:scale-95 transition-all"
                          innerClassName="h-11 px-7 flex items-center justify-center gap-1.5 font-bold text-sm text-white"
                        >
                          <Check size={15} />
                          <ShinyText text={isSavingAvatar ? 'Saving...' : 'Save'} speed={3} />
                        </StarBorder>

                        <button
                          type="button"
                          onClick={handleCancelWardrobe}
                          title="Cancel"
                          className="w-11 h-11 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/20 text-zinc-400 hover:text-white flex items-center justify-center transition cursor-pointer active:scale-90"
                        >
                          <X size={16} />
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </main>
        </div>
      );
    }

    // SCREEN 2.5: INITIAL ROOM SYNC SPINNER
    if (session && !gameState) {
      return (
        <div className="relative z-10 h-full w-full flex flex-col items-center justify-center p-6 select-none zync-screen-enter">
          <div className="flex flex-col items-center gap-5 text-center">
            <div className="w-11 h-11 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <div className="text-lg font-mono font-bold tracking-wider">
              <ShinyText text={`Joining ${session?.pin}...`} speed={2.5} />
            </div>
            <StarBorder
              as="button"
              type="button"
              onClick={handleLeaveGame}
              color="#E4E4E7"
              className="cursor-pointer"
              innerClassName="h-10 px-6 flex items-center justify-center text-xs font-semibold text-zinc-300"
            >
              Cancel
            </StarBorder>
          </div>
        </div>
      );
    }

    // SCREEN 3: LIVE PLAYER AVATAR LOBBY / COUNTDOWN
    if (gameState && (gameState.status === 'lobby' || gameState.status === 'countdown')) {
      const isCountdown = gameState.status === 'countdown';
      const syncedNowMs = liveTickNow + serverOffsetRef.current;
      const cDuration = Number(gameState.countdownDuration || 5);
      const countdownRemaining = isCountdown && gameState.countdownStartedAt
        ? Math.max(0, Math.ceil(cDuration - (syncedNowMs - new Date(gameState.countdownStartedAt).getTime()) / 1000))
        : (gameState.countdownRemaining !== undefined ? gameState.countdownRemaining : cDuration);
      const myConfig = session?.avatarConfig || avatarConfig;
      const currentCharId = myConfig?.presetOutfit || 'naruto';
      const currentCharData = characterRegistry[currentCharId] || characterList.find(c => c.characterId === currentCharId) || {
        name: 'Hero',
        animeName: 'Universe',
        color: '#D4D4D8'
      };

      return (
        <div className="relative z-10 h-full w-full flex flex-col justify-between p-4 sm:p-6 select-none zync-screen-enter">
          <header className="w-full flex items-center justify-between z-20 max-w-4xl mx-auto">
            <div className="flex items-center gap-2.5 px-5 py-2 rounded-full bg-transparent border border-white/20 backdrop-blur-md">
              <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-400">CODE</span>
              <ShinyText
                text={String(gameState.pin || session.pin)}
                speed={3}
                className="font-mono font-black text-lg tracking-wider"
              />
            </div>

            <StarBorder
              as="button"
              type="button"
              onClick={handleLeaveGame}
              color="#E4E4E7"
              speed="4s"
              className="cursor-pointer active:scale-95 transition-transform"
              innerClassName="h-10 px-6 flex items-center gap-2 font-bold text-xs text-white"
            >
              <LogOut size={14} />
              <ShinyText text="Leave" speed={3} />
            </StarBorder>
          </header>

          {/* Center Character */}
          <main className="flex-1 flex flex-col items-center justify-center text-center min-h-0">
            <div className="mb-2">
              <ShinyText text={session.nickname} speed={3.2} className="text-lg sm:text-xl font-bold" />
            </div>

            <div className="relative flex flex-col items-center justify-center my-1">
              <div className="absolute bottom-2 w-64 h-12 rounded-[100%] bg-white/[0.08] blur-2xl pointer-events-none" />
              <div className="absolute bottom-2 w-44 h-6 bg-white/15 rounded-[100%] blur-md pointer-events-none" />

              <CharacterAvatar
                config={myConfig}
                mode="fullBody"
                size={avatarStageSize}
                animate={isCountdown ? 'bounce' : 'idle'}
                characterRegistry={characterRegistry}
              />
            </div>

            <h2 className="text-xl sm:text-3xl font-black tracking-wide mt-2">
              <ShinyText text={currentCharData?.name || 'Hero'} speed={3} />
            </h2>
          </main>

          {/* Floating Countdown Without Box Container */}
          {isCountdown && (
            <footer className="w-full flex flex-col items-center justify-center pb-3 z-20 max-w-md mx-auto text-center">
              <motion.div
                key="countdown-running"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex flex-col items-center gap-1"
              >
                <span className="text-xs font-mono uppercase tracking-[0.22em] text-zinc-400">
                  Starting in
                </span>
                <span className="text-5xl sm:text-6xl font-black font-mono tracking-tight">
                  <ShinyText text={`${countdownRemaining}s`} speed={2} />
                </span>
              </motion.div>
            </footer>
          )}
        </div>
      );
    }

    // SCREEN 4: FLOATING SILVER QUESTION PAD (A / B / C / D + SYNCED TIMER, ZERO SCROLL)
    if (gameState && gameState.status === 'question') {
      const hasAnswered = selectedChoice !== null;
      const syncedNowMs = liveTickNow + serverOffsetRef.current;
      const timeLimit = Number(gameState.timeLimit || 20);
      const qElapsed = gameState.questionStartedAt
        ? Math.max(0, (syncedNowMs - new Date(gameState.questionStartedAt).getTime()) / 1000)
        : Math.max(0, timeLimit - (gameState.timeRemaining ?? 0));
      const timeRemainingExact = Math.max(0, timeLimit - qElapsed);
      const timeRemaining = Math.ceil(timeRemainingExact);
      const percentTime = Math.max(0, Math.min(100, (timeRemainingExact / timeLimit) * 100));

      const padOptions = [
        { index: 0, letter: 'A' },
        { index: 1, letter: 'B' },
        { index: 2, letter: 'C' },
        { index: 3, letter: 'D' }
      ];

      return (
        <div className="relative z-10 h-full w-full flex flex-col justify-between p-4 sm:p-8 max-w-xl mx-auto select-none zync-screen-enter">
          {/* Containerless Floating Timer Header */}
          <div className="w-full space-y-3 py-1">
            <div className="flex items-center justify-between text-sm font-semibold text-zinc-300">
              <ShinyText text={`Question ${gameState.currentIndex + 1} of ${gameState.totalQuestions}`} speed={3.2} />
              <span className="flex items-center gap-1.5 text-xl font-bold tabular-nums text-white">
                <Timer size={17} className="text-zinc-300" />
                <ShinyText text={`${timeRemaining}s`} speed={2.5} />
              </span>
            </div>

            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full transition-all duration-100 ease-linear rounded-full bg-gradient-to-r from-zinc-400 via-white to-zinc-300"
                style={{ width: `${percentTime}%` }}
              />
            </div>
          </div>

          {/* 2x2 Floating Pure Silver / Monochrome A / B / C / D Buttons */}
          <div className="grid grid-cols-2 gap-4 sm:gap-5 w-full flex-1 mt-5 min-h-0">
            {padOptions.map((opt) => {
              const isSelected = selectedChoice === opt.index;
              const isDimmed = hasAnswered && !isSelected;

              return (
                <button
                  key={opt.index}
                  type="button"
                  onClick={() => handleAnswer(opt.index)}
                  disabled={hasAnswered}
                  className={`relative rounded-[32px] border flex flex-col items-center justify-center transition-all duration-150 select-none cursor-pointer backdrop-blur-md ${
                    isSelected
                      ? 'bg-white text-black border-white scale-[0.98] shadow-[0_0_35px_rgba(255,255,255,0.3)]'
                      : isDimmed
                      ? 'bg-transparent border-white/10 text-white/25 opacity-25 scale-95 pointer-events-none'
                      : 'bg-white/[0.025] hover:bg-white/[0.08] border-white/20 hover:border-white/50 text-white active:scale-[0.96]'
                  }`}
                >
                  {isSelected ? (
                    <span className="text-6xl sm:text-7xl font-black tracking-tight leading-none text-black">
                      {opt.letter}
                    </span>
                  ) : (
                    <ShinyText
                      text={opt.letter}
                      speed={3}
                      className="text-6xl sm:text-7xl font-black tracking-tight leading-none"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    // SCREEN 5: CONTAINERLESS NEXT QUESTION TIMER ONLY
    if (gameState && gameState.status === 'results') {
      const syncedNowMs = liveTickNow + serverOffsetRef.current;
      const rDuration = Number(gameState.resultsDuration || 6);
      const rElapsed = gameState.resultsStartedAt
        ? Math.max(0, (syncedNowMs - new Date(gameState.resultsStartedAt).getTime()) / 1000)
        : Math.max(0, rDuration - (gameState.resultsTimeRemaining ?? rDuration));
      const rRemainingExact = Math.max(0, rDuration - rElapsed);
      const resultsSecondsLeft = Math.ceil(rRemainingExact);
      const rPct = Math.max(0, Math.min(100, (rRemainingExact / rDuration) * 100));
      const isLastQuestion = (gameState.currentIndex + 1) >= (gameState.totalQuestions || 1);

      return (
        <div className="relative z-10 h-full w-full flex flex-col items-center justify-center p-6 max-w-md mx-auto select-none zync-screen-enter">
          <div className="w-full text-center space-y-6">
            <div className="text-xs sm:text-sm font-mono uppercase tracking-[0.22em] text-zinc-400">
              <ShinyText text={`Question ${gameState.currentIndex + 1} of ${gameState.totalQuestions}`} speed={3.2} />
            </div>

            <div className="space-y-2">
              <div className="text-base font-medium text-zinc-300">
                {isLastQuestion ? 'Final results in' : 'Next question in'}
              </div>
              <div className="text-7xl sm:text-8xl font-black tabular-nums tracking-tight leading-none">
                <ShinyText text={`${resultsSecondsLeft}s`} speed={2.4} />
              </div>
            </div>

            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-zinc-400 via-white to-zinc-300 transition-all duration-100 ease-linear"
                style={{ width: `${rPct}%` }}
              />
            </div>
          </div>
        </div>
      );
    }

    // SCREEN 7: FINAL RESULTS (MONOCHROME SILVER + ZERO SCROLL + FLOATING)
    if (gameState && gameState.status === 'ended') {
      const podium = gameState.podium || [];
      const allParticipants = gameState.allParticipants || [];

      const first = podium[0];
      const second = podium[1];
      const third = podium[2];
      const rest = allParticipants.slice(3);

      const formatOrdinal = (n) => {
        const s = ['th', 'st', 'nd', 'rd'];
        const v = n % 100;
        return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
      };

      return (
        <div className="relative z-10 h-full w-full flex flex-col justify-between p-4 sm:p-8 max-w-xl mx-auto select-none gap-3 zync-screen-enter">
          <div className="text-center pt-1 shrink-0">
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
              <ShinyText text="Final Results" speed={2.8} />
            </h1>
          </div>

          {/* Monochrome Silver/White 3-Place Podium */}
          <div className="flex items-end justify-center gap-4 my-auto shrink-0">
            {second && (
              <motion.div
                initial={{ y: 60, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.65, delay: 0.2 }}
                className="flex-1 flex flex-col items-center max-w-[115px]"
              >
                <CharacterAvatar
                  config={second.avatarConfig || avatarConfig}
                  mode="fullBody"
                  size={60}
                  animate="celebrate"
                />
                <span className="text-xs font-bold text-white truncate max-w-full mt-1">
                  {second.nickname}
                </span>
                <span className="text-[11px] font-mono text-zinc-400 mb-1">
                  {second.score} pts
                </span>
                <div className="w-full h-20 bg-gradient-to-t from-zinc-600 to-zinc-300 rounded-t-3xl flex items-center justify-center font-black text-base text-black">
                  2nd
                </div>
              </motion.div>
            )}

            {first && (
              <motion.div
                initial={{ y: 80, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.75, delay: 0.35 }}
                className="flex-1 flex flex-col items-center max-w-[135px] z-10"
              >
                <CharacterAvatar
                  config={first.avatarConfig || avatarConfig}
                  mode="fullBody"
                  size={78}
                  animate="celebrate"
                />
                <span className="text-sm font-black truncate max-w-full mt-1">
                  <ShinyText text={first.nickname} speed={2.8} />
                </span>
                <span className="text-xs font-mono text-zinc-300 mb-1">
                  {first.score} pts
                </span>
                <div className="w-full h-24 bg-gradient-to-t from-zinc-300 to-white rounded-t-3xl flex items-center justify-center font-black text-xl text-black shadow-2xl">
                  1st
                </div>
              </motion.div>
            )}

            {third && (
              <motion.div
                initial={{ y: 45, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.1 }}
                className="flex-1 flex flex-col items-center max-w-[115px]"
              >
                <CharacterAvatar
                  config={third.avatarConfig || avatarConfig}
                  mode="fullBody"
                  size={54}
                  animate="celebrate"
                />
                <span className="text-xs font-bold text-white truncate max-w-full mt-1">
                  {third.nickname}
                </span>
                <span className="text-[11px] font-mono text-zinc-400 mb-1">
                  {third.score} pts
                </span>
                <div className="w-full h-16 bg-gradient-to-t from-zinc-800 to-zinc-600 rounded-t-3xl flex items-center justify-center font-black text-base text-white">
                  3rd
                </div>
              </motion.div>
            )}
          </div>

          <div className="py-2 text-center shrink-0">
            <span className="text-sm sm:text-base text-zinc-300 font-medium">
              Finished <b className="text-white">#{gameState.finalRank || 1}</b> with{' '}
              <b className="text-white tabular-nums">{gameState.finalScore || 0} pts</b>
            </span>
          </div>

          {rest.length > 0 && (
            <div className="p-1 flex-1 min-h-0 max-h-32 overflow-y-auto no-scrollbar space-y-1.5">
              {rest.map((p, idx) => (
                <div
                  key={p._id || idx}
                  className={`flex items-center justify-between px-4 py-2 rounded-full ${
                    p.nickname === session?.nickname
                      ? 'bg-white/15 text-white'
                      : 'bg-white/[0.03] text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xs font-bold tabular-nums text-zinc-400 w-7 shrink-0">
                      {formatOrdinal(idx + 4)}
                    </span>
                    <span className="text-xs font-semibold text-white truncate">{p.nickname}</span>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-zinc-300 shrink-0">{p.score} pts</span>
                </div>
              ))}
            </div>
          )}

          <div className="shrink-0">
            <StarBorder
              as="button"
              type="button"
              onClick={handleLeaveGame}
              color="#E4E4E7"
              speed="3.5s"
              className="w-full cursor-pointer active:scale-95 transition-transform"
              innerClassName="h-13 px-6 flex items-center justify-center gap-2 font-bold text-base text-white"
            >
              <ArrowLeft size={17} />
              <ShinyText text="Back" speed={3} />
            </StarBorder>
          </div>
        </div>
      );
    }

    // INTERACTIVE PRESENTATION
    if (gameState && (gameState.type === 'presentation' || gameState.type === 'slides')) {
      const presentation = gameState.presentation || {};
      const isPdf = presentation.type === 'pdf' || presentation.type === 'slides';
      const isVideo = presentation.type === 'video';
      const isYt = presentation.type === 'youtube';
      const canComment = gameState.player?.canComment !== false && gameState.player?.status !== 'muted';

      return (
        <div className="relative z-10 h-full w-full flex flex-col justify-between p-4 sm:p-6 max-w-2xl mx-auto select-none zync-screen-enter">
          <style>{`
            @keyframes danmaku-student {
              0% { transform: translateX(100vw); }
              100% { transform: translateX(-150%); }
            }
          `}</style>

          <header className="w-full flex items-center justify-between pb-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-transparent border border-white/20 backdrop-blur-md">
                <span className="text-[10px] font-mono uppercase text-zinc-400 tracking-wider">CODE</span>
                <span className="font-mono font-black text-sm text-white tracking-widest">
                  {gameState.pin || session?.pin}
                </span>
              </div>
              <ShinyText
                text={presentation.title || 'Live'}
                speed={3.2}
                className="text-xs font-mono font-bold truncate max-w-[150px] sm:max-w-xs"
              />
            </div>

            <StarBorder
              as="button"
              type="button"
              onClick={handleLeaveGame}
              color="#E4E4E7"
              speed="4s"
              className="cursor-pointer active:scale-95 transition-transform"
              innerClassName="h-10 px-5 flex items-center gap-1.5 font-bold text-xs text-white"
            >
              <LogOut size={13} />
              <ShinyText text="Leave" speed={3} />
            </StarBorder>
          </header>

          <main className="flex-1 my-3 flex flex-col justify-center min-h-0">
            <div className="relative w-full h-full max-h-[54dvh] rounded-3xl overflow-hidden bg-black/60 backdrop-blur-md flex items-center justify-center">
              {isYt && (
                <iframe
                  src={`https://www.youtube.com/embed/${presentation.youtubeVideoId}?autoplay=1&mute=0`}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  title="Presentation Video"
                />
              )}

              {isVideo && (
                <video
                  src={presentation.fileUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-contain"
                />
              )}

              {isPdf && (
                <iframe
                  src={`${presentation.fileUrl}#page=${(gameState.currentIndex || 0) + 1}&toolbar=1`}
                  className="w-full h-full bg-white"
                  title="Presentation Slide"
                />
              )}

              {!isYt && !isVideo && !isPdf && (
                <div className="text-center p-6 space-y-2">
                  <h3 className="text-xl font-bold">
                    <ShinyText text={gameState.slide?.title || 'Presentation'} speed={3} />
                  </h3>
                  <p className="text-xs text-zinc-400">{gameState.slide?.body || 'Follow along'}</p>
                </div>
              )}

              <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
                {gameState.comments && gameState.comments.slice(0, 12).map((c, idx) => {
                  const topPct = 10 + ((idx % 5) * 16);
                  const animDuration = 8 + ((idx % 3) * 2);
                  return (
                    <div
                      key={c._id || idx}
                      className="absolute whitespace-nowrap px-3.5 py-1.5 rounded-full bg-black/80 text-white flex items-center gap-2 text-xs font-semibold"
                      style={{
                        top: `${topPct}%`,
                        animation: `danmaku-student ${animDuration}s linear infinite`,
                        animationDelay: `${(idx * 1.5) % 6}s`
                      }}
                    >
                      <span className="font-bold text-zinc-300">{c.author || 'User'}:</span>
                      <span>{c.text}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </main>

          <footer className="w-full space-y-2.5 shrink-0">
            {!canComment && (
              <div className="flex items-center justify-center gap-2 py-2 px-4 rounded-full bg-white/[0.05] text-white text-xs font-bold">
                <Lock size={14} />
                <span>Commenting disabled</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleConfused}
                className={`h-11 rounded-full border text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer ${
                  confusedSent
                    ? 'bg-white text-black border-white'
                    : 'bg-transparent border-white/20 text-zinc-200 hover:bg-white/[0.08]'
                }`}
              >
                <span>{confusedSent ? 'Sent!' : 'Confused'}</span>
              </button>

              <button
                type="button"
                onClick={handleRepeat}
                className={`h-11 rounded-full border text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer ${
                  repeatSent
                    ? 'bg-white text-black border-white'
                    : 'bg-transparent border-white/20 text-zinc-200 hover:bg-white/[0.08]'
                }`}
              >
                <span>{repeatSent ? 'Sent!' : 'Repeat'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAskDoubt(true)}
                className="h-11 rounded-full bg-transparent hover:bg-white/[0.08] border border-white/20 text-zinc-200 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
              >
                <span>Question</span>
              </button>
            </div>

            <form onSubmit={handleSlideComment} className="flex items-center gap-2">
              <input
                type="text"
                value={slideComment}
                onChange={(e) => setSlideComment(e.target.value)}
                disabled={!canComment}
                placeholder={!canComment ? 'Commenting disabled' : 'Send a message...'}
                className="flex-1 h-12 px-5 bg-white/[0.03] border border-white/20 focus:border-white/50 rounded-full text-white text-xs outline-none transition placeholder:text-zinc-500 backdrop-blur-md"
              />

              <StarBorder
                as="button"
                type="submit"
                disabled={!slideComment.trim() || !canComment}
                color="#E4E4E7"
                speed="3.5s"
                className="cursor-pointer active:scale-95 shrink-0"
                innerClassName="w-12 h-12 flex items-center justify-center"
              >
                <Send size={16} className="text-white" />
              </StarBorder>
            </form>
          </footer>

          {showAskDoubt && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-2xl flex items-center justify-center p-4 z-50">
              <div className="bg-white/[0.03] border border-white/15 backdrop-blur-3xl p-6 rounded-3xl max-w-sm w-full space-y-4 shadow-2xl">
                <div className="flex items-center justify-between pb-2">
                  <h3 className="text-base font-bold">
                    <ShinyText text="Ask a Question" speed={3} />
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAskDoubt(false)}
                    className="w-8 h-8 rounded-full border border-white/20 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                </div>

                <form onSubmit={handleSendDoubt} className="space-y-4">
                  <textarea
                    value={doubtText}
                    onChange={(e) => setDoubtText(e.target.value)}
                    placeholder="Type your question..."
                    className="w-full h-28 p-3.5 bg-white/[0.04] border border-white/15 focus:border-white/50 rounded-2xl text-white text-xs outline-none resize-none placeholder:text-zinc-500"
                    required
                  />

                  <div className="flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowAskDoubt(false)}
                      className="h-10 px-5 rounded-full border border-white/20 text-zinc-300 hover:text-white text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <StarBorder
                      as="button"
                      type="submit"
                      color="#FFFFFF"
                      className="cursor-pointer"
                      innerClassName="h-10 px-6 flex items-center justify-center text-xs font-bold text-white"
                    >
                      Submit
                    </StarBorder>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="relative z-10 h-full w-full flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
      </div>
    );
  };

  return (
    <div className="h-[100dvh] w-full bg-black text-white relative overflow-hidden select-none">
      <Hyperspeed
        isWarping={isWarping}
        speed={1.35}
        warpSpeed={36}
        trailColor="#E4E4E7"
      />
      {renderScreen()}
    </div>
  );
}
