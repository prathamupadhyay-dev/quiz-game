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
    <div className="space-y-6 animate-in fade-in duration-250">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-large-title text-label">Quiz History & Games</h1>
          <p className="text-subheadline text-label-2 mt-1">
            Monitor live sessions and inspect full presenter quiz history, participants, and per-question analytics
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-label-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by quiz title, presenter, or PIN"
            className="w-full h-10 pl-9 pr-4 rounded-xl bg-surface border border-separator/40 text-sm text-label placeholder:text-label-3 focus:outline-none focus:border-accent"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-surface-2/60 p-1 rounded-xl border border-separator/30">
          {[
            { id: 'all', label: 'All Sessions' },
            { id: 'ended', label: 'Completed History' },
            { id: 'active', label: 'Live / Lobby' }
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-label-2 hover:text-label'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading && games.length === 0 ? (
        <LoadingState message="Loading quiz history" />
      ) : error && games.length === 0 ? (
        <ErrorState title="Game history error" message={error} onRetry={fetchGames} />
      ) : filteredGames.length === 0 ? (
        <EmptyState
          icon={Gamepad2}
          title="No matching sessions found"
          description="Presenter quiz sessions and completed history will appear here."
        />
      ) : (
        <div className="content-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-separator/40 text-footnote text-label-2 bg-surface-2/40">
                  <th className="py-3 px-4 font-medium">Quiz / PIN</th>
                  <th className="py-3 px-4 font-medium">Presenter</th>
                  <th className="py-3 px-4 font-medium text-center">Participants</th>
                  <th className="py-3 px-4 font-medium text-center">Questions</th>
                  <th className="py-3 px-4 font-medium text-center">Accuracy</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-separator/20">
                {filteredGames.map((g) => (
                  <tr key={g._id} className="h-12 hover:bg-white/[0.02] transition-colors">
                    <td className="py-2.5 px-4">
                      <div className="text-subheadline font-semibold text-label line-clamp-1">
                        {g.quizTitle || g.refTitle || 'Untitled Session'}
                      </div>
                      <div className="text-footnote font-rounded-num text-accent font-medium">
                        PIN {g.pin} &bull; {g.type}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-subheadline text-label-2">{g.hostName}</td>
                    <td className="py-2.5 px-4 text-subheadline font-rounded-num text-center text-label">
                      {g.participantCount ?? g.playerCount ?? 0}
                    </td>
                    <td className="py-2.5 px-4 text-subheadline font-rounded-num text-center text-label-2">
                      {g.totalQuestions || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-subheadline font-rounded-num text-center text-emerald-400 font-semibold">
                      {g.type === 'quiz' ? `${g.accuracyRate ?? 0}%` : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-subheadline">
                      <Badge
                        variant={
                          g.status === 'live' || g.status === 'question'
                            ? 'green'
                            : g.status === 'lobby'
                            ? 'blue'
                            : 'neutral'
                        }
                      >
                        {g.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-4 text-footnote text-label-3 whitespace-nowrap">
                      {new Date(g.endedAt || g.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleOpenDetail(g._id)}
                        className="gap-1.5"
                      >
                        <BarChart3 size={14} strokeWidth={1.75} />
                        <span>Report</span>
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
          <LoadingState message="Loading session report" />
        ) : gameDetail ? (
          <div className="space-y-5">
            {/* Summary Bar */}
            <div className="p-4 rounded-field bg-surface-2/60 border border-separator/40 grid grid-cols-2 sm:grid-cols-5 gap-3 text-subheadline">
              <div>
                <span className="text-footnote text-label-3 block">Presenter</span>
                <span className="font-semibold text-label">{gameDetail.game.hostName}</span>
              </div>
              <div>
                <span className="text-footnote text-label-3 block">Participants</span>
                <span className="font-bold font-rounded-num text-label">
                  {report ? report.session.totalParticipants : (gameDetail.players?.length || 0)}
                </span>
              </div>
              <div>
                <span className="text-footnote text-label-3 block">Questions</span>
                <span className="font-bold font-rounded-num text-label">
                  {report ? report.session.totalQuestions : '—'}
                </span>
              </div>
              <div>
                <span className="text-footnote text-label-3 block">Accuracy</span>
                <span className="font-bold font-rounded-num text-emerald-400">
                  {report ? `${report.session.overallAccuracy}%` : '—'}
                </span>
              </div>
              <div>
                <span className="text-footnote text-label-3 block">Unanswered Slots</span>
                <span className="font-bold font-rounded-num text-amber-400">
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
                                <td className="py-2 px-3 text-center text-subheadline font-rounded-num text-emerald-400">
                                  {p.correctCount}
                                </td>
                              )}
                              {report && (
                                <td className="py-2 px-3 text-center text-subheadline font-rounded-num text-rose-400">
                                  {p.wrongCount}
                                </td>
                              )}
                              {report && (
                                <td className="py-2 px-3 text-center text-subheadline font-rounded-num text-amber-400">
                                  {p.unansweredCount}
                                </td>
                              )}
                              {report && (
                                <td className="py-2 px-3 text-right text-subheadline font-rounded-num text-label-2">
                                  {p.accuracy}%
                                </td>
                              )}
                              <td className="py-2 px-3 text-right text-headline font-rounded-num font-bold text-accent">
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
                    className="p-4 rounded-2xl bg-surface-2/50 border border-separator/40 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-separator/30 pb-2.5">
                      <div>
                        <span className="text-[11px] font-mono font-bold uppercase text-accent">
                          Question {qs.questionNumber} &bull; Correct: {qs.correctLetter}
                        </span>
                        <h4 className="text-sm font-semibold text-label mt-0.5">{qs.text}</h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-rounded-num shrink-0">
                        <Badge variant="green">
                          Answered {qs.answeredCount}/{report.session.totalParticipants}
                        </Badge>
                        <Badge variant={qs.unansweredCount > 0 ? 'yellow' : 'neutral'}>
                          Unanswered: {qs.unansweredCount}
                        </Badge>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {qs.options.map((opt) => (
                        <div
                          key={opt.index}
                          className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                            opt.isCorrect
                              ? 'bg-emerald-500/10 border-emerald-500/40'
                              : 'bg-surface border-separator/30'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={`w-6 h-6 rounded-md flex items-center justify-center font-bold text-white shrink-0 ${
                                opt.index === 0 ? 'bg-[#FF453A]' : opt.index === 1 ? 'bg-[#0A84FF]' : opt.index === 2 ? 'bg-[#FF9F0A]' : 'bg-[#30D158]'
                              }`}>
                                {opt.letter}
                              </span>
                              <span className="font-semibold text-label truncate">{opt.text}</span>
                              {opt.isCorrect && <Check size={13} className="text-emerald-400 shrink-0 stroke-[3]" />}
                            </div>
                            <span className="font-rounded-num font-bold text-label-2 shrink-0">
                              {opt.count} ({opt.percentage}%)
                            </span>
                          </div>

                          {opt.chosenBy.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {opt.chosenBy.map((u, i) => (
                                <span
                                  key={i}
                                  className="px-2 py-0.5 rounded-full bg-surface-2 text-[11px] text-label-2 border border-separator/30"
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
                      <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2 flex flex-wrap items-center gap-1.5">
                        <span className="font-bold">Unanswered ({qs.unansweredBy.length}):</span>
                        {qs.unansweredBy.map((name, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-full bg-black/30 text-amber-200">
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
