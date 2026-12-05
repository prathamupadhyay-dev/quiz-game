/**
 * ZYNC Master Production Server
 * Consolidated MERN platform server running all 5 portal backends and serving the unified SPA distribution.
 *
 * Routes:
 *   /           -> Student Pad (User Portal)
 *   /admin      -> Admin Control Center
 *   /creator    -> Creator Studio
 *   /presentor  -> Presentor Arena
 *   /presenter  -> Presentor Alias
 *   /moderator  -> Moderator Deck
 *   /api/*      -> Unified API services (Auth, Quizzes, Games, Moderation, Admin)
 */

const dns = require('dns');
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {
  // Ignore
}

const express = require('express');
const cors = require('cors');
const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Load environment variables
require('dotenv').config();
if (!process.env.MONGODB_URI || process.env.MONGODB_URI.trim() === '') {
  require('dotenv').config({ path: path.resolve(__dirname, '.env.shared'), override: true });
}

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'zync_shared_jwt_secret_key_2026';

// Enable CORS for all origins
app.use(cors({
  origin: true,
  credentials: true
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Universal API URL Normalizer for Vercel Serverless
app.use((req, res, next) => {
  const matched = req.headers['x-matched-path'] || req.headers['x-forwarded-uri'] || req.headers['x-vercel-matched-path'];
  if (matched && !matched.endsWith('.js') && !matched.endsWith('.html') && matched.startsWith('/api') && matched !== '/api' && matched !== '/api/') {
    req.url = matched;
  }
  next();
});

// Database connection
const { connectDB, getDbStatus } = require('./admin/server/db');
connectDB();

// Import shared User model
const User = require('./admin/server/models/User');

function normalizeCanonicalRole(r) {
  const val = String(r || 'user').toLowerCase().trim();
  if (val === 'student') return 'user';
  if (val === 'teacher') return 'presentor';
  if (val === 'principal') return 'creator';
  return ['user', 'presentor', 'creator', 'moderator', 'admin'].includes(val) ? val : 'user';
}

function getEffectiveRoles(user) {
  const rawList = Array.isArray(user?.roles) && user.roles.length > 0
    ? user.roles
    : [user?.role || 'user'];
  return Array.from(new Set(rawList.map(normalizeCanonicalRole)));
}

// Universal Health check
app.get(['/api/health', '/health'], (req, res) => {
  res.json({
    status: 'ok',
    service: 'zync-unified-platform',
    version: '1.0.0',
    time: new Date(),
    db: getDbStatus()
  });
});

// Universal Auth - Login
app.post(['/api/auth/login', '/auth/login'], async (req, res) => {
  try {
    await connectDB();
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

    user.lastOnline = new Date();
    await user.save().catch(() => {});

    const effectiveRoles = getEffectiveRoles(user);
    const primaryRole = normalizeCanonicalRole(user.role);

    const token = jwt.sign(
      {
        userId: user._id,
        id: user._id,
        role: primaryRole,
        roles: effectiveRoles,
        username: user.username
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const userPayload = {
      id: user._id,
      _id: user._id,
      username: user.username,
      name: user.name,
      role: primaryRole,
      roles: effectiveRoles,
      avatarConfig: user.avatarConfig,
      access: user.access
    };

    return res.json({
      token,
      user: userPayload,
      student: userPayload
    });
  } catch (err) {
    console.error('Universal login error:', err);
    return res.status(500).json({ error: 'Internal server error during authentication' });
  }
});

// Universal Auth - Register
app.post(['/api/auth/register', '/auth/register'], async (req, res) => {
  try {
    await connectDB();
    const { username, password, confirmPassword } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const cleanUsername = username.toLowerCase().trim();
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      return res.status(400).json({
        error: 'Username must be 3-24 characters and only contain lowercase letters, numbers, and underscores (_)'
      });
    }

    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }

    if (confirmPassword && password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    const existing = await User.findOne({ username: cleanUsername });
    if (existing) {
      return res.status(409).json({ error: 'Username already taken' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      username: cleanUsername,
      name: cleanUsername,
      passwordHash,
      role: 'user',
      roles: ['user'],
      avatarConfig: {
        skinColor: '#F5C7A9',
        hairStyle: 'curly',
        hairColor: '#1C1C1E',
        faceExpression: 'smile',
        topType: 'hoodie',
        topColor: '#5E5CE6',
        bottomType: 'jeans',
        bottomColor: '#1E293B',
        shoesType: 'sneakers',
        accessory: 'none',
        presetOutfit: 'naruto'
      },
      lastOnline: new Date()
    });

    const token = jwt.sign(
      {
        userId: newUser._id,
        id: newUser._id,
        role: newUser.role,
        roles: ['user'],
        username: newUser.username
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const userPayload = {
      id: newUser._id,
      _id: newUser._id,
      username: newUser.username,
      name: newUser.name,
      role: newUser.role,
      roles: ['user'],
      avatarConfig: newUser.avatarConfig,
      access: newUser.access
    };

    return res.status(201).json({
      token,
      user: userPayload,
      student: userPayload
    });
  } catch (err) {
    console.error('Universal register error:', err);
    if (err.code === 11000) {
      const isEmail = err.message?.includes('email') || (err.keyPattern && err.keyPattern.email);
      return res.status(409).json({
        error: isEmail ? 'An account with this email already exists' : 'Username already taken'
      });
    }
    return res.status(500).json({ error: err.message || 'Internal server error during registration' });
  }
});

// Temporary Guest Auth (no persistent account required)
app.post(['/api/auth/guest', '/auth/guest'], async (req, res) => {
  try {
    let presetOutfit = 'naruto';
    try {
      await connectDB();
      const chars = await AnimeCharacter.find({ active: true }).select('characterId').lean();
      if (chars.length > 0) {
        presetOutfit = chars[Math.floor(Math.random() * chars.length)].characterId;
      }
    } catch (e) {}

    const guestId = new mongoose.Types.ObjectId();
    const guestUsername = `guest_${Math.floor(1000 + Math.random() * 9000)}`;
    const guestAvatar = {
      ...generateRandomAvatarConfig(),
      presetOutfit
    };

    const guestPayload = {
      id: guestId,
      _id: guestId,
      username: guestUsername,
      name: guestUsername,
      role: 'user',
      roles: ['user'],
      isGuest: true,
      avatarConfig: guestAvatar
    };

    const token = jwt.sign(
      {
        userId: guestId,
        id: guestId,
        studentId: guestId,
        role: 'user',
        roles: ['user'],
        username: guestUsername,
        name: guestUsername,
        isGuest: true,
        avatarConfig: guestAvatar
      },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    return res.status(200).json({
      token,
      user: guestPayload,
      student: guestPayload
    });
  } catch (err) {
    console.error('Guest auth error:', err);
    return res.status(500).json({ error: 'Failed to create temporary guest session' });
  }
});

// Universal Auth - Me
app.get(['/api/auth/me', '/auth/me'], async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.isGuest) {
      const guestPayload = {
        id: decoded.id || decoded.userId,
        _id: decoded.id || decoded.userId,
        username: decoded.username,
        name: decoded.name || decoded.username,
        role: 'user',
        roles: ['user'],
        isGuest: true,
        avatarConfig: decoded.avatarConfig || generateRandomAvatarConfig()
      };
      return res.json({ user: guestPayload, student: guestPayload });
    }
    await connectDB();
    const user = await User.findById(decoded.userId || decoded.id).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const effectiveRoles = getEffectiveRoles(user);
    const userPayload = {
      id: user._id,
      _id: user._id,
      username: user.username,
      name: user.name,
      role: normalizeCanonicalRole(user.role),
      roles: effectiveRoles,
      avatarConfig: user.avatarConfig,
      access: user.access
    };
    return res.json({ user: userPayload, student: userPayload });
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
});

// Universal Auth - Change Password
app.post(['/api/auth/change-password', '/auth/change-password'], async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authorization token required' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.isGuest) {
      return res.status(403).json({ error: 'Guest sessions cannot change password' });
    }
    await connectDB();

    const { newPassword, confirmPassword } = req.body;
    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters long' });
    }
    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    const user = await User.findById(decoded.userId || decoded.id);
    if (!user) {
      return res.status(404).json({ error: 'User account not found' });
    }

    const salt = await bcrypt.genSalt(10);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    await user.save();

    return res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    console.error('Universal change-password error:', err);
    return res.status(500).json({ error: 'Failed to update password' });
  }
});

// Universal Auth - Change Username
app.post(['/api/auth/change-username', '/auth/change-username'], async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authorization token required' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.isGuest) {
      return res.status(403).json({ error: 'Guest sessions cannot change account username' });
    }
    await connectDB();

    const { newUsername } = req.body;
    if (!newUsername) {
      return res.status(400).json({ error: 'New username is required' });
    }

    const clean = newUsername.toLowerCase().trim();
    if (!/^[a-z0-9_]{3,24}$/.test(clean)) {
      return res.status(400).json({
        error: 'Username must be 3-24 characters and only contain lowercase letters, numbers, and underscores (_)'
      });
    }

    const targetUserId = decoded.userId || decoded.id;
    const existing = await User.findOne({ username: clean });
    if (existing && existing._id.toString() !== targetUserId.toString()) {
      return res.status(409).json({ error: 'Username already taken' });
    }

    const user = await User.findById(targetUserId);
    if (!user) {
      return res.status(404).json({ error: 'User account not found' });
    }

    user.username = clean;
    user.name = clean;
    await user.save();

    const effectiveRoles = getEffectiveRoles(user);
    const userPayload = {
      id: user._id,
      _id: user._id,
      username: user.username,
      name: user.name,
      role: normalizeCanonicalRole(user.role),
      roles: effectiveRoles,
      avatarConfig: user.avatarConfig,
      access: user.access
    };

    return res.json({
      success: true,
      message: 'Username updated successfully',
      user: userPayload,
      student: userPayload
    });
  } catch (err) {
    console.error('Universal change-username error:', err);
    return res.status(500).json({ error: 'Failed to update username' });
  }
});

