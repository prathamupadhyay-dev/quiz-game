require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { connectDB, getDbStatus } = require('./db');

const User = require('./models/User');
const Quiz = require('./models/Quiz');
const SlideDeck = require('./models/SlideDeck');
const Game = require('./models/Game');
const Player = require('./models/Player');
const Answer = require('./models/Answer');
const Category = require('./models/Category');
const ModerationLog = require('./models/ModerationLog');

const app = express();
const PORT = process.env.PORT || 5005;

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

function requireCreatorRole(req, res, next) {
  const role = (req.user?.role || '').toLowerCase();
  const roles = Array.isArray(req.user?.roles) ? req.user.roles.map((r) => String(r).toLowerCase()) : [];
  const allowed = ['creator', 'principal', 'admin'];
  if (!allowed.includes(role) && !roles.some((r) => allowed.includes(r))) {
    return res.status(403).json({ error: 'Access denied: Creator privileges required' });
  }
  next();
}

app.use('/api/principal', requireDb, requireAuth, requireCreatorRole);
app.use('/api/creator', requireDb, requireAuth, requireCreatorRole);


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
    app: 'zync-principal',
    role: 'principal',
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

    // Role check: Creator portal accepts creator, principal and admin
    const allowed = ['creator', 'principal', 'admin'];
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
        name: user.name
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to process login request' });
  }
});

// Me profile
app.get('/api/auth/me', requireDb, requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-passwordHash -email');
    if (!user || user.disabled) {
      return res.status(403).json({ error: 'User unavailable or disabled' });
    }
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve profile' });
  }
});

