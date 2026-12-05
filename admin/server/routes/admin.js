const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const User = require('../models/User');
const Avatar = require('../models/Avatar');
const AnimeCategory = require('../models/AnimeCategory');
const AnimeCharacter = require('../models/AnimeCharacter');
const { seedDefaultCharacters } = require('../seedCharacters');
const {
  generateCharacterVector,
  getEffectiveApiKey,
  CANONICAL_PRESETS
} = require('../aiCharacterGenerator');
const Category = require('../models/Category');
const Setting = require('../models/Setting');
const Quiz = require('../models/Quiz');
const SlideDeck = require('../models/SlideDeck');
const Game = require('../models/Game');
const Player = require('../models/Player');
const Answer = require('../models/Answer');
const Comment = require('../models/Comment');
const Confused = require('../models/Confused');
const ModerationLog = require('../models/ModerationLog');
const {
  buildQuizHistorySummaries,
  buildQuizSessionReport
} = require('../../../sessionReport');

const { requireDb, requireAuth, requireAdmin } = require('../middleware/auth');

// Apply middleware to all admin routes
router.use(requireDb);
router.use(requireAuth);
router.use(requireAdmin);

// ==========================================
// 1. DASHBOARD
// ==========================================
router.get('/dashboard', async (req, res) => {
  try {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    const [
      adminCount,
      creatorCount,
      presentorCount,
      moderatorCount,
      userCount,
      currentlyOnline,
      quizzesCount,
      gamesCount,
      playersCount,
      activeGames,
      latestGamesRaw
    ] = await Promise.all([
      User.countDocuments({ role: 'admin' }),
      User.countDocuments({ role: { $in: ['creator', 'principal'] } }),
      User.countDocuments({ role: { $in: ['presentor', 'teacher'] } }),
      User.countDocuments({ role: 'moderator' }),
      User.countDocuments({ role: { $in: ['user', 'student'] } }),
      User.countDocuments({ lastOnline: { $gte: fiveMinutesAgo } }),
      Quiz.countDocuments(),
      Game.countDocuments(),
      Player.countDocuments(),
      Game.find({ status: { $in: ['lobby', 'countdown', 'question', 'results'] } }).select('_id'),
      Game.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('hostId', 'username name')
        .lean()
    ]);

    const activeGameIds = activeGames.map((g) => g._id);
    const currentlyInQuiz = await Player.countDocuments({
      gameId: { $in: activeGameIds },
      status: 'active'
    });

    // Count players for the latest 5 games
    const gameIds = latestGamesRaw.map((g) => g._id);
    const playerCounts = await Player.aggregate([
      { $match: { gameId: { $in: gameIds } } },
      { $group: { _id: '$gameId', count: { $sum: 1 } } }
    ]);
    const countMap = {};
    playerCounts.forEach((item) => {
      countMap[item._id.toString()] = item.count;
    });

    const latestGames = latestGamesRaw.map((game) => ({
      _id: game._id,
      type: game.type,
      pin: game.pin,
      status: game.status,
      hostName: game.hostId ? (game.hostId.username || game.hostId.name) : 'Unknown',
      playerCount: countMap[game._id.toString()] || 0,
      createdAt: game.createdAt,
      endedAt: game.endedAt
    }));

    res.json({
      counts: {
        usersByRole: {
          admin: adminCount,
          creator: creatorCount,
          presentor: presentorCount,
          moderator: moderatorCount,
          user: userCount
        },
        totalUsers: adminCount + creatorCount + presentorCount + moderatorCount + userCount,
        currentlyOnline: Math.max(currentlyOnline, 1),
        currentlyInQuiz,
        quizzes: quizzesCount,
        games: gamesCount,
        players: playersCount
      },
      latestGames
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Failed to load dashboard statistics' });
  }
});

// ==========================================
// 2. USERS
// ==========================================
function normalizeCanonicalRole(r) {
  const val = String(r || 'user').toLowerCase().trim();
  if (val === 'student') return 'user';
  if (val === 'teacher') return 'presentor';
  if (val === 'principal') return 'creator';
  return ['user', 'presentor', 'creator', 'moderator', 'admin'].includes(val) ? val : null;
}

const ROLE_PRIORITY = ['admin', 'moderator', 'creator', 'presentor', 'user'];

function resolveRolesPayload(rolesInput, roleInput) {
  const rawList = Array.isArray(rolesInput) && rolesInput.length > 0
    ? rolesInput
    : roleInput ? [roleInput] : [];
  const cleaned = Array.from(new Set(rawList.map(normalizeCanonicalRole).filter(Boolean)));
  if (cleaned.length === 0) return null;
  const primary = ROLE_PRIORITY.find((p) => cleaned.includes(p)) || cleaned[0];
  return { primaryRole: primary, roles: cleaned };
}

router.get('/users', async (req, res) => {
  try {
    const { search, role, sort = 'recently_joined' } = req.query;
    const conditions = [];

    if (role && role !== 'all') {
      const targetValues =
        role === 'creator' ? ['creator', 'principal'] :
        role === 'presentor' ? ['presentor', 'teacher'] :
        role === 'user' ? ['user', 'student'] : [role];
      conditions.push({
        $or: [
          { role: { $in: targetValues } },
          { roles: { $in: targetValues } }
        ]
      });
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      conditions.push({ $or: [{ name: regex }, { username: regex }] });
    }

    const query = conditions.length > 0 ? { $and: conditions } : {};

    let sortObj = { createdAt: -1 };
    if (sort === 'username_asc') sortObj = { username: 1, name: 1 };
    else if (sort === 'role') sortObj = { role: 1 };
    else if (sort === 'last_online') sortObj = { lastOnline: -1 };

    const users = await User.find(query)
      .select('-passwordHash -email')
      .populate('createdBy', 'username name')
      .populate('assignedTeacherIds', 'username name')
      .sort(sortObj)
      .lean();

    const enrichedUsers = await Promise.all(
      users.map(async (u) => {
        const [playerRecords, hostedGames] = await Promise.all([
          Player.find({
            $or: [
              { userId: u._id },
              { nickname: u.username || '___none___' }
            ]
          }).populate('gameId', 'pin createdAt').lean(),
          Game.find({ hostId: u._id }).select('_id pin createdAt').lean()
        ]);

        const uniqueGameIds = new Set([
          ...playerRecords.map((p) => (p.gameId?._id || p.gameId)?.toString()).filter(Boolean),
          ...hostedGames.map((g) => g._id.toString())
        ]);
        const gamesCount = uniqueGameIds.size;

        const combinedHistory = [
          ...playerRecords.map((p) => ({
            gamePin: p.gameId?.pin,
            rank: p.rank,
            joinedAt: p.joinedAt || p.gameId?.createdAt,
            roleInGame: 'Player'
          })),
          ...hostedGames.map((g) => ({
            gamePin: g.pin,
            rank: null,
            joinedAt: g.createdAt,
            roleInGame: 'Host'
          }))
        ]
          .sort((a, b) => new Date(b.joinedAt || 0) - new Date(a.joinedAt || 0))
          .slice(0, 10);

        const resolved = resolveRolesPayload(u.roles, u.role) || { primaryRole: 'user', roles: ['user'] };

        return {
          ...u,
          role: resolved.primaryRole,
          roles: resolved.roles,
          matchesPlayed: gamesCount,
          gamesCount,
          history: combinedHistory
        };
      })
    );

    res.json(enrichedUsers);
  } catch (err) {
    console.error('List users error:', err);
    res.status(500).json({ error: 'Failed to list users' });
  }
});

router.post('/users', async (req, res) => {
  try {
    const {
      username,
      name,
      password,
      role,
      roles,
      access,
      assignedTeacherIds,
      disabled
    } = req.body;

    const cleanUsername = (username || name || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
    const resolved = resolveRolesPayload(roles, role);
    if (!cleanUsername || !password || !resolved) {
      return res.status(400).json({
        error: 'Username, password, and at least one role are required'
      });
    }

    const existingUser = await User.findOne({ username: cleanUsername });
    if (existingUser) {
      return res.status(400).json({
        error: 'Username is already taken'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const newUser = new User({
      username: cleanUsername,
      name: (name || cleanUsername).trim(),
      passwordHash,
      role: resolved.primaryRole,
      roles: resolved.roles,
      createdBy: req.user.userId,
      access: {
        canCreateQuiz: access?.canCreateQuiz !== undefined ? access.canCreateQuiz : true,
        canPresentSlides: access?.canPresentSlides !== undefined ? access.canPresentSlides : true
      },
      assignedTeacherIds: Array.isArray(assignedTeacherIds) ? assignedTeacherIds : [],
      disabled: Boolean(disabled)
    });

    await newUser.save();

    const created = await User.findById(newUser._id)
      .select('-passwordHash -email')
      .populate('createdBy', 'username name')
      .populate('assignedTeacherIds', 'username name')
      .lean();

    res.status(201).json(created);
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

router.put('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      username,
      name,
      role,
      roles,
      access,
      assignedTeacherIds,
      disabled
    } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (username) {
      const cleanUsername = username.toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (cleanUsername && cleanUsername !== user.username) {
        const usernameTaken = await User.findOne({
          username: cleanUsername,
          _id: { $ne: id }
        });
        if (usernameTaken) {
          return res.status(400).json({ error: 'Username is already in use by another account' });
        }
        user.username = cleanUsername;
      }
    }

    if (name) user.name = name.trim();
    if (roles !== undefined || role !== undefined) {
      const resolved = resolveRolesPayload(roles, role);
      if (!resolved) {
        return res.status(400).json({ error: 'At least one valid role must be selected' });
      }
      user.role = resolved.primaryRole;
      user.roles = resolved.roles;
    }

    if (access) {
      user.access = {
        canCreateQuiz: access.canCreateQuiz !== undefined ? access.canCreateQuiz : user.access.canCreateQuiz,
        canPresentSlides: access.canPresentSlides !== undefined ? access.canPresentSlides : user.access.canPresentSlides
      };
    }

    if (Array.isArray(assignedTeacherIds)) {
      user.assignedTeacherIds = assignedTeacherIds;
    }

    if (disabled !== undefined) {
      // Prevent self-disable
      if (id === req.user.userId && disabled) {
        return res.status(400).json({ error: 'You cannot disable your own admin account' });
      }
      user.disabled = Boolean(disabled);
    }

    await user.save();

    const updated = await User.findById(id)
      .select('-passwordHash -email')
      .populate('createdBy', 'username name')
      .populate('assignedTeacherIds', 'username name')
      .lean();

    res.json(updated);
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

router.patch('/users/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { disabled } = req.body;

    if (id === req.user.userId && disabled) {
      return res.status(400).json({ error: 'You cannot disable your own admin account' });
    }

    const user = await User.findByIdAndUpdate(
      id,
      { disabled: Boolean(disabled) },
      { new: true }
    )
      .select('-passwordHash -email')
      .populate('createdBy', 'username name')
      .populate('assignedTeacherIds', 'username name')
      .lean();

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (err) {
    console.error('Toggle user status error:', err);
    res.status(500).json({ error: 'Failed to update user status' });
  }
});

router.post('/users/:id/reset-password', async (req, res) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    const passwordToSet = newPassword && newPassword.trim() ? newPassword.trim() : 'Demo@123';
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(passwordToSet, salt);

    const user = await User.findByIdAndUpdate(id, { passwordHash }, { new: true });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: 'Password reset successfully', defaultUsed: !newPassword });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

router.delete('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (id === req.user.userId) {
      return res.status(400).json({ error: 'You cannot delete your own admin account' });
    }
    const user = await User.findByIdAndDelete(id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// ==========================================
// 3. QUIZZES
// ==========================================
router.get('/quizzes', async (req, res) => {
  try {
    const quizzes = await Quiz.find()
      .populate('ownerId', 'username name')
      .populate('categoryId', 'name')
      .populate('lastEditedBy', 'username name')
      .sort({ createdAt: -1 })
      .lean();

    const formatted = quizzes.map((q) => ({
      _id: q._id,
      title: q.title,
      categoryName: q.categoryId ? q.categoryId.name : 'Uncategorized',
      categoryId: q.categoryId ? q.categoryId._id : null,
      ownerName: q.ownerId ? (q.ownerId.username || q.ownerId.name) : 'Unknown',
      questionCount: q.questions ? q.questions.length : 0,
      lobbyCountdown: q.lobbyCountdown ?? 5,
      questionTimeLimit: q.questionTimeLimit ?? q.questions?.[0]?.timeLimit ?? 20,
      resultsDuration: q.resultsDuration ?? 6,
      createdAt: q.createdAt,
      updatedAt: q.updatedAt
    }));

    res.json(formatted);
  } catch (err) {
    console.error('List quizzes error:', err);
    res.status(500).json({ error: 'Failed to load quizzes' });
  }
});

router.get('/quizzes/:id', async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id)
      .populate('ownerId', 'username name')
      .populate('categoryId', 'name')
      .populate('lastEditedBy', 'username name')
      .lean();

    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    res.json(quiz);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch quiz details' });
  }
});

router.post('/quizzes', async (req, res) => {
  try {
    const { title, categoryId, questions, lobbyCountdown, questionTimeLimit, resultsDuration } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Quiz title is required' });
    }
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'At least one question is required' });
    }

    const allSettings = await Setting.find().lean();
    const maxQuestionDuration = allSettings.find((s) => s.key === 'maxQuestionDuration')?.value || 120;
    const maxQuestionsCount = allSettings.find((s) => s.key === 'maxQuestionsCount')?.value || 50;

    if (questions.length > maxQuestionsCount) {
      return res.status(400).json({ error: `Exceeds max allowed questions (${maxQuestionsCount})` });
    }

    const rawQTime = questionTimeLimit !== undefined ? Number(questionTimeLimit) : Number(questions[0]?.timeLimit || 20);
    if (Number.isNaN(rawQTime) || rawQTime < 5 || rawQTime > maxQuestionDuration) {
      return res.status(400).json({ error: `Question timer must be between 5s and ${maxQuestionDuration}s` });
    }

    const startCountdown = lobbyCountdown !== undefined && lobbyCountdown !== null
      ? Math.max(0, Math.min(60, Number(lobbyCountdown)))
      : 5;
    const resDuration = resultsDuration !== undefined && resultsDuration !== null
      ? Math.max(2, Math.min(60, Number(resultsDuration)))
      : 6;

    for (const q of questions) {
      if (!q.text || !Array.isArray(q.options) || q.options.filter((o) => o && o.trim()).length < 2) {
        return res.status(400).json({ error: 'Each question must have text and at least 2 options' });
      }
    }

    let catId = categoryId;
    if (!catId) {
      const defaultCat = await Category.findOne();
      if (!defaultCat) {
        const createdCat = await Category.create({ name: 'General', createdBy: req.user.userId });
        catId = createdCat._id;
      } else {
        catId = defaultCat._id;
      }
    }

    const quiz = await Quiz.create({
      title: title.trim(),
      categoryId: catId,
      ownerId: req.user.userId,
      lobbyCountdown: startCountdown,
      questionTimeLimit: rawQTime,
      resultsDuration: resDuration,
      questions: questions.map((q) => ({
        text: q.text.trim(),
        options: q.options.map((o) => (o || '').trim()),
        correctIndex: q.correctIndex || 0,
        timeLimit: rawQTime
      })),
      lastEditedBy: req.user.userId
    });

    res.status(201).json(quiz);
  } catch (err) {
    console.error('Admin create quiz error:', err);
    res.status(500).json({ error: 'Failed to create quiz' });
  }
});

router.put('/quizzes/:id', async (req, res) => {
  try {
    const { title, categoryId, questions, lobbyCountdown, questionTimeLimit, resultsDuration } = req.body;
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ error: 'Quiz not found' });

    const allSettings = await Setting.find().lean();
    const maxQuestionDuration = allSettings.find((s) => s.key === 'maxQuestionDuration')?.value || 120;

    if (title && title.trim()) quiz.title = title.trim();
    if (categoryId) quiz.categoryId = categoryId;
    if (lobbyCountdown !== undefined && lobbyCountdown !== null) {
      quiz.lobbyCountdown = Math.max(0, Math.min(60, Number(lobbyCountdown)));
    }
    if (resultsDuration !== undefined && resultsDuration !== null) {
      quiz.resultsDuration = Math.max(2, Math.min(60, Number(resultsDuration)));
    }

    const universalQuestionTime = questionTimeLimit !== undefined && questionTimeLimit !== null
      ? Math.max(5, Math.min(maxQuestionDuration, Number(questionTimeLimit)))
      : (quiz.questionTimeLimit || quiz.questions?.[0]?.timeLimit || 20);
    quiz.questionTimeLimit = universalQuestionTime;

    if (Array.isArray(questions) && questions.length > 0) {
      quiz.questions = questions.map((q) => ({
        text: q.text.trim(),
        options: q.options.map((o) => (o || '').trim()),
        correctIndex: q.correctIndex || 0,
        timeLimit: universalQuestionTime
      }));
    } else if (Array.isArray(quiz.questions)) {
      quiz.questions = quiz.questions.map((q) => ({
        ...(q.toObject ? q.toObject() : q),
        timeLimit: universalQuestionTime
      }));
    }

    quiz.lastEditedBy = req.user.userId;
    quiz.updatedAt = new Date();
    await quiz.save();

    res.json(quiz);
  } catch (err) {
    console.error('Admin update quiz error:', err);
    res.status(500).json({ error: 'Failed to update quiz' });
  }
});