// Student Helpers
function generateFunUsername() {
  const prefixes = ['Cosmic', 'Pixel', 'Neon', 'Turbo', 'Cyber', 'Quantum', 'Star', 'Sonic', 'Flash', 'Alpha', 'Shadow', 'Solar', 'Lunar', 'Thunder', 'Apex'];
  const nouns = ['Fox', 'Knight', 'Falcon', 'Panda', 'Tiger', 'Eagle', 'Dragon', 'Wizard', 'Cheetah', 'Wolf', 'Ranger', 'Striker', 'Phoenix', 'Ninja', 'Rider'];
  const num = Math.floor(10 + Math.random() * 90);
  const p = prefixes[Math.floor(Math.random() * prefixes.length)];
  const n = nouns[Math.floor(Math.random() * nouns.length)];
  return `${p}${n}${num}`;
}

function generateRandomAvatarConfig() {
  const skins = ['#FFDFD3', '#F5C7A9', '#D4A373', '#A9714B', '#7B4B28', '#462B17', '#67E8F9', '#D8B4FE'];
  const hairStyles = ['curly', 'buzz', 'ponytail', 'undercut', 'spiky', 'afro', 'wavy'];
  const hairColors = ['#24252D', '#4A2E1B', '#E6BE68', '#A03522', '#FF85A1', '#00E5FF', '#8B5CF6', '#CBD5E1'];
  const expressions = ['smile', 'winking', 'cool', 'cheerful', 'focused', 'surprised'];
  const topTypes = ['hoodie', 'tshirt', 'jacket', 'jersey', 'formal'];
  const topColors = ['#5E5CE6', '#0A84FF', '#06B6D4', '#30D158', '#FF9F0A', '#FF453A', '#EC4899', '#18181B'];
  const bottomTypes = ['jeans', 'joggers', 'shorts', 'skirt'];
  const bottomColors = ['#1E293B', '#2563EB', '#0F172A', '#64748B', '#78716C'];
  const shoesTypes = ['sneakers', 'highTops', 'boots', 'slides'];
  const accessories = ['none', 'none', 'glasses', 'sunglasses', 'headphones', 'cap', 'beanie', 'crown', 'halo'];
  const animePresets = ['naruto', 'sasuke', 'sakura', 'obito', 'itachi', 'kakashi'];
  const rand = arr => arr[Math.floor(Math.random() * arr.length)];
  return {
    skinColor: rand(skins),
    hairStyle: rand(hairStyles),
    hairColor: rand(hairColors),
    faceExpression: rand(expressions),
    topType: rand(topTypes),
    topColor: rand(topColors),
    bottomType: rand(bottomTypes),
    bottomColor: rand(bottomColors),
    shoesType: rand(shoesTypes),
    shoesColor: '#F8FAFC',
    accessory: rand(accessories),
    presetOutfit: rand(animePresets)
  };
}

