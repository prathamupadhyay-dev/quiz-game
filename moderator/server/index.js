require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { connectDB, getDbStatus } = require('./db');

const User = require('./models/User');
const Game = require('./models/Game');
const Player = require('./models/Player');
const Answer = require('./models/Answer');
const Quiz = require('./models/Quiz');
const Category = require('./models/Category');
const Avatar = require('./models/Avatar');
const AnimeCharacter = require('./models/AnimeCharacter');
const AnimeCategory = require('./models/AnimeCategory');
const SlideDeck = require('./models/SlideDeck');
const Presentation = require('./models/Presentation');
const Comment = require('./models/Comment');
const Confused = require('./models/Confused');
const Repeat = require('./models/Repeat');
const Doubt = require('./models/Doubt');
const ModerationLog = require('./models/ModerationLog');
const { buildQuizHistorySummaries, buildQuizSessionReport } = require('../../sessionReport');

const app = express();
const PORT = process.env.PORT || 5004;

app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-session-token']
}));

app.use(express.json());

async function requireDb(req, res, next) {
  if (!getDbStatus()) {
    await connectDB().catch(() => {});
  }
  if (!getDbStatus()) {
    return res.status(503).json({ error: 'Database not configured yet' });
  }
  next();
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization token required' });
  }

  const token = authHeader.split(' ')[1];
  const secret = process.env.JWT_SECRET || 'zync_shared_jwt_secret_key_2026';

  try {
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireModeratorRole(req, res, next) {
  const role = (req.user?.role || '').toLowerCase();
  const roles = Array.isArray(req.user?.roles) ? req.user.roles.map((r) => String(r).toLowerCase()) : [];
  const allowed = ['moderator', 'admin'];
  if (!allowed.includes(role) && !roles.some((r) => allowed.includes(r))) {
    return res.status(403).json({ error: 'Access denied: Moderator privileges required' });
  }
  next();
}

app.use(['/api/moderation', '/moderation', '/api/moderator'], requireDb, requireAuth, requireModeratorRole);


const PORTAL_MAP = {
  admin: { name: 'Admin', url: 'http://localhost:5171' },
  student: { name: 'Student', url: 'http://localhost:5172' },
  teacher: { name: 'Teacher', url: 'http://localhost:5173' },
  moderator: { name: 'Moderator', url: 'http://localhost:5174' },
  principal: { name: 'Principal', url: 'http://localhost:5175' }
};

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'zync-moderator',
    role: 'moderator',
    port: PORT,
    dbConnected: getDbStatus()
  });
});