router.delete('/quizzes/:id', async (req, res) => {
  try {
    const quiz = await Quiz.findByIdAndDelete(req.params.id);
    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found' });
    }
    res.json({ message: 'Quiz deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete quiz' });
  }
});

// ==========================================
// 4. SLIDE DECKS
// ==========================================
router.get('/slides', async (req, res) => {
  try {
    const decks = await SlideDeck.find()
      .populate('ownerId', 'username name')
      .sort({ createdAt: -1 })
      .lean();

    const formatted = decks.map((d) => ({
      _id: d._id,
      title: d.title,
      ownerName: d.ownerId ? (d.ownerId.username || d.ownerId.name) : 'Unknown',
      slideCount: d.slides ? d.slides.length : 0,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt
    }));

    res.json(formatted);
  } catch (err) {
    console.error('List slide decks error:', err);
    res.status(500).json({ error: 'Failed to load slide decks' });
  }
});

router.get('/slides/:id', async (req, res) => {
  try {
    const deck = await SlideDeck.findById(req.params.id)
      .populate('ownerId', 'username name')
      .lean();

    if (!deck) {
      return res.status(404).json({ error: 'Slide deck not found' });
    }

    res.json(deck);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch slide deck details' });
  }
});

router.delete('/slides/:id', async (req, res) => {
  try {
    const deck = await SlideDeck.findByIdAndDelete(req.params.id);
    if (!deck) {
      return res.status(404).json({ error: 'Slide deck not found' });
    }
    res.json({ message: 'Slide deck deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete slide deck' });
  }
});

