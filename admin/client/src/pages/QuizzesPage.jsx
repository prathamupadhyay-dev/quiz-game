import React, { useState, useEffect } from 'react';
import { HelpCircle, Trash2, Eye, Clock, CheckCircle2, Plus, Edit2, Timer } from 'lucide-react';
import { api } from '../api';
import Button from '../components/Button';
import Modal from '../components/Modal';
import Badge from '../components/Badge';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';

export default function QuizzesPage() {
  const [quizzes, setQuizzes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [guardrails, setGuardrails] = useState({ maxQuestionDuration: 120, maxQuestionsCount: 50 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // View modal state
  const [viewQuiz, setViewQuiz] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Create / Edit Quiz modal state
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [editingQuizId, setEditingQuizId] = useState(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizCategory, setQuizCategory] = useState('');
  const [quizLobbyCountdown, setQuizLobbyCountdown] = useState(5);
  const [quizQuestionTime, setQuizQuestionTime] = useState(20);
  const [quizResultsDuration, setQuizResultsDuration] = useState(6);
  const [questions, setQuestions] = useState([
    { text: '', options: ['', '', '', ''], correctIndex: 0 }
  ]);
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [quizFormError, setQuizFormError] = useState('');

  // Delete modal state
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchQuizzes = async () => {
    try {
      setLoading(true);
      const [data, cats, settings] = await Promise.all([
        api.getQuizzes(),
        api.getCategories().catch(() => []),
        api.getSettings().catch(() => ({}))
      ]);
      setQuizzes(data);
      setCategories(Array.isArray(cats) ? cats : []);
      if (settings && typeof settings === 'object') {
        setGuardrails({
          maxQuestionDuration: settings.maxQuestionDuration || 120,
          maxQuestionsCount: settings.maxQuestionsCount || 50
        });
      }
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to retrieve quizzes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuizzes();
  }, []);

  const openViewModal = async (id) => {
    setViewLoading(true);
    try {
      const details = await api.getQuizDetails(id);
      setViewQuiz(details);
    } catch (err) {
      alert(err.message || 'Failed to load quiz details');
    } finally {
      setViewLoading(false);
    }
  };

  const openCreateQuizModal = () => {
    setEditingQuizId(null);
    setQuizTitle('');
    setQuizCategory(categories[0]?._id || '');
    setQuizLobbyCountdown(5);
    setQuizQuestionTime(Math.min(20, guardrails.maxQuestionDuration || 120));
    setQuizResultsDuration(6);
    setQuestions([{ text: '', options: ['', '', '', ''], correctIndex: 0 }]);
    setQuizFormError('');
    setQuizModalOpen(true);
  };

  const openEditQuizModal = async (quizSummary) => {
    try {
      const details = await api.getQuizDetails(quizSummary._id);
      setEditingQuizId(details._id);
      setQuizTitle(details.title || '');
      setQuizCategory(details.categoryId?._id || details.categoryId || categories[0]?._id || '');
      setQuizLobbyCountdown(details.lobbyCountdown !== undefined ? details.lobbyCountdown : 5);
      setQuizQuestionTime(details.questionTimeLimit || details.questions?.[0]?.timeLimit || 20);
      setQuizResultsDuration(details.resultsDuration !== undefined ? details.resultsDuration : 6);
      setQuestions(
        details.questions && details.questions.length > 0
          ? details.questions.map((item) => ({
              text: item.text || '',
              options: item.options && item.options.length >= 2 ? [...item.options, '', '', '', ''].slice(0, 4) : ['', '', '', ''],
              correctIndex: item.correctIndex || 0
            }))
          : [{ text: '', options: ['', '', '', ''], correctIndex: 0 }]
      );
      setQuizFormError('');
      setQuizModalOpen(true);
    } catch (err) {
      alert(err.message || 'Failed to load quiz for editing');
    }
  };

  const handleAddQuestion = () => {
    if (questions.length >= (guardrails.maxQuestionsCount || 50)) {
      setQuizFormError(`Cannot exceed max limit of ${guardrails.maxQuestionsCount} questions.`);
      return;
    }
    setQuestions([...questions, { text: '', options: ['', '', '', ''], correctIndex: 0 }]);
  };

  const handleRemoveQuestion = (idx) => {
    if (questions.length <= 1) return;
    setQuestions(questions.filter((_, i) => i !== idx));
  };

  const handleSaveQuiz = async (e) => {
    e.preventDefault();
    setQuizFormError('');
    if (!quizTitle.trim()) {
      setQuizFormError('Quiz title is required.');
      return;
    }

    const qTime = Number(quizQuestionTime);
    if (Number.isNaN(qTime) || qTime < 5 || qTime > (guardrails.maxQuestionDuration || 120)) {
      setQuizFormError(`Question timer must be between 5s and ${guardrails.maxQuestionDuration || 120}s.`);
      return;
    }

    const resSec = Number(quizResultsDuration);
    if (Number.isNaN(resSec) || resSec < 2 || resSec > 60) {
      setQuizFormError('Results screen timer must be between 2s and 60s.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      if (!questions[i].text.trim()) {
        setQuizFormError(`Question #${i + 1} is missing text.`);
        return;
      }
      if (questions[i].options.filter((o) => o && o.trim()).length < 2) {
        setQuizFormError(`Question #${i + 1} needs at least 2 options.`);
        return;
      }
    }

    setSavingQuiz(true);
    try {
      const payload = {
        title: quizTitle.trim(),
        categoryId: quizCategory || undefined,
        lobbyCountdown: quizLobbyCountdown === '' ? 5 : Number(quizLobbyCountdown),
        questionTimeLimit: qTime,
        resultsDuration: resSec,
        questions: questions.map((q) => ({
          ...q,
          timeLimit: qTime
        }))
      };

      if (editingQuizId) {
        await api.updateQuiz(editingQuizId, payload);
      } else {
        await api.createQuiz(payload);
      }
      setQuizModalOpen(false);
      await fetchQuizzes();
    } catch (err) {
      setQuizFormError(err.message || 'Failed to save quiz');
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await api.deleteQuiz(deleteId);
      setQuizzes((prev) => prev.filter((q) => q._id !== deleteId));
      setDeleteId(null);
    } catch (err) {
      alert(err.message || 'Failed to delete quiz');
    } finally {
      setDeleting(false);
    }
  };

  // Option monochrome indicators
  const OPTION_STYLES = [
    { bg: 'bg-white/[0.06] border-white/25 text-white', letter: 'A' },
    { bg: 'bg-white/[0.06] border-white/25 text-white', letter: 'B' },
    { bg: 'bg-white/[0.06] border-white/25 text-white', letter: 'C' },
    { bg: 'bg-white/[0.06] border-white/25 text-white', letter: 'D' }
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-4xl sm:text-5xl font-black tracking-tight zync-silver-text">Quizzes</h1>

        <Button variant="primary" onClick={openCreateQuizModal} className="shrink-0">
          <Plus size={16} strokeWidth={2} />
          <span>Create Quiz</span>
        </Button>
      </div>

      {loading ? (
        <LoadingState message="Loading quizzes" />
      ) : error ? (
        <ErrorState title="Quiz loading error" message={error} onRetry={fetchQuizzes} />
      ) : quizzes.length === 0 ? (
        <EmptyState
          icon={HelpCircle}
          title="No quizzes found"
          description="Create your first quiz using the button below."
          actionLabel="Create Quiz"
          onAction={openCreateQuizModal}
        />
      ) : (
        <div className="content-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-zinc-400">
                  <th className="py-4 px-5 font-semibold">Title</th>
                  <th className="py-4 px-4 font-semibold">Category</th>
                  <th className="py-4 px-4 font-semibold">Owner</th>
                  <th className="py-4 px-4 font-semibold text-center">Questions</th>
                  <th className="py-4 px-4 font-semibold">Timing</th>
                  <th className="py-4 px-5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-separator/20">
                {quizzes.map((q) => (
                  <tr key={q._id} className="h-12 hover:bg-white/[0.02] transition-colors">
                    <td className="py-2.5 px-4 text-subheadline font-semibold text-label">
                      {q.title}
                    </td>
                    <td className="py-2.5 px-4 text-subheadline">
                      <Badge variant="neutral">{q.categoryName}</Badge>
                    </td>
                    <td className="py-2.5 px-4 text-subheadline text-label-2">{q.ownerName}</td>
                    <td className="py-2.5 px-4 text-subheadline font-rounded-num text-center text-label">
                      {q.questionCount}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono text-label-3">
                      {q.lobbyCountdown ?? 5}s / {q.questionTimeLimit ?? 20}s / {q.resultsDuration ?? 6}s
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openViewModal(q._id)}
                          className="btn-motion w-8 h-8 rounded-full flex items-center justify-center bg-surface-2 text-label-2 hover:text-label cursor-pointer"
                          title="View questions"
                        >
                          <Eye size={15} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditQuizModal(q)}
                          className="btn-motion w-8 h-8 rounded-full flex items-center justify-center bg-surface-2 text-label-2 hover:text-label cursor-pointer"
                          title="Edit quiz"
                        >
                          <Edit2 size={14} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteId(q._id)}
                          className="btn-motion w-8 h-8 rounded-full flex items-center justify-center bg-surface-2 text-label-2 hover:text-red hover:bg-red/10 cursor-pointer"
                          title="Delete quiz"
                        >
                          <Trash2 size={15} strokeWidth={1.75} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Quiz Modal */}
      <Modal
        isOpen={quizModalOpen}
        onClose={() => setQuizModalOpen(false)}
        title={editingQuizId ? 'Edit Quiz' : 'Create New Quiz'}
        maxWidth="max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" onClick={() => setQuizModalOpen(false)} disabled={savingQuiz}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveQuiz} disabled={savingQuiz}>
              {savingQuiz ? 'Saving...' : editingQuizId ? 'Update Quiz' : 'Save Quiz'}
            </Button>
          </div>
        }
      >
        <form onSubmit={handleSaveQuiz} className="space-y-5">
          {quizFormError && (
            <div className="p-3 rounded-xl bg-red/15 border border-red/30 text-xs text-red">
              {quizFormError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase text-label-3">Title</label>
              <input
                type="text"
                placeholder="e.g. Distributed Systems Quiz"
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-2 border border-separator/50 text-sm text-label focus:outline-none focus:ring-2 focus:ring-accent"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase text-label-3">Category</label>
              <select
                value={quizCategory}
                onChange={(e) => setQuizCategory(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-2 border border-separator/50 text-sm text-label focus:outline-none focus:ring-2 focus:ring-accent"
              >
                {categories.length === 0 ? (
                  <option value="">General</option>
                ) : (
                  categories.map((cat) => (
                    <option key={cat._id} value={cat._id}>
                      {cat.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Universal Quiz Timers */}
          <div className="p-4 rounded-2xl bg-accent/10 border border-accent/25 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-accent flex items-center gap-1.5">
                <Timer size={14} />
                <span>Universal Quiz Timers</span>
              </span>
              <span className="text-[11px] font-mono text-label-3">
                Applied to all {questions.length} / {guardrails.maxQuestionsCount} questions
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-label-3">Start Countdown (s)</label>
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={quizLobbyCountdown}
                  onChange={(e) => setQuizLobbyCountdown(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface border border-separator/50 text-sm font-mono text-label"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-label-3">Each Question (s)</label>
                <input
                  type="number"
                  min="5"
                  max={guardrails.maxQuestionDuration || 120}
                  value={quizQuestionTime}
                  onChange={(e) => setQuizQuestionTime(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface border border-separator/50 text-sm font-mono text-label"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-label-3">Results Screen (s)</label>
                <input
                  type="number"
                  min="2"
                  max="60"
                  value={quizResultsDuration}
                  onChange={(e) => setQuizResultsDuration(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface border border-separator/50 text-sm font-mono text-label"
                />
              </div>
            </div>
          </div>

          {/* Questions */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-label-2">
                Questions ({questions.length})
              </h3>
              <button
                type="button"
                onClick={handleAddQuestion}
                className="px-3 py-1.5 rounded-xl bg-accent/15 hover:bg-accent/25 border border-accent/30 text-accent text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} />
                <span>Add Question</span>
              </button>
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {questions.map((q, qIdx) => (
                <div key={qIdx} className="p-4 rounded-2xl bg-surface-2/50 border border-separator/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-accent">Question #{qIdx + 1}</span>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestion(qIdx)}
                        className="text-label-3 hover:text-red p-1 cursor-pointer"
                        title="Remove question"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    placeholder="Enter question text..."
                    value={q.text}
                    onChange={(e) => {
                      const updated = [...questions];
                      updated[qIdx].text = e.target.value;
                      setQuestions(updated);
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-surface border border-separator/50 text-sm text-label"
                    required
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => (
                      <div key={optIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`admin_correct_${qIdx}`}
                          checked={q.correctIndex === optIdx}
                          onChange={() => {
                            const updated = [...questions];
                            updated[qIdx].correctIndex = optIdx;
                            setQuestions(updated);
                          }}
                          className="accent-accent cursor-pointer"
                          title="Mark as correct option"
                        />
                        <input
                          type="text"
                          placeholder={`Option ${['A', 'B', 'C', 'D'][optIdx]}`}
                          value={opt}
                          onChange={(e) => {
                            const updated = [...questions];
                            updated[qIdx].options[optIdx] = e.target.value;
                            setQuestions(updated);
                          }}
                          className="flex-1 h-9 px-3 rounded-xl bg-surface border border-separator/50 text-xs text-label"
                          required={optIdx < 2}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>
      </Modal>

      {/* View Questions Modal */}
      <Modal
        isOpen={Boolean(viewQuiz)}
        onClose={() => setViewQuiz(null)}
        title={viewQuiz?.title || 'Quiz details'}
        maxWidth="max-w-2xl"
        footer={
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setViewQuiz(null)}>
              Close
            </Button>
          </div>
        }
      >
        {viewQuiz && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3 text-footnote text-label-2 pb-4 border-b border-separator/40">
              <span>Category: <strong className="text-label">{viewQuiz.categoryId?.name || 'Uncategorized'}</strong></span>
              <span>Owner: <strong className="text-label">{viewQuiz.ownerId?.name || 'Unknown'}</strong></span>
              <span>Total questions: <strong className="text-label font-rounded-num">{viewQuiz.questions?.length || 0}</strong></span>
            </div>

            <div className="space-y-4">
              {viewQuiz.questions?.map((item, idx) => (
                <div key={idx} className="p-4 rounded-field bg-surface-2/60 border border-separator/40 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="text-headline text-label font-medium">
                      <span className="text-label-3 font-rounded-num mr-2">{idx + 1}.</span>
                      {item.text}
                    </h4>
                    <span className="inline-flex items-center gap-1 text-footnote text-label-3 shrink-0">
                      <Clock size={13} strokeWidth={1.75} />
                      <span className="font-rounded-num">{item.timeLimit}s</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {item.options?.map((opt, optIdx) => {
                      const isCorrect = optIdx === item.correctIndex;
                      const style = OPTION_STYLES[optIdx] || OPTION_STYLES[0];
                      return (
                        <div
                          key={optIdx}
                          className={`p-2.5 rounded-field border text-subheadline flex items-center justify-between gap-2 ${
                            isCorrect ? `${style.bg} font-medium` : 'bg-surface border-separator/30 text-label-2'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-md bg-white/10 flex items-center justify-center text-[11px] font-bold">
                              {style.letter}
                            </span>
                            <span>{opt}</span>
                          </div>
                          {isCorrect && (
                            <CheckCircle2 size={16} strokeWidth={1.75} className="text-current shrink-0" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        title="Delete quiz"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting' : 'Confirm delete'}
            </Button>
          </div>
        }
      >
        <p className="text-subheadline text-label-2">
          Are you sure you want to delete this quiz? This action is permanent and cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