// Direct Student Endpoints
const AnimeCategory = require('./student/server/models/AnimeCategory');
const AnimeCharacter = require('./student/server/models/AnimeCharacter');

app.get(['/api/student/characters', '/student/characters'], async (req, res) => {
  try {
    await connectDB();
    const [categories, characters] = await Promise.all([
      AnimeCategory.find().sort({ name: 1 }).lean().catch(() => []),
      AnimeCharacter.find({ active: true }).sort({ createdAt: 1 }).lean().catch(() => [])
    ]);
    res.json({ categories: categories || [], characters: characters || [] });
  } catch (err) {
    console.error('Fetch student characters error in server.js:', err);
    res.status(500).json({ error: 'Failed to retrieve characters' });
  }
});

app.get(['/api/student/me', '/student/me'], async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Student authentication token required' });
    }
    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (e) {
      return res.status(401).json({ error: 'Invalid or expired student session' });
    }
    if (decoded.isGuest) {
      return res.json({
        student: {
          _id: decoded.id || decoded.userId,
          id: decoded.id || decoded.userId,
          username: decoded.username,
          name: decoded.name || decoded.username,
          avatarConfig: decoded.avatarConfig || generateRandomAvatarConfig(),
          role: 'user',
          roles: ['user'],
          isGuest: true
        }
      });
    }
    await connectDB();
    const id = decoded.userId || decoded.studentId || decoded.id;
    let user = await User.findById(id).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    user.lastOnline = new Date();
    await user.save().catch(() => {});
    return res.json({
      student: {
        _id: user._id,
        id: user._id,
        username: user.username || user.name,
        name: user.name,
        avatarConfig: user.avatarConfig || generateRandomAvatarConfig(),
        role: user.role || 'user'
      }
    });
  } catch (err) {
    console.error('Fetch student profile error:', err);
    return res.status(500).json({ error: 'Failed to retrieve profile' });
  }
});