// Login
app.post('/api/auth/login', requireDb, async (req, res) => {
  try {
    const { username, password } = req.body;
    const identifier = (username || '').toLowerCase().trim();
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const user = await User.findOne({ username: identifier });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (user.disabled) {
      return res.status(403).json({ error: 'Account has been disabled' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const allowed = ['moderator', 'admin', 'creator', 'principal', 'presentor', 'teacher'];
    if (!allowed.includes(user.role)) {
      const portal = PORTAL_MAP[user.role] || { name: user.role, url: '#' };
      return res.status(403).json({
        error: `Use the ${portal.name} portal`,
        portalName: portal.name,
        portalUrl: portal.url,
        role: user.role
      });
    }

    const secret = process.env.JWT_SECRET || 'zync_shared_jwt_secret_key_2026';
    const payload = {
      userId: user._id,
      role: user.role,
      username: user.username,
      name: user.name
    };

    const token = jwt.sign(payload, secret, {
      expiresIn: '8h',
      algorithm: 'HS256'
    });

    res.json({
      token,
      user: {
        userId: user._id,
        role: user.role,
        username: user.username,
        name: user.name,
        access: user.access
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to process login request' });
  }
});

// Me profile
app.get('/api/auth/me', requireDb, requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-passwordHash');
    if (!user || user.disabled) {
      return res.status(403).json({ error: 'User unavailable or disabled' });
    }
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve profile' });
  }
});

// -------------------------------------------------------------
// MODERATION ENDPOINTS
// -------------------------------------------------------------

// Active games list (strictly genuinely live rooms)
app.get('/api/games/active', requireDb, requireAuth, async (req, res) => {
  try {
    // Automatically close abandoned rooms older than 3 hours without recent activity
    const staleCutoff = new Date(Date.now() - 3 * 60 * 60 * 1000);
    await Game.updateMany(
      {
        status: { $ne: 'ended' },
        createdAt: { $lt: staleCutoff },
        $or: [
          { questionStartedAt: null },
          { questionStartedAt: { $lt: staleCutoff } }
        ]
      },
      { status: 'ended', endedAt: new Date() }
    );

    const games = await Game.find({
      status: { $in: ['lobby', 'countdown', 'question', 'results', 'paused', 'live'] }
    })
      .populate('hostId', 'name username')
      .sort({ createdAt: -1 })
      .lean();

    if (games.length === 0) {
      return res.json([]);
    }

    const quizRefIds = games.filter((g) => g.type === 'quiz').map((g) => g.refId);
    const slideRefIds = games.filter((g) => g.type === 'slides').map((g) => g.refId);
    const gameIds = games.map((g) => g._id);

    const [quizzes, decks, playerCounts] = await Promise.all([
      quizRefIds.length ? Quiz.find({ _id: { $in: quizRefIds } }).select('title questions').lean() : [],
      slideRefIds.length ? SlideDeck.find({ _id: { $in: slideRefIds } }).select('title slides').lean() : [],
      Player.aggregate([
        { $match: { gameId: { $in: gameIds }, status: { $nin: ['declined', 'left', 'kicked', 'banned'] } } },
        { $group: { _id: '$gameId', count: { $sum: 1 } } }
      ])
    ]);

    const quizMap = {};
    quizzes.forEach((q) => { quizMap[q._id.toString()] = q; });
    const deckMap = {};
    decks.forEach((d) => { deckMap[d._id.toString()] = d; });
    const countMap = {};
    playerCounts.forEach((c) => { countMap[c._id.toString()] = c.count; });

    const enriched = games.map((g) => {
      const refStr = g.refId ? g.refId.toString() : '';
      const quizDoc = g.type === 'quiz' ? quizMap[refStr] : null;
      const deckDoc = g.type === 'slides' ? deckMap[refStr] : null;
      const title = quizDoc?.title || deckDoc?.title || 'Live Session';

      return {
        ...g,
        title,
        quizTitle: title,
        totalQuestions: quizDoc?.questions?.length || deckDoc?.slides?.length || 0,
        playerCount: countMap[g._id.toString()] || 0,
        hostName: g.hostId?.name || g.hostId?.username || 'Presenter'
      };
    });

    res.json(enriched);
  } catch (err) {
    console.error('Active games error:', err);
    res.status(500).json({ error: 'Failed to fetch active games' });
  }
});

// -------------------------------------------------------------
// MODERATOR PLATFORM MANAGEMENT (Users, Roles/Permissions, Quizzes, Avatars)
// -------------------------------------------------------------

function normalizeRoleValue(role) {
  const r = String(role || 'user').toLowerCase().trim();
  if (r === 'student') return 'user';
  if (r === 'teacher') return 'presentor';
  if (r === 'principal') return 'creator';
  return ['user', 'presentor', 'creator', 'moderator', 'admin'].includes(r) ? r : null;
}

const MOD_ROLE_PRIORITY = ['admin', 'moderator', 'creator', 'presentor', 'user'];

function resolveModeratorRoles(rolesInput, roleInput) {
  const rawList = Array.isArray(rolesInput) && rolesInput.length > 0
    ? rolesInput
    : roleInput ? [roleInput] : [];
  const cleaned = Array.from(new Set(rawList.map(normalizeRoleValue).filter(Boolean)));
  if (cleaned.length === 0) return null;
  const primary = MOD_ROLE_PRIORITY.find((p) => cleaned.includes(p)) || cleaned[0];
  return { primaryRole: primary, roles: cleaned };
}

// List users for Moderator role & permission control
app.get('/api/moderator/users', async (req, res) => {
  try {
    const { search, role } = req.query;
    const conditions = [];

    if (role && role !== 'all') {
      const norm = normalizeRoleValue(role);
      if (norm) {
        const vals =
          norm === 'creator' ? ['creator', 'principal'] :
          norm === 'presentor' ? ['presentor', 'teacher'] :
          norm === 'user' ? ['user', 'student'] : [norm];
        conditions.push({
          $or: [
            { role: { $in: vals } },
            { roles: { $in: vals } }
          ]
        });
      }
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      conditions.push({ $or: [{ username: regex }, { name: regex }] });
    }

    const query = conditions.length > 0 ? { $and: conditions } : {};

    const users = await User.find(query)
      .select('-passwordHash -email')
      .sort({ createdAt: -1 })
      .lean();

    const userIds = users.map((u) => u._id);
    const [playerCounts, hostedCounts] = await Promise.all([
      Player.aggregate([
        { $match: { userId: { $in: userIds } } },
        { $group: { _id: '$userId', games: { $addToSet: '$gameId' } } }
      ]),
      Game.aggregate([
        { $match: { hostId: { $in: userIds } } },
        { $group: { _id: '$hostId', games: { $addToSet: '$_id' } } }
      ])
    ]);

    const playerGameMap = {};
    playerCounts.forEach((p) => { playerGameMap[p._id.toString()] = p.games.map(String); });
    const hostedGameMap = {};
    hostedCounts.forEach((h) => { hostedGameMap[h._id.toString()] = h.games.map(String); });

    const enriched = users.map((u) => {
      const idStr = u._id.toString();
      const uniqueGames = new Set([...(playerGameMap[idStr] || []), ...(hostedGameMap[idStr] || [])]);
      const resolved = resolveModeratorRoles(u.roles, u.role) || { primaryRole: 'user', roles: ['user'] };
      return {
        ...u,
        role: resolved.primaryRole,
        roles: resolved.roles,
        gamesCount: uniqueGames.size
      };
    });

    res.json(enriched);
  } catch (err) {
    console.error('Moderator list users error:', err);
    res.status(500).json({ error: 'Failed to load users' });
  }
});

// Update user roles & permissions
app.put('/api/moderator/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { role, roles, access } = req.body;

    const target = await User.findById(id);
    if (!target) return res.status(404).json({ error: 'User not found' });

    const isSuperAdmin = target.username === 'pratham';
    const currentIsSuperAdmin = (req.user?.username || '').toLowerCase() === 'pratham';
    if (isSuperAdmin && !currentIsSuperAdmin) {
      return res.status(403).json({ error: 'Cannot modify the primary superadmin account' });
    }

    if (roles !== undefined || role !== undefined) {
      const resolved = resolveModeratorRoles(roles, role);
      if (!resolved) {
        return res.status(400).json({ error: 'At least one valid role is required' });
      }
      if (id === String(req.user.userId) && !resolved.roles.some((r) => ['moderator', 'admin'].includes(r))) {
        return res.status(400).json({ error: 'You cannot revoke your own Moderator access' });
      }
      target.role = resolved.primaryRole;
      target.roles = resolved.roles;
    }

    if (access && typeof access === 'object') {
      target.access = {
        canCreateQuiz: access.canCreateQuiz !== undefined ? Boolean(access.canCreateQuiz) : target.access?.canCreateQuiz ?? true,
        canPresentSlides: access.canPresentSlides !== undefined ? Boolean(access.canPresentSlides) : target.access?.canPresentSlides ?? true,
        canModerate: access.canModerate !== undefined ? Boolean(access.canModerate) : target.access?.canModerate ?? true
      };
    }

    await target.save();
    const updated = await User.findById(id).select('-passwordHash -email').lean();
    const resolved = resolveModeratorRoles(updated.roles, updated.role) || { primaryRole: 'user', roles: ['user'] };
    res.json({ ...updated, role: resolved.primaryRole, roles: resolved.roles });
  } catch (err) {
    console.error('Moderator update user error:', err);
    res.status(500).json({ error: 'Failed to update user roles' });
  }
});

// Delete user
app.delete('/api/moderator/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (id === String(req.user.userId)) {
      return res.status(400).json({ error: 'You cannot delete your own account' });
    }
    const target = await User.findById(id);
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (target.username === 'pratham') {
      return res.status(403).json({ error: 'Cannot delete the primary superadmin account' });
    }

    await User.findByIdAndDelete(id);
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (err) {
    console.error('Moderator delete user error:', err);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// List all quizzes (View/Edit/Delete only - NO Create)
app.get('/api/moderator/quizzes', async (req, res) => {
  try {
    const quizzes = await Quiz.find()
      .populate('ownerId', 'username name')
      .populate('categoryId', 'name color')
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();

    res.json(
      quizzes.map((q) => ({
        _id: q._id,
        title: q.title,
        categoryId: q.categoryId?._id || q.categoryId || null,
        categoryName: q.categoryId?.name || 'General',
        ownerName: q.ownerId?.name || q.ownerId?.username || 'Creator',
        ownerUsername: q.ownerId?.username || null,
        questionCount: q.questions?.length || 0,
        lobbyCountdown: q.lobbyCountdown ?? 5,
        questionTimeLimit: q.questionTimeLimit ?? 20,
        resultsDuration: q.resultsDuration ?? 6,
        createdAt: q.createdAt,
        updatedAt: q.updatedAt
      }))
    );
  } catch (err) {
    console.error('Moderator list quizzes error:', err);
    res.status(500).json({ error: 'Failed to load quizzes' });
  }
});

// Get single quiz details for viewing/editing
app.get('/api/moderator/quizzes/:id', async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id)
      .populate('ownerId', 'username name')
      .populate('categoryId', 'name')
      .lean();
    if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
    res.json(quiz);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load quiz details' });
  }
});

