const RESULTS_DURATION_SECONDS = 6;

// Global singleton state shared across mounted Express sub-apps in server.js
const GLOBAL_KEY = '__ZYNC_GAME_SYNC__';
if (!global[GLOBAL_KEY]) {
  global[GLOBAL_KEY] = {
    subscribers: new Map(), // gameId -> Set<res>
    watchers: new Map(),    // gameId -> { timer, GameModel, QuizModel, busy }
    quizCache: new Map()    // quizId -> { quiz, fetchedAt }
  };
}

const state = global[GLOBAL_KEY];

function buildSyncPayload(game, quiz = null, extra = {}) {
  const currentQ = quiz?.questions?.[game.currentIndex] || null;
  const resolvedQuestionTime = Number(
    game.questionTimeLimit ?? quiz?.questionTimeLimit ?? currentQ?.timeLimit ?? extra.timeLimit ?? 20
  ) || 20;
  const resolvedResultsDur = Number(
    game.resultsDuration ?? quiz?.resultsDuration ?? RESULTS_DURATION_SECONDS
  ) || RESULTS_DURATION_SECONDS;
  const resolvedCountdown = game.countdownDuration !== undefined && game.countdownDuration !== null
    ? Number(game.countdownDuration)
    : 5;

  return {
    type: 'sync',
    gameId: String(game._id),
    status: game.status,
    currentIndex: game.currentIndex,
    totalQuestions: quiz?.questions?.length || extra.totalQuestions || 0,
    countdownStartedAt: game.countdownStartedAt || null,
    countdownDuration: resolvedCountdown,
    questionStartedAt: game.questionStartedAt || null,
    timeLimit: resolvedQuestionTime,
    resultsStartedAt: game.resultsStartedAt || null,
    resultsDuration: resolvedResultsDur,
    serverNow: Date.now(),
    ...extra
  };
}

function broadcastGameUpdate(gameId, payload = {}) {
  const key = String(gameId);
  const subs = state.subscribers.get(key);
  if (!subs || subs.size === 0) return;

  const message = `data: ${JSON.stringify({
    type: 'sync',
    gameId: key,
    serverNow: Date.now(),
    ...payload
  })}\n\n`;

  for (const res of Array.from(subs)) {
    try {
      res.write(message);
    } catch (e) {
      subs.delete(res);
    }
  }
}

async function getCachedQuiz(QuizModel, refId) {
  if (!QuizModel || !refId) return null;
  const key = String(refId);
  const cached = state.quizCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < 30000) {
    return cached.quiz;
  }
  const quiz = await QuizModel.findById(refId);
  if (quiz) {
    state.quizCache.set(key, { quiz, fetchedAt: Date.now() });
  }
  return quiz;
}

/**
 * Atomically advance a quiz game when its current phase timer expires.
 * Uses MongoDB conditional findOneAndUpdate so concurrent pollers/tickers cannot double-advance.
 */
