/**
 * Shared Quiz Session History & Detailed Analytics Builder
 * Used by both Presenter (/api/games/history, /api/games/:id/report)
 * and Admin (/api/admin/games, /api/admin/games/:id).
 */

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

async function buildQuizHistorySummaries(games, { Quiz, Player, Answer }) {
  if (!Array.isArray(games) || games.length === 0) return [];

  const gameIds = games.map((g) => g._id);
  const quizIds = games.filter((g) => g.type === 'quiz' && g.refId).map((g) => g.refId);

  const [quizzes, allPlayers, allAnswers] = await Promise.all([
    quizIds.length > 0 ? Quiz.find({ _id: { $in: quizIds } }).select('title questions questionTimeLimit resultsDuration lobbyCountdown').lean() : [],
    Player.find({ gameId: { $in: gameIds }, status: { $nin: ['left', 'declined'] } })
      .sort({ score: -1, joinedAt: 1 })
      .lean(),
    Answer.find({ gameId: { $in: gameIds } }).select('gameId correct').lean()
  ]);

  const quizMap = new Map(quizzes.map((q) => [String(q._id), q]));
  const playersByGame = new Map();
  allPlayers.forEach((p) => {
    const k = String(p.gameId);
    if (!playersByGame.has(k)) playersByGame.set(k, []);
    playersByGame.get(k).push(p);
  });

  const answerStatsByGame = new Map();
  allAnswers.forEach((a) => {
    const k = String(a.gameId);
    const cur = answerStatsByGame.get(k) || { total: 0, correct: 0 };
    cur.total += 1;
    if (a.correct) cur.correct += 1;
    answerStatsByGame.set(k, cur);
  });

  return games.map((g) => {
    const key = String(g._id);
    const quiz = g.refId ? quizMap.get(String(g.refId)) : null;
    const players = playersByGame.get(key) || [];
    const ans = answerStatsByGame.get(key) || { total: 0, correct: 0 };
    const winner = players.length > 0 ? players[0] : null;
    const totalQuestions = quiz?.questions?.length || 0;
    const accuracyRate = ans.total > 0 ? Math.round((ans.correct / ans.total) * 100) : 0;

    return {
      _id: g._id,
      pin: g.pin,
      type: g.type,
      status: g.status,
      quizId: quiz?._id || g.refId || null,
      quizTitle: quiz?.title || 'Untitled Quiz',
      hostName: g.hostId ? (g.hostId.username || g.hostId.name) : 'Unknown',
      totalQuestions,
      participantCount: players.length,
      totalAnswers: ans.total,
      correctAnswers: ans.correct,
      accuracyRate,
      questionTimeLimit: g.questionTimeLimit || quiz?.questionTimeLimit || 20,
      resultsDuration: g.resultsDuration || quiz?.resultsDuration || 6,
      countdownDuration: g.countdownDuration !== undefined ? g.countdownDuration : (quiz?.lobbyCountdown ?? 5),
      winner: winner
        ? {
            nickname: winner.nickname,
            score: winner.score || 0,
            avatarConfig: winner.avatarConfig || null
          }
        : null,
      createdAt: g.createdAt,
      endedAt: g.endedAt || null
    };
  });
}

