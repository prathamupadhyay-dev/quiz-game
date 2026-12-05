import React, { useState, useEffect } from 'react';
import { Gamepad2, Eye, Trophy, Users, HelpCircle, Check, BarChart3, Search } from 'lucide-react';
import { api } from '../api';
import Button from '../components/Button';
import Modal from '../components/Modal';
import Badge from '../components/Badge';
import AvatarSvg from '../components/AvatarSvg';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';

export default function GamesPage() {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'ended' | 'active'

  // Selected game detail state
  const [selectedGameId, setSelectedGameId] = useState(null);
  const [gameDetail, setGameDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [modalTab, setModalTab] = useState('participants'); // 'participants' | 'questions'

  const fetchGames = async () => {
    try {
      const data = await api.getGames();
      setGames(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      if (games.length === 0) {
        setError(err.message || 'Failed to load games');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchDetail = async (id) => {
    try {
      setDetailLoading(true);
      const detail = await api.getGameDetails(id);
      setGameDetail(detail);
    } catch (err) {
      alert(err.message || 'Failed to load game details');
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    fetchGames();
    const interval = setInterval(() => {
      fetchGames();
      if (selectedGameId) {
        api.getGameDetails(selectedGameId).then((res) => setGameDetail(res)).catch(() => {});
      }
    }, 2500);
    return () => clearInterval(interval);
  }, [selectedGameId]);

  const handleOpenDetail = (id) => {
    setSelectedGameId(id);
    setModalTab('participants');
    fetchDetail(id);
  };

  const handleCloseDetail = () => {
    setSelectedGameId(null);
    setGameDetail(null);
  };

  const filteredGames = games.filter((g) => {
    if (statusFilter === 'ended' && g.status !== 'ended') return false;
    if (statusFilter === 'active' && g.status === 'ended') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchTitle = (g.quizTitle || g.refTitle || '').toLowerCase().includes(q);
      const matchHost = (g.hostName || '').toLowerCase().includes(q);
      const matchPin = String(g.pin || '').toLowerCase().includes(q);
      return matchTitle || matchHost || matchPin;
    }
    return true;
  });

  const report = gameDetail?.report || null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-4xl sm:text-5xl font-black tracking-tight zync-silver-text">Games</h1>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search quiz, presenter, or PIN"
            className="w-full h-11 pl-10 pr-4 rounded-full bg-white/[0.04] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/50"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-white/[0.03] p-1 rounded-full border border-white/15">
          {[
            { id: 'all', label: 'All' },
            { id: 'ended', label: 'Completed' },
            { id: 'active', label: 'Live' }
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-white text-black'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading && games.length === 0 ? (
        <LoadingState message="Loading games" />
      ) : error && games.length === 0 ? (
        <ErrorState title="Game history error" message={error} onRetry={fetchGames} />
      ) : filteredGames.length === 0 ? (
        <EmptyState
          icon={Gamepad2}
          title="No sessions found"
          description="Presenter quiz sessions will appear here."
        />
      ) : (
        <div className="rounded-3xl bg-white/[0.02] backdrop-blur-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-zinc-400">
                  <th className="py-4 px-5 font-semibold">Quiz / PIN</th>
                  <th className="py-4 px-4 font-semibold">Presenter</th>
                  <th className="py-4 px-4 font-semibold text-center">Participants</th>
                  <th className="py-4 px-4 font-semibold text-center">Questions</th>
                  <th className="py-4 px-4 font-semibold text-center">Accuracy</th>
                  <th className="py-4 px-4 font-semibold">Status</th>
                  <th className="py-4 px-4 font-semibold">Date</th>
                  <th className="py-4 px-5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filteredGames.map((g) => (
                  <tr key={g._id} className="h-14 hover:bg-white/[0.03] transition-colors">
                    <td className="py-3 px-5">
                      <div className="text-sm font-semibold text-white line-clamp-1">
                        {g.quizTitle || g.refTitle || 'Untitled'}
                      </div>
                      <div className="text-xs font-mono text-neutral-400">
                        PIN {g.pin}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-neutral-300">{g.hostName}</td>
                    <td className="py-3 px-4 text-sm font-rounded-num text-center text-white">
                      {g.participantCount ?? g.playerCount ?? 0}
                    </td>
                    <td className="py-3 px-4 text-sm font-rounded-num text-center text-neutral-300">
                      {g.totalQuestions || '—'}
                    </td>
                    <td className="py-3 px-4 text-sm font-rounded-num text-center text-white font-semibold">
                      {g.type === 'quiz' ? `${g.accuracyRate ?? 0}%` : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="neutral">{g.status}</Badge>
                    </td>
                    <td className="py-3 px-4 text-xs text-neutral-400 whitespace-nowrap">
                      {new Date(g.endedAt || g.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleOpenDetail(g._id)}
                      >
                        <span>Details</span>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full Quiz History & Session Details Modal */}
      <Modal
        isOpen={Boolean(selectedGameId)}
        onClose={handleCloseDetail}
        title={`${gameDetail?.game?.refTitle || report?.session?.quizTitle || 'Session'} (PIN ${gameDetail?.game?.pin || ''})`}
        maxWidth="max-w-4xl"
        footer={
          <div className="flex justify-end">
            <Button variant="secondary" onClick={handleCloseDetail}>
              Close
            </Button>
          </div>
        }
      >
        {detailLoading && !gameDetail ? (
          <LoadingState message="Loading session details" />
        ) : gameDetail ? (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/15 grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm">
              <div>
                <span className="text-xs text-neutral-400 block">Presenter</span>
                <span className="font-semibold text-white">{gameDetail.game.hostName}</span>
              </div>
              <div>
                <span className="text-xs text-neutral-400 block">Participants</span>
                <span className="font-bold font-rounded-num text-white">
                  {report ? report.session.totalParticipants : (gameDetail.players?.length || 0)}
                </span>
              </div>
              <div>
                <span className="text-xs text-neutral-400 block">Questions</span>
                <span className="font-bold font-rounded-num text-white">
                  {report ? report.session.totalQuestions : '—'}
                </span>
              </div>
              <div>
                <span className="text-xs text-neutral-400 block">Accuracy</span>
                <span className="font-bold font-rounded-num text-white">
                  {report ? `${report.session.overallAccuracy}%` : '—'}
                </span>
              </div>
              <div>
                <span className="text-footnote text-label-3 block">Unanswered Slots</span>
                <span className="font-bold font-rounded-num text-white">
                  {report ? report.session.totalUnansweredSlots : '—'}
                </span>
              </div>
            </div>

            {report && (
              <div className="flex items-center gap-2 border-b border-separator/30 pb-3">
                <button
                  type="button"
                  onClick={() => setModalTab('participants')}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                    modalTab === 'participants'
                      ? 'bg-accent text-white'
                      : 'bg-surface-2/60 text-label-2 hover:text-label'
                  }`}
                >
                  <Trophy size={14} />
                  <span>Participants & Final Results ({report.participants.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab('questions')}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                    modalTab === 'questions'
                      ? 'bg-accent text-white'
                      : 'bg-surface-2/60 text-label-2 hover:text-label'
                  }`}
                >
                  <HelpCircle size={14} />
                  <span>Per-Question Breakdown ({report.questionStats.length})</span>
                </button>
              </div>
            )}

            {/* Tab 1: Participants & Final Results */}
            {(!report || modalTab === 'participants') && (
              <div>
                {(() => {
                  const list = report ? report.participants : (gameDetail.players || []);
                  if (list.length === 0) {
                    return (
                      <div className="p-8 text-center bg-surface-2/30 rounded-field border border-separator/30 text-label-2 text-subheadline">
                        No students joined this session.
                      </div>
                    );
                  }
                  return (
                    <div className="overflow-x-auto rounded-field border border-separator/40 bg-surface">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-separator/30 text-footnote text-label-3 bg-surface-2/50">
                            <th className="py-2.5 px-3 font-medium w-12 text-center">Rank</th>
                            <th className="py-2.5 px-3 font-medium">Participant</th>
                            {report && <th className="py-2.5 px-3 font-medium text-center">Correct</th>}
                            {report && <th className="py-2.5 px-3 font-medium text-center">Wrong</th>}
                            {report && <th className="py-2.5 px-3 font-medium text-center">Unanswered</th>}
                            {report && <th className="py-2.5 px-3 font-medium text-right">Accuracy</th>}
                            <th className="py-2.5 px-3 font-medium text-right">Score</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-separator/20">
                          {list.map((p, idx) => (
                            <tr key={p._id} className="h-11 hover:bg-white/[0.02]">
                              <td className="py-2 px-3 text-center text-subheadline font-rounded-num font-semibold text-label-2">
                                {p.rank || idx + 1}
                              </td>
                              <td className="py-2 px-3 text-subheadline font-medium text-label">
                                <div className="flex items-center gap-2.5">
                                  {p.avatarId ? (
                                    <AvatarSvg
                                      shape={p.avatarId.shape}
                                      color={p.avatarId.color}
                                      accentColor={p.avatarId.accentColor}
                                      size={24}
                                    />
                                  ) : (
                                    <div className="w-6 h-6 rounded-full bg-surface-2" />
                                  )}
                                  <span>{p.nickname}</span>
                                </div>
                              </td>
                              {report && (
                                <td className="py-2 px-3 text-center text-sm font-rounded-num text-white">
                                  {p.correctCount}
                                </td>
                              )}
                              {report && (
                                <td className="py-2 px-3 text-center text-sm font-rounded-num text-neutral-400">
                                  {p.wrongCount}
                                </td>
                              )}
                              {report && (
                                <td className="py-2 px-3 text-center text-sm font-rounded-num text-neutral-400">
                                  {p.unansweredCount}
                                </td>
                              )}
                              {report && (
                                <td className="py-2 px-3 text-right text-sm font-rounded-num text-neutral-300">
                                  {p.accuracy}%
                                </td>
                              )}
                              <td className="py-2 px-3 text-right text-sm font-rounded-num font-bold text-white">
                                {p.score} pts
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Tab 2: Per-Question Stats & Option Choices */}
            {report && modalTab === 'questions' && (
              <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
                {report.questionStats.map((qs) => (
                  <div
                    key={qs.questionIndex}
                    className="p-4 rounded-2xl bg-white/[0.03] border border-white/15 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                      <div>
                        <span className="text-[11px] font-mono font-bold uppercase text-neutral-400">
                          Question {qs.questionNumber} &bull; Correct: {qs.correctLetter}
                        </span>
                        <h4 className="text-sm font-semibold text-white mt-0.5">{qs.text}</h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-rounded-num shrink-0">
                        <Badge variant="neutral">
                          Answered {qs.answeredCount}/{report.session.totalParticipants}
                        </Badge>
                        <Badge variant="neutral">
                          Unanswered: {qs.unansweredCount}
                        </Badge>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {qs.options.map((opt) => (
                        <div
                          key={opt.index}
                          className={`p-3 rounded-2xl border text-xs space-y-1.5 ${
                            opt.isCorrect
                              ? 'bg-white/[0.12] border-white/45'
                              : 'bg-white/[0.02] border-white/10'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                                  opt.isCorrect ? 'bg-white text-black' : 'border border-white/25 text-white'
                                }`}
                              >
                                {opt.letter}
                              </span>
                              <span className="font-semibold text-white truncate">{opt.text}</span>
                            </div>
                            <span className="font-rounded-num font-bold text-neutral-300 shrink-0">
                              {opt.count} ({opt.percentage}%)
                            </span>
                          </div>

                          {opt.chosenBy.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {opt.chosenBy.map((u, i) => (
                                <span
                                  key={i}
                                  className="px-2 py-0.5 rounded-full bg-white/[0.06] text-[11px] text-neutral-300 border border-white/10"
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
                      <div className="text-xs text-neutral-300 bg-white/[0.04] border border-white/15 rounded-2xl px-3 py-2 flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-white">Unanswered ({qs.unansweredBy.length}):</span>
                        {qs.unansweredBy.map((name, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-full bg-white/10 text-neutral-200">
                            {name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
