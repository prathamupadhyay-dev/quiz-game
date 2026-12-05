import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Hyperspeed from '../components/reactbits/Hyperspeed';
import StarBorder from '../components/reactbits/StarBorder';
import ShinyText from '../components/reactbits/ShinyText';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [redirectPortal, setRedirectPortal] = useState(null);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      setErrorMessage('Please enter both username and password.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    setRedirectPortal(null);

    try {
      window.dispatchEvent(new CustomEvent('zync:warp', { detail: { duration: 750 } }));
      await login(username, password);
      navigate('/dashboard');
    } catch (err) {
      if (err.data && err.data.portalName && err.data.portalUrl) {
        setRedirectPortal({
          name: err.data.portalName,
          url: err.data.portalUrl
        });
      } else {
        setErrorMessage(err.message || 'Login failed. Please check your credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6 py-8 relative overflow-hidden select-none">
      <Hyperspeed
        isWarping={loading}
        speed={1.35}
        starCount={460}
        warpSpeed={36}
        trailColor="#E4E4E7"
      />

      <div className="w-full max-w-md relative z-10 flex flex-col items-center text-center">
        <h1 className="text-5xl sm:text-6xl font-black tracking-[0.26em] mb-9">
          <ShinyText text="ZYNC" speed={2.6} />
        </h1>

        {redirectPortal && (
          <div className="w-full mb-5 p-3.5 rounded-full bg-white/[0.06] border border-white/25 text-center space-y-2">
            <p className="text-xs text-white font-bold">
              Use the {redirectPortal.name} portal
            </p>
            <a
              href={redirectPortal.url}
              className="inline-flex items-center gap-1.5 text-xs text-white bg-transparent px-4 py-1.5 rounded-full border border-white/25 hover:border-white/50 transition"
            >
              <span>Open {redirectPortal.name}</span>
              <ExternalLink size={12} />
            </a>
          </div>
        )}

        {errorMessage && (
          <div className="w-full mb-5 px-4 py-2.5 rounded-full bg-white/[0.06] border border-white/25 text-xs sm:text-sm text-white text-center font-medium">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="w-full space-y-5">
          <div className="space-y-2 text-center">
            <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
              <ShinyText text="Username" speed={3.8} />
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              required
              autoComplete="username"
              className="w-full h-14 px-6 rounded-full bg-white/[0.03] border border-white/20 text-white placeholder-zinc-600 focus:outline-none focus:border-white/60 text-base sm:text-lg font-mono text-center transition backdrop-blur-md"
            />
          </div>

          <div className="space-y-2 text-center">
            <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
              <ShinyText text="Password" speed={3.8} />
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              autoComplete="current-password"
              className="w-full h-14 px-6 rounded-full bg-white/[0.03] border border-white/20 text-white placeholder-zinc-600 focus:outline-none focus:border-white/60 text-base sm:text-lg text-center transition backdrop-blur-md"
            />
          </div>

          <div className="pt-2">
            <StarBorder
              as="button"
              type="submit"
              disabled={loading}
              color="#E4E4E7"
              speed="3.5s"
              className="w-full cursor-pointer active:scale-95 transition-transform"
              innerClassName="h-14 px-8 flex items-center justify-center"
            >
              <div className="font-bold text-lg tracking-wide flex items-center justify-center gap-2.5 text-white">
                <ShinyText text={loading ? 'Signing in...' : 'Login'} speed={2.8} />
                <ArrowRight size={19} />
              </div>
            </StarBorder>
          </div>
        </form>
      </div>
    </div>
  );
}