// Edit existing quiz (Moderator can edit or delete, NOT create)
app.put('/api/moderator/quizzes/:id', async (req, res) => {
  try {
    const { title, questions, lobbyCountdown, questionTimeLimit, resultsDuration } = req.body;
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ error: 'Quiz not found' });

    if (title && title.trim()) quiz.title = title.trim();
    if (lobbyCountdown !== undefined && lobbyCountdown !== null) {
      quiz.lobbyCountdown = Math.max(0, Math.min(60, Number(lobbyCountdown)));
    }
    if (resultsDuration !== undefined && resultsDuration !== null) {
      quiz.resultsDuration = Math.max(2, Math.min(60, Number(resultsDuration)));
    }
    const qTime = questionTimeLimit !== undefined && questionTimeLimit !== null
      ? Math.max(5, Math.min(300, Number(questionTimeLimit)))
      : (quiz.questionTimeLimit || 20);
    quiz.questionTimeLimit = qTime;

    if (Array.isArray(questions) && questions.length > 0) {
      quiz.questions = questions.map((q) => ({
        text: (q.text || '').trim(),
        options: Array.isArray(q.options) ? q.options.map((o) => (o || '').trim()) : ['', ''],
        correctIndex: q.correctIndex || 0,
        timeLimit: qTime
      }));
    } else if (Array.isArray(quiz.questions)) {
      quiz.questions = quiz.questions.map((q) => ({
        ...(q.toObject ? q.toObject() : q),
        timeLimit: qTime
      }));
    }

    quiz.lastEditedBy = req.user.userId;
    quiz.updatedAt = new Date();
    await quiz.save();
    res.json(quiz);
  } catch (err) {
    console.error('Moderator update quiz error:', err);
    res.status(500).json({ error: 'Failed to update quiz' });
  }
});