async function advanceQuizGameIfNeeded(game, quiz, GameModel, QuizModel) {
  if (!game || game.type !== 'quiz' || !GameModel) return game;
  if (game.status === 'lobby' || game.status === 'ended' || game.status === 'paused') {
    return game;
  }

  const now = Date.now();

  if (game.status === 'countdown' && game.countdownStartedAt) {
    const duration = game.countdownDuration !== undefined && game.countdownDuration !== null
      ? Number(game.countdownDuration)
      : 5;
    const elapsed = (now - new Date(game.countdownStartedAt).getTime()) / 1000;
    if (elapsed >= duration) {
      const updated = await GameModel.findOneAndUpdate(
        { _id: game._id, status: 'countdown' },
        {
          $set: {
            status: 'question',
            currentIndex: 0,
            questionStartedAt: new Date(now),
            resultsStartedAt: null
          }
        },
        { new: true }
      );
      if (updated) {
        const resolvedQuiz = quiz || await getCachedQuiz(QuizModel, updated.refId);
        broadcastGameUpdate(updated._id, buildSyncPayload(updated, resolvedQuiz));
        return updated;
      }
      return await GameModel.findById(game._id) || game;
    }
    return game;
  }

  if (game.status === 'question' && game.questionStartedAt) {
    const resolvedQuiz = quiz || await getCachedQuiz(QuizModel, game.refId);
    const currentQ = resolvedQuiz?.questions?.[game.currentIndex];
    if (!currentQ) return game;

    const timeLimit = Number(
      game.questionTimeLimit ?? resolvedQuiz?.questionTimeLimit ?? currentQ.timeLimit ?? 20
    ) || 20;
    const resDuration = Number(
      game.resultsDuration ?? resolvedQuiz?.resultsDuration ?? RESULTS_DURATION_SECONDS
    ) || RESULTS_DURATION_SECONDS;

    const elapsed = (now - new Date(game.questionStartedAt).getTime()) / 1000;
    if (elapsed >= timeLimit) {
      const updated = await GameModel.findOneAndUpdate(
        { _id: game._id, status: 'question', currentIndex: game.currentIndex },
        {
          $set: {
            status: 'results',
            resultsStartedAt: new Date(now),
            resultsDuration: resDuration
          }
        },
        { new: true }
      );
      if (updated) {
        broadcastGameUpdate(updated._id, buildSyncPayload(updated, resolvedQuiz));
        return updated;
      }
      return await GameModel.findById(game._id) || game;
    }
    return game;
  }

  if (game.status === 'results' && game.resultsStartedAt) {
    const resDuration = Number(game.resultsDuration) || RESULTS_DURATION_SECONDS;
    const elapsed = (now - new Date(game.resultsStartedAt).getTime()) / 1000;
    if (elapsed >= resDuration) {
      const resolvedQuiz = quiz || await getCachedQuiz(QuizModel, game.refId);
      const total = resolvedQuiz?.questions?.length || 0;
      const nextIndex = (game.currentIndex ?? 0) + 1;

      const updateFields = nextIndex >= total
        ? {
            status: 'ended',
            endedAt: new Date(now)
          }
        : {
            status: 'question',
            currentIndex: nextIndex,
            questionStartedAt: new Date(now),
            resultsStartedAt: null
          };

      const updated = await GameModel.findOneAndUpdate(
        { _id: game._id, status: 'results', currentIndex: game.currentIndex },
        { $set: updateFields },
        { new: true }
      );
      if (updated) {
        broadcastGameUpdate(updated._id, buildSyncPayload(updated, resolvedQuiz));
        if (updated.status === 'ended') {
          stopWatchingGame(updated._id);
        }
        return updated;
      }
      return await GameModel.findById(game._id) || game;
    }
    return game;
  }

  return game;
}

function stopWatchingGame(gameId) {
  const key = String(gameId);
  const existing = state.watchers.get(key);
  if (existing) {
    clearInterval(existing.timer);
    state.watchers.delete(key);
  }
}

/**
 * Starts a 200ms precision loop for an active game so state transitions push via SSE
 * to Presenter and Student phones at the exact same moment.
 */
function watchActiveGame(gameId, GameModel, QuizModel) {
  const key = String(gameId);
  if (!GameModel || !QuizModel) return;
  if (state.watchers.has(key)) return;

  const entry = {
    GameModel,
    QuizModel,
    busy: false,
    timer: null
  };

  entry.timer = setInterval(async () => {
    if (entry.busy) return;
    entry.busy = true;
    try {
      const game = await entry.GameModel.findById(key);
      if (!game || game.type !== 'quiz' || game.status === 'ended') {
        stopWatchingGame(key);
        return;
      }
      if (game.status === 'lobby' || game.status === 'paused') {
        return;
      }
      const quiz = await getCachedQuiz(entry.QuizModel, game.refId);
      await advanceQuizGameIfNeeded(game, quiz, entry.GameModel, entry.QuizModel);
    } catch (e) {
      // Ignore transient errors inside background tick
    } finally {
      entry.busy = false;
    }
  }, 200);

  state.watchers.set(key, entry);
}

function subscribeGameEvents(gameId, req, res, GameModel, QuizModel) {
  const key = String(gameId);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  if (!state.subscribers.has(key)) {
    state.subscribers.set(key, new Set());
  }
  state.subscribers.get(key).add(res);

  // Ensure server watcher is running if game is active
  if (GameModel && QuizModel) {
    GameModel.findById(key)
      .then(async (game) => {
        if (!game) return;
        const quiz = await getCachedQuiz(QuizModel, game.refId);
        if (game.type === 'quiz' && ['countdown', 'question', 'results'].includes(game.status)) {
          watchActiveGame(key, GameModel, QuizModel);
        }
        try {
          res.write(`data: ${JSON.stringify(buildSyncPayload(game, quiz))}\n\n`);
        } catch (e) {}
      })
      .catch(() => {});
  }

  // Heartbeat keep-alive every 15s
  const keepAlive = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch (e) {
      clearInterval(keepAlive);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(keepAlive);
    const subs = state.subscribers.get(key);
    if (subs) {
      subs.delete(res);
      if (subs.size === 0) {
        state.subscribers.delete(key);
      }
    }
  });
}

module.exports = {
  RESULTS_DURATION_SECONDS,
  buildSyncPayload,
  broadcastGameUpdate,
  advanceQuizGameIfNeeded,
  watchActiveGame,
  stopWatchingGame,
  subscribeGameEvents
};