async function buildQuizSessionReport(game, { Quiz, Player, Answer }) {
  if (!game) return null;

  const [quiz, players, answers] = await Promise.all([
    game.refId ? Quiz.findById(game.refId).lean() : null,
    Player.find({ gameId: game._id, status: { $nin: ['left', 'declined'] } })
      .populate('avatarId', 'name shape color accentColor')
      .sort({ score: -1, joinedAt: 1 })
      .lean(),
    Answer.find({ gameId: game._id }).lean()
  ]);

  const questions = quiz?.questions || [];
  const totalQuestions = questions.length;
  const totalParticipants = players.length;

  const playerMap = new Map(players.map((p) => [String(p._id), p]));

  // Aggregate per-player stats
  const answersByPlayer = new Map();
  // Aggregate per-question stats
  const answersByQuestion = new Map();

  answers.forEach((a) => {
    const pKey = String(a.playerId);
    if (!answersByPlayer.has(pKey)) answersByPlayer.set(pKey, []);
    answersByPlayer.get(pKey).push(a);

    const qIdx = Number(a.questionIndex);
    if (!answersByQuestion.has(qIdx)) answersByQuestion.set(qIdx, []);
    answersByQuestion.get(qIdx).push(a);
  });

  const participants = players.map((p, idx) => {
    const pAnswers = answersByPlayer.get(String(p._id)) || [];
    const answeredCount = pAnswers.length;
    const correctCount = pAnswers.filter((a) => a.correct).length;
    const wrongCount = Math.max(0, answeredCount - correctCount);
    const unansweredCount = Math.max(0, totalQuestions - answeredCount);
    const totalTimeMs = pAnswers.reduce((acc, a) => acc + (Number(a.timeMs) || 0), 0);
    const avgTimeMs = answeredCount > 0 ? Math.round(totalTimeMs / answeredCount) : 0;
    const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

    return {
      _id: p._id,
      rank: idx + 1,
      nickname: p.nickname,
      avatarConfig: p.avatarConfig || null,
      avatarId: p.avatarId || null,
      status: p.status,
      score: p.score || 0,
      answeredCount,
      correctCount,
      wrongCount,
      unansweredCount,
      accuracy,
      avgTimeMs,
      joinedAt: p.joinedAt
    };
  });

  const questionStats = questions.map((q, qIdx) => {
    const qAnswers = answersByQuestion.get(qIdx) || [];
    const answeredPlayerIds = new Set(qAnswers.map((a) => String(a.playerId)));

    const optionBuckets = [0, 1, 2, 3].map((optIdx) => ({
      index: optIdx,
      letter: OPTION_LETTERS[optIdx],
      text: q.options?.[optIdx] || `Option ${OPTION_LETTERS[optIdx]}`,
      isCorrect: optIdx === q.correctIndex,
      count: 0,
      percentage: 0,
      chosenBy: []
    }));

    let correctCount = 0;
    let totalTimeMs = 0;

    qAnswers.forEach((a) => {
      const p = playerMap.get(String(a.playerId));
      const nickname = p ? p.nickname : 'Unknown';
      if (a.correct) correctCount += 1;
      totalTimeMs += Number(a.timeMs) || 0;

      if (a.choice >= 0 && a.choice <= 3 && optionBuckets[a.choice]) {
        optionBuckets[a.choice].count += 1;
        optionBuckets[a.choice].chosenBy.push({
          nickname,
          points: Number(a.points) || 0,
          timeMs: Number(a.timeMs) || 0,
          correct: Boolean(a.correct)
        });
      }
    });

    const answeredCount = qAnswers.length;
    const unansweredPlayers = players
      .filter((p) => !answeredPlayerIds.has(String(p._id)))
      .map((p) => p.nickname);
    const unansweredCount = unansweredPlayers.length;

    const denom = totalParticipants > 0 ? totalParticipants : (answeredCount || 1);
    optionBuckets.forEach((b) => {
      b.percentage = totalParticipants > 0 || answeredCount > 0 ? Math.round((b.count / denom) * 100) : 0;
    });

    const avgTimeMs = answeredCount > 0 ? Math.round(totalTimeMs / answeredCount) : 0;
    const accuracyRate = totalParticipants > 0 ? Math.round((correctCount / totalParticipants) * 100) : 0;

    return {
      questionIndex: qIdx,
      questionNumber: qIdx + 1,
      text: q.text,
      correctIndex: q.correctIndex,
      correctLetter: OPTION_LETTERS[q.correctIndex] || 'A',
      timeLimit: Number(game.questionTimeLimit || quiz?.questionTimeLimit || q.timeLimit || 20),
      answeredCount,
      correctCount,
      wrongCount: Math.max(0, answeredCount - correctCount),
      unansweredCount,
      unansweredBy: unansweredPlayers,
      accuracyRate,
      avgTimeMs,
      options: optionBuckets
    };
  });

  const totalAnswersSubmitted = answers.length;
  const totalCorrectAnswers = answers.filter((a) => a.correct).length;
  const overallAccuracy = totalAnswersSubmitted > 0
    ? Math.round((totalCorrectAnswers / totalAnswersSubmitted) * 100)
    : 0;
  const avgResponseMs = totalAnswersSubmitted > 0
    ? Math.round(answers.reduce((acc, a) => acc + (Number(a.timeMs) || 0), 0) / totalAnswersSubmitted)
    : 0;
  const totalUnansweredSlots = questionStats.reduce((acc, qs) => acc + qs.unansweredCount, 0);

  return {
    session: {
      _id: game._id,
      pin: game.pin,
      type: game.type,
      status: game.status,
      quizTitle: quiz?.title || 'Untitled Quiz',
      hostName: game.hostId ? (game.hostId.username || game.hostId.name) : 'Unknown',
      createdAt: game.createdAt,
      endedAt: game.endedAt || null,
      countdownDuration: game.countdownDuration !== undefined ? game.countdownDuration : (quiz?.lobbyCountdown ?? 5),
      questionTimeLimit: game.questionTimeLimit || quiz?.questionTimeLimit || 20,
      resultsDuration: game.resultsDuration || quiz?.resultsDuration || 6,
      totalParticipants,
      totalQuestions,
      totalAnswers: totalAnswersSubmitted,
      overallAccuracy,
      avgResponseMs,
      totalUnansweredSlots
    },
    participants,
    questionStats
  };
}

module.exports = {
  buildQuizHistorySummaries,
  buildQuizSessionReport
};