// ==========================================
// 5. GAMES & PRESENTER QUIZ HISTORY
// ==========================================
router.get('/games', async (req, res) => {
  try {
    const games = await Game.find()
      .populate('hostId', 'username name')
      .sort({ createdAt: -1 })
      .lean();

    const summaries = await buildQuizHistorySummaries(games, { Quiz, Player, Answer });
    const formatted = summaries.map((s) => ({
      ...s,
      refTitle: s.quizTitle,
      playerCount: s.participantCount
    }));

    res.json(formatted);
  } catch (err) {
    console.error('List games error:', err);
    res.status(500).json({ error: 'Failed to load games' });
  }
});

router.get('/games/:id', async (req, res) => {
  try {
    const game = await Game.findById(req.params.id)
      .populate('hostId', 'username name')
      .lean();

    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    // Try finding ref item title
    let refTitle = '';
    if (game.type === 'quiz') {
      const q = await Quiz.findById(game.refId).select('title').lean();
      if (q) refTitle = q.title;
    } else if (game.type === 'slides') {
      const s = await SlideDeck.findById(game.refId).select('title').lean();
      if (s) refTitle = s.title;
    }

    const players = await Player.find({ gameId: game._id })
      .populate('avatarId', 'name shape color accentColor')
      .sort({ score: -1, joinedAt: 1 })
      .lean();

    const report = game.type === 'quiz'
      ? await buildQuizSessionReport(game, { Quiz, Player, Answer })
      : null;

    res.json({
      game: {
        ...game,
        refTitle,
        hostName: game.hostId ? (game.hostId.username || game.hostId.name) : 'Unknown'
      },
      players,
      report
    });
  } catch (err) {
    console.error('Game detail error:', err);
    res.status(500).json({ error: 'Failed to load game details' });
  }
});