app.put(['/api/student/profile', '/student/profile'], async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Student authentication token required' });
    }
    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (e) {
      return res.status(401).json({ error: 'Invalid or expired student session' });
    }
    const { username, avatarConfig } = req.body;
    if (decoded.isGuest) {
      const nextAvatar = avatarConfig && typeof avatarConfig === 'object'
        ? { ...(decoded.avatarConfig || {}), ...avatarConfig }
        : (decoded.avatarConfig || generateRandomAvatarConfig());
      const guestStudent = {
        _id: decoded.id || decoded.userId,
        id: decoded.id || decoded.userId,
        username: decoded.username,
        name: decoded.name || decoded.username,
        avatarConfig: nextAvatar,
        role: 'user',
        roles: ['user'],
        isGuest: true
      };
      const refreshedToken = jwt.sign(
        {
          userId: guestStudent.id,
          id: guestStudent.id,
          studentId: guestStudent.id,
          username: guestStudent.username,
          name: guestStudent.name,
          role: 'user',
          roles: ['user'],
          isGuest: true,
          avatarConfig: nextAvatar
        },
        JWT_SECRET,
        { expiresIn: '12h' }
      );
      return res.json({
        success: true,
        token: refreshedToken,
        student: guestStudent
      });
    }
    await connectDB();
    const id = decoded.userId || decoded.studentId || decoded.id;
    let user = await User.findById(id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (username && username.toLowerCase().trim() !== (user.username || '')) {
      const cleanUsername = username.toLowerCase().trim();
      if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
        return res.status(400).json({
          error: 'Username must be 3-24 characters and only contain lowercase letters, numbers, and underscores (_)'
        });
      }
      const existing = await User.findOne({ username: cleanUsername });
      if (existing && existing._id.toString() !== user._id.toString()) {
        return res.status(409).json({ error: 'Username already taken' });
      }
      user.username = cleanUsername;
      user.name = cleanUsername;
    }

    if (avatarConfig && typeof avatarConfig === 'object') {
      user.avatarConfig = {
        ...(user.avatarConfig?.toObject ? user.avatarConfig.toObject() : user.avatarConfig || {}),
        ...avatarConfig
      };
    }

    user.lastOnline = new Date();
    await user.save();

    return res.json({
      success: true,
      student: {
        _id: user._id,
        id: user._id,
        username: user.username || user.name,
        name: user.name,
        avatarConfig: user.avatarConfig,
        role: user.role || 'user'
      }
    });
  } catch (err) {
    console.error('Update student profile error:', err);
    return res.status(500).json({ error: 'Failed to update student profile' });
  }
});

