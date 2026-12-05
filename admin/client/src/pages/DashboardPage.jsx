import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { api } from '../api';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import Badge from '../components/Badge';
import StarBorder from '../components/reactbits/StarBorder';
import ShinyText from '../components/reactbits/ShinyText';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const fetchDashboard = async () => {
    try {
      const res = await api.getDashboard();
      setData(res);
      setError(null);
    } catch (err) {
      if (!data) {
        setError(err.message || 'Failed to retrieve dashboard metrics');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
    const interval = setInterval(fetchDashboard, 1000);
    return () => clearInterval(interval);
  }, []);

  if (loading && !data) {
    return <LoadingState message="Loading dashboard" />;
  }

  if (error && !data) {
    return <ErrorState title="Dashboard error" message={error} onRetry={fetchDashboard} />;
  }

  const { counts, latestGames = [] } = data || {};
  const userRoles = counts?.usersByRole || {};

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-4xl sm:text-5xl font-black tracking-tight">
          <ShinyText text="Dashboard" speed={3} />
        </h1>
      </div>

      {/* Main Metrics (Containerless Floating Glass) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="p-6 rounded-3xl bg-white/[0.02] hover:bg-white/[0.045] backdrop-blur-md transition flex flex-col justify-between gap-3">
          <span className="text-sm font-medium text-zinc-400">Total Users</span>
          <div className="text-4xl font-black font-rounded-num">
            <ShinyText text={String(counts?.totalUsers || 0)} speed={3} />
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white/[0.02] hover:bg-white/[0.045] backdrop-blur-md transition flex flex-col justify-between gap-3">
          <span className="text-sm font-medium text-zinc-400">Online</span>
          <div className="text-4xl font-black font-rounded-num">
            <ShinyText text={String(counts?.currentlyOnline || 1)} speed={3} />
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white/[0.02] hover:bg-white/[0.045] backdrop-blur-md transition flex flex-col justify-between gap-3">
          <span className="text-sm font-medium text-zinc-400">Total Games</span>
          <div className="text-4xl font-black font-rounded-num">
            <ShinyText text={String(counts?.games || 0)} speed={3} />
          </div>
        </div>
      </div>

      {/* Users By Role */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold">
          <ShinyText text="Roles" speed={3.2} />
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {[
            { label: 'Administrators', value: userRoles.admin || 0 },
            { label: 'Creators', value: userRoles.creator || userRoles.principal || 0 },
            { label: 'Presenters', value: userRoles.presentor || userRoles.teacher || 0 },
            { label: 'Moderators', value: userRoles.moderator || 0 },
            { label: 'Users', value: userRoles.user || userRoles.student || 0 }
          ].map((role) => (
            <div key={role.label} className="p-5 rounded-3xl bg-white/[0.02] hover:bg-white/[0.045] backdrop-blur-md transition space-y-2">
              <div className="text-xs font-medium text-zinc-400">{role.label}</div>
              <div className="text-2xl font-bold font-rounded-num text-white">{role.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Games */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold">
            <ShinyText text="Recent Games" speed={3.2} />
          </h2>
          <StarBorder
            as="button"
            type="button"
            onClick={() => navigate('/games')}
            color="#E4E4E7"
            speed="3.8s"
            className="cursor-pointer active:scale-95 transition-transform"
            innerClassName="h-10 px-6 flex items-center gap-2 text-sm font-bold text-white"
          >
            <ShinyText text="View all games" speed={3} />
            <ArrowRight size={15} />
          </StarBorder>
        </div>

        {latestGames.length === 0 ? (
          <div className="p-10 text-center text-zinc-400 text-sm rounded-3xl bg-white/[0.02]">
            No games yet.
          </div>
        ) : (
          <div className="rounded-3xl bg-white/[0.02] backdrop-blur-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-xs uppercase tracking-wider text-zinc-400">
                    <th className="py-4 px-5 font-semibold">Quiz</th>
                    <th className="py-4 px-4 font-semibold">PIN</th>
                    <th className="py-4 px-4 font-semibold">Status</th>
                    <th className="py-4 px-4 font-semibold">Host</th>
                    <th className="py-4 px-4 font-semibold text-right">Players</th>
                    <th className="py-4 px-5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {latestGames.map((game) => (
                    <tr key={game._id} className="h-14 hover:bg-white/[0.03] transition-colors">
                      <td className="py-3.5 px-5 text-sm font-semibold text-white">
                        {game.quizTitle || game.refTitle || game.type}
                      </td>
                      <td className="py-3.5 px-4 text-sm font-mono font-bold text-zinc-200 tracking-wider">
                        {game.pin}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant="neutral">{game.status}</Badge>
                      </td>
                      <td className="py-3.5 px-4 text-sm text-zinc-300">{game.hostName}</td>
                      <td className="py-3.5 px-4 text-sm font-rounded-num text-right text-white font-semibold">
                        {game.playerCount}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <StarBorder
                          as="button"
                          type="button"
                          onClick={() => navigate('/games')}
                          color="#E4E4E7"
                          speed="4s"
                          className="cursor-pointer active:scale-95 transition-transform"
                          innerClassName="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-bold text-white"
                        >
                          <span>Details</span>
                          <ArrowRight size={13} />
                        </StarBorder>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