// ==========================================
// 6. ANIME CATEGORIES & ANIME CHARACTERS
// ==========================================

// --- ANIME CATEGORIES ---
router.get('/anime-categories', async (req, res) => {
  try {
    const categories = await AnimeCategory.find()
      .populate('createdBy', 'username name')
      .sort({ name: 1 })
      .lean();
    res.json(categories);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load anime categories' });
  }
});

router.post('/anime-categories', async (req, res) => {
  try {
    const { name, color, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Anime category name is required' });
    }

    const cleanName = name.trim();
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    const existing = await AnimeCategory.findOne({
      $or: [{ name: cleanName }, { slug }]
    });
    if (existing) {
      return res.status(409).json({ error: 'An anime category with this name already exists' });
    }

    const category = new AnimeCategory({
      name: cleanName,
      slug,
      color: color && color.trim() ? color.trim() : '#F97316',
      description: description ? description.trim() : '',
      createdBy: req.user.userId
    });

    await category.save();
    res.status(201).json(category);
  } catch (err) {
    console.error('Create anime category error:', err);
    res.status(500).json({ error: 'Failed to create anime category' });
  }
});

router.put('/anime-categories/:id', async (req, res) => {
  try {
    const { name, color, description } = req.body;
    const category = await AnimeCategory.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ error: 'Anime category not found' });
    }

    if (name && name.trim()) {
      const cleanName = name.trim();
      const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const duplicate = await AnimeCategory.findOne({
        _id: { $ne: category._id },
        $or: [{ name: cleanName }, { slug }]
      });
      if (duplicate) {
        return res.status(409).json({ error: 'An anime category with this name already exists' });
      }
      category.name = cleanName;
      category.slug = slug;

      // Also cascade update characters referencing this category's name & slug
      await AnimeCharacter.updateMany(
        { categoryId: category._id },
        { animeName: cleanName, animeId: slug }
      );
    }

    if (color && color.trim()) category.color = color.trim();
    if (description !== undefined) category.description = description.trim();

    await category.save();
    res.json(category);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update anime category' });
  }
});