// Delete any quiz
app.delete('/api/moderator/quizzes/:id', async (req, res) => {
  try {
    const deleted = await Quiz.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Quiz not found' });

    await Game.updateMany(
      { refId: req.params.id, type: 'quiz', status: { $ne: 'ended' } },
      { status: 'ended', endedAt: new Date() }
    );

    res.json({ success: true, message: 'Quiz deleted successfully' });
  } catch (err) {
    console.error('Moderator delete quiz error:', err);
    res.status(500).json({ error: 'Failed to delete quiz' });
  }
});

// List all characters / avatars (View/Edit/Delete only - NO Create)
app.get('/api/moderator/characters', async (req, res) => {
  try {
    const [characters, legacyAvatars] = await Promise.all([
      AnimeCharacter.find().sort({ createdAt: -1 }).lean().catch(() => []),
      Avatar.find().sort({ _id: -1 }).lean().catch(() => [])
    ]);

    const normalized = [
      ...characters.map((c) => ({
        _id: c._id,
        kind: 'character',
        name: c.name,
        characterId: c.characterId,
        animeName: c.animeName || 'Anime',
        gender: c.gender,
        svg: c.svg,
        color: c.color,
        active: c.active !== false
      })),
      ...legacyAvatars.map((a) => ({
        _id: a._id,
        kind: 'avatar',
        name: a.name,
        animeName: `Shape • ${a.shape}`,
        color: a.color,
        shape: a.shape,
        active: a.active !== false
      }))
    ];

    res.json(normalized);
  } catch (err) {
    console.error('Moderator list characters error:', err);
    res.status(500).json({ error: 'Failed to load characters' });
  }
});