app.get(['/api/student/generate-username', '/student/generate-username'], (req, res) => {
  res.json({ username: generateFunUsername() });
});

app.get(['/api/student/generate-avatar', '/student/generate-avatar'], async (req, res) => {
  try {
    await connectDB();
    const chars = await AnimeCharacter.find({ active: true }).select('characterId').lean();
    const presetOutfit = chars.length > 0
      ? chars[Math.floor(Math.random() * chars.length)].characterId
      : 'naruto';
    const config = generateRandomAvatarConfig();
    config.presetOutfit = presetOutfit;
    res.json({ avatarConfig: config });
  } catch (err) {
    res.json({ avatarConfig: generateRandomAvatarConfig() });
  }
});

// Mount Sub-Apps
try {
  const studentApp = require('./student/server/index');
  app.use(studentApp);
} catch (e) {
  console.warn('⚠️ [SERVER] Could not mount studentApp:', e.message);
}

try {
  const teacherApp = require('./teacher/server/index');
  app.use(teacherApp);
} catch (e) {
  console.warn('⚠️ [SERVER] Could not mount teacherApp:', e.message);
}

try {
  const principalApp = require('./principal/server/index');
  app.use(principalApp);
} catch (e) {
  console.warn('⚠️ [SERVER] Could not mount principalApp:', e.message);
}

try {
  const moderatorApp = require('./moderator/server/index');
  app.use(moderatorApp);
} catch (e) {
  console.warn('⚠️ [SERVER] Could not mount moderatorApp:', e.message);
}

try {
  const adminRoutes = require('./admin/server/routes/admin');
  app.use('/api/admin', adminRoutes);
  const adminApp = require('./admin/server/index');
  app.use(adminApp);
} catch (e) {
  console.warn('⚠️ [SERVER] Could not mount adminApp:', e.message);
}

// Serve Static Distribution Files (Unified Single-Domain Multi-Portal)
const DIST_PATH = path.resolve(__dirname, 'dist');

// Serve root static assets (Student app and shared assets)
app.use(express.static(DIST_PATH));

// Multi-Portal Static Routing:
// /admin -> Admin Portal SPA
app.use('/admin', express.static(path.join(DIST_PATH, 'admin')));
app.get('/admin/*', (req, res) => {
  res.sendFile(path.join(DIST_PATH, 'admin', 'index.html'));
});

// /creator -> Creator (Principal) Portal SPA
app.use('/creator', express.static(path.join(DIST_PATH, 'creator')));
app.get('/creator/*', (req, res) => {
  res.sendFile(path.join(DIST_PATH, 'creator', 'index.html'));
});

// /presentor -> Presentor (Teacher) Arena SPA
app.use('/presentor', express.static(path.join(DIST_PATH, 'presentor')));
app.get('/presentor/*', (req, res) => {
  res.sendFile(path.join(DIST_PATH, 'presentor', 'index.html'));
});

// /presenter -> Presentor Alias SPA
app.use('/presenter', express.static(path.join(DIST_PATH, 'presenter')));
app.get('/presenter/*', (req, res) => {
  res.sendFile(path.join(DIST_PATH, 'presenter', 'index.html'));
});

// /moderator -> Moderator Deck SPA
app.use('/moderator', express.static(path.join(DIST_PATH, 'moderator')));
app.get('/moderator/*', (req, res) => {
  res.sendFile(path.join(DIST_PATH, 'moderator', 'index.html'));
});

// Default root SPA -> Student / User Portal
app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'Endpoint not found' });
  }
  res.sendFile(path.join(DIST_PATH, 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, async () => {
    console.log(`\n🚀 [ZYNC] Consolidated production server listening on port ${PORT}`);
    console.log(`• Student (User):   http://localhost:${PORT}/`);
    console.log(`• Admin Portal:     http://localhost:${PORT}/admin`);
    console.log(`• Creator Portal:   http://localhost:${PORT}/creator`);
    console.log(`• Presentor Arena:  http://localhost:${PORT}/presentor`);
    console.log(`• Moderator Deck:   http://localhost:${PORT}/moderator`);
    console.log(`• API Health:       http://localhost:${PORT}/api/health\n`);
  });
}

module.exports = app;