router.delete('/anime-categories/:id', async (req, res) => {
  try {
    const category = await AnimeCategory.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ error: 'Anime category not found' });
    }

    // Check if characters belong to this category
    const characterCount = await AnimeCharacter.countDocuments({ categoryId: category._id });
    if (characterCount > 0) {
      return res.status(400).json({
        error: `Cannot delete: ${characterCount} characters belong to this category. Delete or reassign those characters first.`
      });
    }

    await AnimeCategory.findByIdAndDelete(req.params.id);
    res.json({ message: 'Anime category deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete anime category' });
  }
});

// --- ANIME CHARACTERS ---
router.get('/characters', async (req, res) => {
  try {
    const characters = await AnimeCharacter.find()
      .populate('categoryId', 'name slug color')
      .populate('createdBy', 'username name')
      .sort({ createdAt: -1 })
      .lean();
    res.json(characters);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load characters' });
  }
});

// Backward-compatible alias for /avatars
router.get('/avatars', async (req, res) => {
  try {
    const characters = await AnimeCharacter.find()
      .populate('categoryId', 'name slug color')
      .sort({ createdAt: -1 })
      .lean();
    res.json(characters);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load characters' });
  }
});

router.post('/characters', async (req, res) => {
  try {
    const { name, categoryId, gender, svg, color, characterId } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Character name is required' });
    }
    if (!categoryId) {
      return res.status(400).json({ error: 'Please select an anime universe category' });
    }
    if (!svg || !svg.trim()) {
      return res.status(400).json({ error: 'SVG design code or upload is required' });
    }

    const category = await AnimeCategory.findById(categoryId);
    if (!category) {
      return res.status(404).json({ error: 'Selected anime universe category not found' });
    }

    const cleanName = name.trim();
    const cleanId = (characterId && characterId.trim())
      ? characterId.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      : cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    const existing = await AnimeCharacter.findOne({ characterId: cleanId });
    if (existing) {
      return res.status(409).json({ error: `A character with identifier "${cleanId}" already exists` });
    }

    const character = new AnimeCharacter({
      name: cleanName,
      characterId: cleanId,
      categoryId: category._id,
      animeId: category.slug,
      animeName: category.name,
      gender: ['male', 'female', 'other'].includes(gender) ? gender : 'male',
      svg: svg.trim(),
      color: color && color.trim() ? color.trim() : category.color || '#F97316',
      active: true,
      createdBy: req.user.userId
    });

    await character.save();
    res.status(201).json(character);
  } catch (err) {
    console.error('Create character error:', err);
    res.status(500).json({ error: 'Failed to create character' });
  }
});