// Edit existing character (Moderator can edit or delete, NOT create)
app.put('/api/moderator/characters/:id', async (req, res) => {
  try {
    const { name, gender, active, color } = req.body;
    const char = await AnimeCharacter.findById(req.params.id);
    if (char) {
      if (name && name.trim()) char.name = name.trim();
      if (gender && ['male', 'female', 'other'].includes(gender)) char.gender = gender;
      if (color && color.trim()) char.color = color.trim();
      if (active !== undefined) char.active = Boolean(active);
      await char.save();
      return res.json(char);
    }
    const avatar = await Avatar.findById(req.params.id);
    if (avatar) {
      if (name && name.trim()) avatar.name = name.trim();
      if (color && color.trim()) avatar.color = color.trim();
      if (active !== undefined) avatar.active = Boolean(active);
      await avatar.save();
      return res.json(avatar);
    }
    return res.status(404).json({ error: 'Character not found' });
  } catch (err) {
    console.error('Moderator update character error:', err);
    res.status(500).json({ error: 'Failed to update character' });
  }
});

// Delete any avatar / character
app.delete('/api/moderator/characters/:id', async (req, res) => {
  try {
    const charDeleted = await AnimeCharacter.findByIdAndDelete(req.params.id);
    if (charDeleted) {
      return res.json({ success: true, message: 'Character deleted successfully' });
    }
    const avatarDeleted = await Avatar.findByIdAndDelete(req.params.id);
    if (avatarDeleted) {
      return res.json({ success: true, message: 'Character deleted successfully' });
    }
    return res.status(404).json({ error: 'Character not found' });
  } catch (err) {
    console.error('Moderator delete character error:', err);
    res.status(500).json({ error: 'Failed to delete character' });
  }
});