// Institutional Analytics Overview (polled every 1000ms by principal screen)
app.get('/api/principal/overview', requireDb, requireAuth, async (req, res) => {
  try {
    const [
      totalTeachers,
      totalStudents,
      totalQuizzes,
      totalSlideDecks,
      totalGames,
      activeGames,
      totalAnswers,
      correctAnswers
    ] = await Promise.all([
      User.countDocuments({ role: 'teacher' }),
      Player.countDocuments(),
      Quiz.countDocuments(),
      SlideDeck.countDocuments(),
      Game.countDocuments(),
      Game.countDocuments({ status: { $ne: 'ended' } }),
      Answer.countDocuments(),
      Answer.countDocuments({ correct: true })
    ]);

    const accuracyRate = totalAnswers > 0 ? Math.round((correctAnswers / totalAnswers) * 100) : 0;

    res.json({
      metrics: {
        totalTeachers,
        totalStudents,
        totalQuizzes,
        totalSlideDecks,
        totalSessions: totalGames,
        activeSessions: activeGames,
        totalAnswers,
        accuracyRate
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch executive overview' });
  }
});

// Teacher Performance & Activity Breakdown
app.get('/api/principal/teachers', requireDb, requireAuth, async (req, res) => {
  try {
    const teachers = await User.find({ role: 'teacher' }).select('username name disabled createdAt');

    const teacherStats = await Promise.all(
      teachers.map(async (t) => {
        const [quizCount, gameCount] = await Promise.all([
          Quiz.countDocuments({ ownerId: t._id }),
          Game.countDocuments({ hostId: t._id })
        ]);

        return {
          _id: t._id,
          username: t.username,
          name: t.name,
          disabled: t.disabled,
          createdAt: t.createdAt,
          quizCount,
          gameCount
        };
      })
    );

    res.json(teacherStats);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch teacher statistics' });
  }
});

// Institutional Audit Logs
app.get('/api/principal/audit-logs', requireDb, requireAuth, async (req, res) => {
  try {
    const logs = await ModerationLog.find()
      .populate('moderatorId', 'name')
      .populate('playerId', 'nickname')
      .populate('gameId', 'pin type')
      .sort({ createdAt: -1 })
      .limit(30);

    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

// =============================================================
// CREATOR PORTAL ENDPOINTS (QUIZZES & AVATARS)
// =============================================================

const AnimeCategory = require('./models/AnimeCategory');
const AnimeCharacter = require('./models/AnimeCharacter');
const Setting = require('./models/Setting');

// Get guardrails set by Admin
app.get('/api/creator/guardrails', requireDb, requireAuth, async (req, res) => {
  try {
    const allSettings = await Setting.find().lean();
    const guardrails = {
      maxQuestionDuration: 120,
      maxQuestionsCount: 50,
      maxPlayersPerGame: 100
    };
    allSettings.forEach((s) => {
      if (guardrails[s.key] !== undefined) {
        guardrails[s.key] = s.value;
      }
    });
    res.json(guardrails);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load guardrails' });
  }
});

// List Quizzes for Creator
app.get('/api/creator/quizzes', requireDb, requireAuth, async (req, res) => {
  try {
    const quizzes = await Quiz.find()
      .populate('categoryId', 'name')
      .populate('ownerId', 'name username')
      .sort({ updatedAt: -1 })
      .lean();
    res.json(quizzes);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch quizzes' });
  }
});

// Create Quiz (enforcing guardrails)
app.post('/api/creator/quizzes', requireDb, requireAuth, async (req, res) => {
  try {
    const { title, categoryId, questions, lobbyCountdown, questionTimeLimit, resultsDuration } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Quiz title is required' });
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'At least one question is required' });
    }

    // Check Admin Guardrails
    const allSettings = await Setting.find().lean();
    const settingsMap = { maxQuestionDuration: 120, maxQuestionsCount: 50 };
    allSettings.forEach((s) => { settingsMap[s.key] = s.value; });

    if (questions.length > settingsMap.maxQuestionsCount) {
      return res.status(400).json({
        error: `Exceeds max allowed questions (${settingsMap.maxQuestionsCount})`
      });
    }

    const rawQTime = questionTimeLimit !== undefined ? Number(questionTimeLimit) : Number(questions[0]?.timeLimit || 20);
    if (Number.isNaN(rawQTime) || rawQTime < 5) {
      return res.status(400).json({ error: 'Question timer must be at least 5 seconds' });
    }
    if (rawQTime > settingsMap.maxQuestionDuration) {
      return res.status(400).json({
        error: `Question timer cannot exceed ${settingsMap.maxQuestionDuration}s`
      });
    }

    const universalQuestionTime = Math.min(rawQTime, settingsMap.maxQuestionDuration);
    const startCountdown = lobbyCountdown !== undefined && lobbyCountdown !== null
      ? Math.max(0, Math.min(60, Number(lobbyCountdown)))
      : 5;
    const resDuration = resultsDuration !== undefined && resultsDuration !== null
      ? Math.max(2, Math.min(60, Number(resultsDuration)))
      : 6;

    for (const q of questions) {
      if (!q.text || !Array.isArray(q.options) || q.options.length < 2) {
        return res.status(400).json({ error: 'Each question must have text and at least 2 options' });
      }
    }

    let catId = categoryId;
    if (!catId) {
      const defaultCat = await Category.findOne();
      catId = defaultCat ? defaultCat._id : null;
    }

    const quiz = await Quiz.create({
      title: title.trim(),
      categoryId: catId,
      ownerId: req.user.userId,
      lobbyCountdown: startCountdown,
      questionTimeLimit: universalQuestionTime,
      resultsDuration: resDuration,
      questions: questions.map((q) => ({
        text: q.text.trim(),
        options: q.options.map((o) => o.trim()),
        correctIndex: q.correctIndex || 0,
        timeLimit: universalQuestionTime
      })),
      lastEditedBy: req.user.userId
    });

    res.json(quiz);
  } catch (err) {
    console.error('Create quiz error:', err);
    res.status(500).json({ error: 'Failed to create quiz' });
  }
});

// Update Quiz
app.put('/api/creator/quizzes/:id', requireDb, requireAuth, async (req, res) => {
  try {
    const { title, categoryId, questions, lobbyCountdown, questionTimeLimit, resultsDuration } = req.body;
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ error: 'Quiz not found' });

    const allSettings = await Setting.find().lean();
    const maxQuestionDuration = allSettings.find((s) => s.key === 'maxQuestionDuration')?.value || 120;

    if (title) quiz.title = title.trim();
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

    if (Array.isArray(questions)) {
      quiz.questions = questions.map((q) => ({
        text: q.text.trim(),
        options: q.options.map((o) => o.trim()),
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
    res.status(500).json({ error: 'Failed to update quiz' });
  }
});

// Delete Quiz
app.delete('/api/creator/quizzes/:id', requireDb, requireAuth, async (req, res) => {
  try {
    const quiz = await Quiz.findByIdAndDelete(req.params.id);
    if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
    res.json({ success: true, message: 'Quiz deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete quiz' });
  }
});

// List Characters for Creator
app.get('/api/creator/characters', requireDb, requireAuth, async (req, res) => {
  try {
    const characters = await AnimeCharacter.find()
      .populate('categoryId', 'name color')
      .sort({ createdAt: -1 })
      .lean();
    res.json(characters);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load characters' });
  }
});

// Create Character (Auto Pedestal / Palette, SVG or PNG)
app.post('/api/creator/characters', requireDb, requireAuth, async (req, res) => {
  try {
    const { name, categoryId, gender, svg, color, animeName } = req.body;
    if (!name || !svg) {
      return res.status(400).json({ error: 'Character name and graphic file are required' });
    }

    let catDoc = null;
    if (categoryId) {
      catDoc = await AnimeCategory.findById(categoryId);
    }
    if (!catDoc && animeName) {
      const slug = animeName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      catDoc = await AnimeCategory.findOneAndUpdate(
        { animeId: slug },
        { name: animeName, animeId: slug, color: color || '#8B5CF6' },
        { upsert: true, new: true }
      );
    }
    if (!catDoc) {
      catDoc = await AnimeCategory.findOne();
    }

    // Auto-generate character ID
    const charId = name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const autoColor = color || (catDoc ? catDoc.color : '#8B5CF6');

    const character = await AnimeCharacter.findOneAndUpdate(
      { characterId: charId },
      {
        name: name.trim(),
        characterId: charId,
        categoryId: catDoc._id,
        animeId: catDoc.animeId,
        animeName: catDoc.name,
        gender: gender || 'male',
        svg,
        color: autoColor,
        themeGradient: `from-[${autoColor}]/20 to-black`,
        borderColor: `border-[${autoColor}]/30`,
        active: true,
        createdBy: req.user.userId
      },
      { upsert: true, new: true }
    );

    res.json(character);
  } catch (err) {
    console.error('Create character error:', err);
    res.status(500).json({ error: 'Failed to confirm character' });
  }
});

// Delete Character
app.delete('/api/creator/characters/:id', requireDb, requireAuth, async (req, res) => {
  try {
    const char = await AnimeCharacter.findByIdAndDelete(req.params.id);
    if (!char) return res.status(404).json({ error: 'Character not found' });
    res.json({ success: true, message: 'Character deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete character' });
  }
});

// List Anime Categories
app.get('/api/creator/anime-categories', requireDb, requireAuth, async (req, res) => {
  try {
    const cats = await AnimeCategory.find().sort({ name: 1 });
    res.json(cats);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// Read-only Master Vector Character Prompt for Creator
app.get('/api/creator/character-prompt', requireDb, requireAuth, async (req, res) => {
  try {
    const doc = await Setting.findOne({ key: 'character_vector_prompt' }).lean();
    res.json({ prompt: doc?.value || null });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load prompt' });
  }
});

// Server listen
if (require.main === module) {
  app.listen(PORT, async () => {
    console.log(`ZYNC Creator server running on port ${PORT}`);
    await connectDB();
  });
}

module.exports = app;