// Backward-compatible alias for /avatars
router.post('/avatars', async (req, res) => {
  return router.handle({ ...req, url: '/characters' }, res);
});

// Master Vector Character Artist Prompt (Editable in Admin)
const DEFAULT_VECTOR_PROMPT = `You are a master vector character artist and senior frontend SVG engineer.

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

router.get('/characters/prompt', async (req, res) => {
  try {
    const doc = await Setting.findOne({ key: 'character_vector_prompt' }).lean();
    res.json({
      prompt: doc?.value || DEFAULT_VECTOR_PROMPT,
      defaultPrompt: DEFAULT_VECTOR_PROMPT
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load character prompt' });
  }
});

router.put('/characters/prompt', async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt text cannot be empty' });
    }
    const updated = await Setting.findOneAndUpdate(
      { key: 'character_vector_prompt' },
      { value: prompt.trim() },
      { upsert: true, new: true }
    );
    res.json({ prompt: updated.value, defaultPrompt: DEFAULT_VECTOR_PROMPT });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save character prompt' });
  }
});

router.put('/characters/:id', async (req, res) => {
  try {
    const { name, categoryId, gender, svg, color, active } = req.body;
    const character = await AnimeCharacter.findById(req.params.id);
    if (!character) {
      return res.status(404).json({ error: 'Character not found' });
    }

    if (name && name.trim()) character.name = name.trim();
    if (gender && ['male', 'female', 'other'].includes(gender)) character.gender = gender;
    if (svg && svg.trim()) character.svg = svg.trim();
    if (color && color.trim()) character.color = color.trim();
    if (active !== undefined) character.active = Boolean(active);

    if (categoryId && categoryId.toString() !== character.categoryId.toString()) {
      const category = await AnimeCategory.findById(categoryId);
      if (category) {
        character.categoryId = category._id;
        character.animeId = category.slug;
        character.animeName = category.name;
      }
    }

    await character.save();
    res.json(character);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update character' });
  }
});

router.patch('/characters/:id/toggle', async (req, res) => {
  try {
    const character = await AnimeCharacter.findById(req.params.id);
    if (!character) {
      return res.status(404).json({ error: 'Character not found' });
    }
    character.active = !character.active;
    await character.save();
    res.json(character);
  } catch (err) {
    res.status(500).json({ error: 'Failed to toggle character active state' });
  }
});

router.delete('/characters/:id', async (req, res) => {
  try {
    const character = await AnimeCharacter.findByIdAndDelete(req.params.id);
    if (!character) {
      return res.status(404).json({ error: 'Character not found' });
    }
    res.json({ message: 'Character deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete character' });
  }
});

// Backward-compatible alias for delete avatar
router.delete('/avatars/:id', async (req, res) => {
  try {
    const character = await AnimeCharacter.findByIdAndDelete(req.params.id);
    if (character) {
      return res.json({ message: 'Character deleted successfully' });
    }
    await Avatar.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete character' });
  }
});

// Seed default Naruto characters
router.post('/characters/seed', async (req, res) => {
  try {
    const result = await seedDefaultCharacters(req.user.userId);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to seed default characters' });
  }
});

// ==========================================
// 6C. AI CHARACTER STUDIO (GEMINI & VECTOR PRESETS)
// ==========================================

// Check if Gemini API key is configured
router.get('/characters/ai-config', async (req, res) => {
  try {
    const key = await getEffectiveApiKey();
    res.json({
      configured: Boolean(key),
      keyPreview: key ? `${key.slice(0, 4)}...${key.slice(-4)}` : null,
      presetsAvailable: Object.keys(CANONICAL_PRESETS)
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to check AI config' });
  }
});

// Save Gemini API key
router.post('/characters/ai-config', async (req, res) => {
  try {
    const { apiKey } = req.body;
    if (!apiKey || !apiKey.trim()) {
      return res.status(400).json({ error: 'API key is required' });
    }
    await Setting.findOneAndUpdate(
      { key: 'gemini_api_key' },
      { value: apiKey.trim() },
      { upsert: true, new: true }
    );
    res.json({ success: true, message: 'Google Gemini API key saved successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save API key' });
  }
});

// Generate character vector design using Gemini or Canonical Library
router.post('/characters/generate-ai', async (req, res) => {
  try {
    const { animeName, characterName, formVariation, gender, color, apiKey, saveApiKey } = req.body;

    if (!animeName || !animeName.trim()) {
      return res.status(400).json({ error: 'Anime universe / verse name is required' });
    }
    if (!characterName || !characterName.trim()) {
      return res.status(400).json({ error: 'Character name is required' });
    }

    // If user passed a key and wants to save it permanently
    if (apiKey && apiKey.trim() && saveApiKey) {
      await Setting.findOneAndUpdate(
        { key: 'gemini_api_key' },
        { value: apiKey.trim() },
        { upsert: true, new: true }
      );
    }

    const result = await generateCharacterVector({
      animeName: animeName.trim(),
      characterName: characterName.trim(),
      formVariation: formVariation ? formVariation.trim() : '',
      gender: gender || 'male',
      color: color || '#F97316',
      apiKey: apiKey && apiKey.trim() ? apiKey.trim() : null
    });

    res.json(result);
  } catch (err) {
    console.error('AI character generation error:', err);
    res.status(400).json({ error: err.message || 'Character generation failed' });
  }
});

// Confirm and save AI generated character into MongoDB
router.post('/characters/confirm-ai', async (req, res) => {
  try {
    const { name, animeName, gender, svg, color, characterId } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Character name is required' });
    }
    if (!animeName || !animeName.trim()) {
      return res.status(400).json({ error: 'Anime Universe / Verse name is required' });
    }
    if (!svg || !svg.trim()) {
      return res.status(400).json({ error: 'SVG design is required' });
    }

    const cleanName = name.trim();
    const cleanAnime = animeName.trim();
    const animeSlug = cleanAnime.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    // 1. Find or auto-create the AnimeCategory
    let category = await AnimeCategory.findOne({
      $or: [{ name: new RegExp(`^${cleanAnime}$`, 'i') }, { slug: animeSlug }]
    });

    if (!category) {
      category = new AnimeCategory({
        name: cleanAnime,
        slug: animeSlug || 'verse',
        color: color || '#F97316',
        description: `The ${cleanAnime} universe`,
        createdBy: req.user.userId
      });
      await category.save();
    }

    // 2. Generate a unique characterId
    let baseId = (characterId && characterId.trim())
      ? characterId.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      : cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    if (!baseId) baseId = 'character';

    let cleanId = baseId;
    let counter = 1;
    while (await AnimeCharacter.findOne({ characterId: cleanId })) {
      counter++;
      cleanId = `${baseId}-${counter}`;
    }

    // 3. Create the character
    const character = new AnimeCharacter({
      name: cleanName,
      characterId: cleanId,
      categoryId: category._id,
      animeId: category.slug,
      animeName: category.name,
      gender: ['male', 'female', 'other'].includes(gender) ? gender : 'male',
      svg: svg.trim(),
      color: color && color.trim() ? color.trim() : category.color || '#F97316',
      active: true,
      createdBy: req.user.userId
    });

    await character.save();
    res.status(201).json({ success: true, character });
  } catch (err) {
    console.error('Confirm character error:', err);
    res.status(500).json({ error: err.message || 'Failed to save character to MongoDB' });
  }
});

// ==========================================
// 7. CATEGORIES
// ==========================================
router.get('/categories', async (req, res) => {
  try {
    const categories = await Category.find()
      .populate('createdBy', 'username name')
      .sort({ name: 1 })
      .lean();

    const categoryIds = categories.map((c) => c._id);
    const quizCounts = await Quiz.aggregate([
      { $match: { categoryId: { $in: categoryIds } } },
      { $group: { _id: '$categoryId', count: { $sum: 1 } } }
    ]);
    const countMap = {};
    quizCounts.forEach((item) => {
      countMap[item._id.toString()] = item.count;
    });

    const result = categories.map((c) => ({
      _id: c._id,
      name: c.name,
      quizCount: countMap[c._id.toString()] || 0,
      createdBy: c.createdBy
    }));

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load categories' });
  }
});

router.post('/categories', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Category name is required' });
    }

    const trimmed = name.trim();
    const existing = await Category.findOne({ name: new RegExp(`^${trimmed}$`, 'i') });
    if (existing) {
      return res.status(400).json({ error: 'Category already exists' });
    }

    const category = new Category({
      name: trimmed,
      createdBy: req.user.userId
    });

    await category.save();
    res.status(201).json(category);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create category' });
  }
});

router.put('/categories/:id', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Category name is required' });
    }

    const trimmed = name.trim();
    const existing = await Category.findOne({
      name: new RegExp(`^${trimmed}$`, 'i'),
      _id: { $ne: req.params.id }
    });
    if (existing) {
      return res.status(400).json({ error: 'Another category with this name already exists' });
    }

    const category = await Category.findByIdAndUpdate(
      req.params.id,
      { name: trimmed },
      { new: true }
    );

    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }

    res.json(category);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update category' });
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }
    res.json({ message: 'Category deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

// ==========================================
// 8. SETTINGS
// ==========================================
router.get('/settings', async (req, res) => {
  try {
    const allSettings = await Setting.find().lean();
    const settingsMap = {
      maxQuestionDuration: 120,
      maxQuestionsCount: 50,
      maxPlayersPerGame: 100,
      joinEnabled: true
    };

    allSettings.forEach((s) => {
      settingsMap[s.key] = s.value;
    });

    res.json(settingsMap);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load settings' });
  }
});

router.put('/settings', async (req, res) => {
  try {
    const { maxQuestionDuration, maxQuestionsCount, maxPlayersPerGame, joinEnabled } = req.body;

    const updates = [];

    if (maxQuestionDuration !== undefined) {
      const parsed = Number(maxQuestionDuration);
      if (isNaN(parsed) || parsed < 5 || parsed > 600) {
        return res.status(400).json({ error: 'maxQuestionDuration must be between 5 and 600 seconds' });
      }
      updates.push(
        Setting.findOneAndUpdate(
          { key: 'maxQuestionDuration' },
          { value: parsed },
          { upsert: true, new: true }
        )
      );
    }

    if (maxQuestionsCount !== undefined) {
      const parsed = Number(maxQuestionsCount);
      if (isNaN(parsed) || parsed < 1 || parsed > 200) {
        return res.status(400).json({ error: 'maxQuestionsCount must be between 1 and 200' });
      }
      updates.push(
        Setting.findOneAndUpdate(
          { key: 'maxQuestionsCount' },
          { value: parsed },
          { upsert: true, new: true }
        )
      );
    }

    if (maxPlayersPerGame !== undefined) {
      const parsedMax = Number(maxPlayersPerGame);
      if (isNaN(parsedMax) || parsedMax < 1 || parsedMax > 500) {
        return res.status(400).json({ error: 'maxPlayersPerGame must be between 1 and 500' });
      }
      updates.push(
        Setting.findOneAndUpdate(
          { key: 'maxPlayersPerGame' },
          { value: parsedMax },
          { upsert: true, new: true }
        )
      );
    }

    if (joinEnabled !== undefined) {
      updates.push(
        Setting.findOneAndUpdate(
          { key: 'joinEnabled' },
          { value: Boolean(joinEnabled) },
          { upsert: true, new: true }
        )
      );
    }

    await Promise.all(updates);

    const allSettings = await Setting.find().lean();
    const settingsMap = {
      maxQuestionDuration: 120,
      maxQuestionsCount: 50,
      maxPlayersPerGame: 100,
      joinEnabled: true
    };
    allSettings.forEach((s) => {
      settingsMap[s.key] = s.value;
    });

    res.json(settingsMap);
  } catch (err) {
    console.error('Update settings error:', err);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

module.exports = router;