// Moderation state for a game (polled every 1000ms by moderator view)
app.get('/api/games/:id/moderation-state', requireDb, requireAuth, requireModeratorRole, async (req, res) => {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    let presentation = null;
    let quiz = null;
    let confusedCount = 0;
    let repeatCount = 0;
    let doubts = [];

    if (game.type === 'quiz') {
      quiz = await Quiz.findById(game.refId);
    } else if (game.type === 'presentation') {
      presentation = await Presentation.findById(game.refId);
      confusedCount = await Confused.countDocuments({
        gameId: game._id,
        slideIndex: game.currentIndex
      });
      repeatCount = await Repeat.countDocuments({
        gameId: game._id,
        slideIndex: game.currentIndex
      });
      doubts = await Doubt.find({ gameId: game._id })
        .populate('playerId', 'nickname avatarConfig')
        .sort({ createdAt: -1 })
        .limit(30);
    }

    const allGamePlayers = await Player.find({ gameId: game._id }).sort({ joinedAt: 1 }).populate('avatarId');
    const waitingPlayers = [];
    const activePlayers = allGamePlayers.filter((p) => p.status !== 'declined' && p.status !== 'left');

    const comments = await Comment.find({ gameId: game._id })
      .populate('playerId', 'nickname avatarConfig')
      .sort({ createdAt: -1 })
      .limit(60);
    const logs = await ModerationLog.find({ gameId: game._id })
      .populate('moderatorId', 'name')
      .populate('playerId', 'nickname')
      .sort({ createdAt: -1 })
      .limit(30);

    res.json({
      game,
      quiz: quiz ? {
        _id: quiz._id,
        title: quiz.title,
        totalQuestions: quiz.questions?.length || 0
      } : null,
      presentation,
      waitingPlayers: waitingPlayers.map((p, idx) => ({
        _id: p._id,
        joinOrder: idx + 1,
        nickname: p.nickname,
        avatar: p.avatarId,
        avatarConfig: p.avatarConfig,
        joinedAt: p.joinedAt
      })),
      players: activePlayers.map((p) => ({
        _id: p._id,
        nickname: p.nickname,
        score: p.score,
        status: p.status,
        canComment: p.canComment !== false,
        warningCount: p.warningCount || 0,
        avatar: p.avatarId,
        avatarConfig: p.avatarConfig,
        joinedAt: p.joinedAt
      })),
      comments: comments.map((c) => ({
        _id: c._id,
        text: c.text,
        slideIndex: c.slideIndex,
        author: c.playerId?.nickname || 'Player',
        playerId: c.playerId?._id,
        removed: !!c.removed,
        createdAt: c.createdAt
      })),
      confusedCount,
      repeatCount,
      doubts,
      logs
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load moderation state' });
  }
});

// Toggle student commenting access (Class Monitor role)
app.post('/api/moderation/toggle-commenting', requireDb, requireAuth, async (req, res) => {
  try {
    const { gameId, playerId, canComment } = req.body;
    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ error: 'Player not found' });

    player.canComment = !!canComment;
    await player.save();

    const action = canComment ? 'unmute_commenting' : 'mute_commenting';
    await ModerationLog.create({
      gameId,
      moderatorId: req.user.userId,
      playerId,
      action,
      note: canComment ? 'Restored live commenting access' : 'Revoked live commenting access (Class Monitor)'
    });

    res.json({ success: true, player });
  } catch (err) {
    res.status(500).json({ error: 'Failed to toggle commenting access' });
  }
});

// Warn student
app.post('/api/moderation/warn-student', requireDb, requireAuth, async (req, res) => {
  try {
    const { gameId, playerId, note } = req.body;
    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ error: 'Player not found' });

    player.warningCount = (player.warningCount || 0) + 1;
    if (player.warningCount >= 3) {
      player.canComment = false;
    }
    await player.save();

    await ModerationLog.create({
      gameId,
      moderatorId: req.user.userId,
      playerId,
      action: 'warn',
      note: note || `Issued warning #${player.warningCount}`
    });

    res.json({ success: true, player });
  } catch (err) {
    res.status(500).json({ error: 'Failed to issue warning' });
  }
});

// Moderate player (mute, unmute, kick, ban)
app.post('/api/moderation/player-action', requireDb, requireAuth, async (req, res) => {
  try {
    const { gameId, playerId, action, note } = req.body;
    const validActions = ['mute', 'unmute', 'kick', 'ban'];
    if (!validActions.includes(action)) {
      return res.status(400).json({ error: 'Invalid moderation action' });
    }

    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ error: 'Player not found' });

    // Set new player status
    if (action === 'mute') player.status = 'muted';
    else if (action === 'unmute') player.status = 'active';
    else if (action === 'kick') player.status = 'kicked';
    else if (action === 'ban') player.status = 'banned';

    await player.save();

    // Log moderation action
    await ModerationLog.create({
      gameId,
      moderatorId: req.user.userId,
      playerId,
      action,
      note: note || '',
      createdAt: new Date()
    });

    res.json({ success: true, player });
  } catch (err) {
    res.status(500).json({ error: 'Failed to execute moderation action' });
  }
});

// Remove inappropriate comment
app.post('/api/moderation/remove-comment', requireDb, requireAuth, async (req, res) => {
  try {
    const { gameId, commentId, note } = req.body;
    const comment = await Comment.findById(commentId);
    if (!comment) return res.status(404).json({ error: 'Comment not found' });

    comment.removed = true;
    await comment.save();

    await ModerationLog.create({
      gameId,
      moderatorId: req.user.userId,
      playerId: comment.playerId,
      action: 'remove_comment',
      note: note || 'Removed inappropriate comment'
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove comment' });
  }
});

// Supervisor: Admit waiting player
app.post('/api/moderation/admit', requireDb, requireAuth, async (req, res) => {
  try {
    const { gameId, playerId, all } = req.body;
    if (all) {
      await Player.updateMany(
        { gameId, status: 'waiting_approval' },
        { status: 'active' }
      );
    } else if (playerId) {
      await Player.findByIdAndUpdate(playerId, { status: 'active' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to admit player' });
  }
});

// Supervisor: Decline waiting player
app.post('/api/moderation/decline', requireDb, requireAuth, async (req, res) => {
  try {
    const { playerId } = req.body;
    if (playerId) {
      await Player.findByIdAndUpdate(playerId, { status: 'declined' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to decline player' });
  }
});

// Supervisor: Pause quiz
app.post('/api/moderation/pause', requireDb, requireAuth, async (req, res) => {
  try {
    const { gameId } = req.body;
    const game = await Game.findById(gameId);
    if (!game) return res.status(404).json({ error: 'Game not found' });
    if (game.status !== 'paused') {
      game.pausedFromStatus = game.status;
      game.status = 'paused';
      await game.save();
    }
    res.json({ success: true, game });
  } catch (err) {
    res.status(500).json({ error: 'Failed to pause game' });
  }
});

// Supervisor: Resume quiz
app.post('/api/moderation/resume', requireDb, requireAuth, async (req, res) => {
  try {
    const { gameId } = req.body;
    const game = await Game.findById(gameId);
    if (!game) return res.status(404).json({ error: 'Game not found' });
    if (game.status === 'paused') {
      game.status = game.pausedFromStatus || 'question';
      game.pausedFromStatus = null;
      await game.save();
    }
    res.json({ success: true, game });
  } catch (err) {
    res.status(500).json({ error: 'Failed to resume game' });
  }
});

// Supervisor: Advance to next question
app.post('/api/moderation/next', requireDb, requireAuth, async (req, res) => {
  try {
    const { gameId } = req.body;
    const game = await Game.findById(gameId);
    if (!game) return res.status(404).json({ error: 'Game not found' });
    const quiz = await Quiz.findById(game.refId);
    const nextIndex = game.currentIndex + 1;
    if (quiz && nextIndex >= quiz.questions.length) {
      game.status = 'ended';
      game.endedAt = new Date();
    } else {
      game.status = 'question';
      game.currentIndex = nextIndex;
      game.questionStartedAt = new Date();
    }
    await game.save();
    res.json({ success: true, game });
  } catch (err) {
    res.status(500).json({ error: 'Failed to advance game' });
  }
});

// Supervisor: End quiz
app.post('/api/moderation/end', requireDb, requireAuth, async (req, res) => {
  try {
    const { gameId } = req.body;
    const game = await Game.findById(gameId);
    if (!game) return res.status(404).json({ error: 'Game not found' });
    game.status = 'ended';
    game.endedAt = new Date();
    await game.save();
    res.json({ success: true, game });
  } catch (err) {
    res.status(500).json({ error: 'Failed to end game' });
  }
});

// Slide decks list
app.get('/api/slides', requireDb, requireAuth, async (req, res) => {
  try {
    const decks = await SlideDeck.find().populate('ownerId', 'name').sort({ updatedAt: -1 });
    res.json(decks);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load slide decks' });
  }
});

// Create slide deck
app.post('/api/slides', requireDb, requireAuth, async (req, res) => {
  try {
    const { title, slides } = req.body;
    if (!title || !Array.isArray(slides) || slides.length === 0) {
      return res.status(400).json({ error: 'Title and slides are required' });
    }

    const deck = await SlideDeck.create({
      title: title.trim(),
      ownerId: req.user.userId,
      slides
    });

    res.status(201).json(deck);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create slide deck' });
  }
});

// Start slide presentation session
app.post('/api/slides/start', requireDb, requireAuth, async (req, res) => {
  try {
    const { deckId } = req.body;
    const deck = await SlideDeck.findById(deckId);
    if (!deck) return res.status(404).json({ error: 'Deck not found' });

    let pin;
    let exists = true;
    while (exists) {
      pin = Math.floor(100000 + Math.random() * 900000).toString();
      const existing = await Game.findOne({ pin, status: { $ne: 'ended' } });
      if (!existing) exists = false;
    }

    const game = await Game.create({
      type: 'slides',
      pin,
      hostId: req.user.userId,
      refId: deck._id,
      status: 'live',
      currentIndex: 0
    });

    res.json({ game, deck });
  } catch (err) {
    res.status(500).json({ error: 'Failed to launch presentation' });
  }
});

// Polling live slide presentation state (polled every 1000ms by projector)
app.get('/api/slides/:id/live-state', requireDb, requireAuth, async (req, res) => {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).json({ error: 'Presentation game not found' });

    const deck = await SlideDeck.findById(game.refId);
    const confusedCount = await Confused.countDocuments({
      gameId: game._id,
      slideIndex: game.currentIndex
    });

    const comments = await Comment.find({
      gameId: game._id,
      slideIndex: game.currentIndex,
      removed: false
    })
      .populate('playerId', 'nickname')
      .sort({ createdAt: -1 })
      .limit(20);

    const playersCount = await Player.countDocuments({ gameId: game._id, status: { $ne: 'banned' } });

    res.json({
      game,
      deck,
      currentSlide: deck?.slides[game.currentIndex] || null,
      currentIndex: game.currentIndex,
      totalSlides: deck?.slides?.length || 0,
      confusedCount,
      comments: comments.map(c => ({
        _id: c._id,
        text: c.text,
        nickname: c.playerId?.nickname || 'Student',
        createdAt: c.createdAt
      })),
      playersCount
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve presentation state' });
  }
});

// Change active slide
app.post('/api/slides/:id/change-slide', requireDb, requireAuth, async (req, res) => {
  try {
    const { slideIndex } = req.body;
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    game.currentIndex = slideIndex;
    await game.save();

    res.json({ game });
  } catch (err) {
    res.status(500).json({ error: 'Failed to change slide' });
  }
});

// End presentation
app.post('/api/slides/:id/end', requireDb, requireAuth, async (req, res) => {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    game.status = 'ended';
    game.endedAt = new Date();
    await game.save();

    res.json({ game });
  } catch (err) {
    res.status(500).json({ error: 'Failed to end presentation' });
  }
});

// Server listen
if (require.main === module) {
  app.listen(PORT, async () => {
    console.log(`ZYNC Moderator and Slides server running on port ${PORT}`);
    await connectDB();
  });
}

module.exports = app;

