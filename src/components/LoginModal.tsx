import React, { useState } from 'react';
import { LogIn, Mail, Lock, Sparkles, AlertCircle } from 'lucide-react';
import { signInWithGoogle, signInWithEmail, signUpWithEmail } from '../lib/firebase';

interface LoginModalProps {
  onSuccess: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ onSuccess }) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGoogle = async () => {
    try {
      setError(null);
      setLoading(true);
      await signInWithGoogle();
      onSuccess();
    } catch (err: any) {
      if (err?.code === 'auth/cancelled-popup-request' || err?.code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed or cancelled. Please try again.');
      } else {
        setError(err?.message || 'Google sign-in failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }
    try {
      setError(null);
      setLoading(true);
      if (isSignUp) {
        await signUpWithEmail(email.trim(), password);
      } else {
        await signInWithEmail(email.trim(), password);
      }
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Authentication failed. Check credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#020817]/90 backdrop-blur-md select-none">
      <div className="w-full max-w-md rounded-2xl bg-[#08162c] border border-[#38bdf8]/40 shadow-[0_24px_64px_rgba(2,8,23,0.95)] p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-[#38bdf8] to-[#2563eb] text-slate-950 shadow-[0_0_24px_rgba(56,189,248,0.5)]">
            <Sparkles className="w-7 h-7" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            {isSignUp ? 'Create MathVerse Account' : 'Sign In to MathVerse'}
          </h2>
          <p className="text-xs text-slate-300 max-w-xs mx-auto">
            Authentication is required to unlock CBSE Worlds, 3D Creator Studio, Math Car Join, and Multiplayer Racing.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span className="break-all">{error}</span>
          </div>
        )}

        <div className="space-y-3">
          <button
            onClick={handleGoogle}
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs flex items-center justify-center gap-2.5 shadow-md cursor-pointer disabled:opacity-50 transition-all"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.13 0-5.78-2.11-6.73-4.96H1.15v3.14C3.11 21.32 7.21 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.24c-.25-.72-.38-1.5-.38-2.24s.13-1.52.38-2.24V6.62H1.15C.42 8.1 0 9.99 0 12s.42 3.9 1.15 5.38l4.12-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.21 0 3.11 2.68 1.15 6.62l4.12 3.14c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            Continue with Google
          </button>

          <div className="flex items-center gap-3 my-2">
            <div className="flex-1 h-px bg-[#1d3f6e]" />
            <span className="text-[10px] uppercase font-bold text-slate-400">or mail</span>
            <div className="flex-1 h-px bg-[#1d3f6e]" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3">
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#050d1f] border border-[#1d3f6e] text-xs text-white focus:outline-none focus:border-[#38bdf8]"
              />
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (6+ characters)"
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#050d1f] border border-[#1d3f6e] text-xs text-white focus:outline-none focus:border-[#38bdf8]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#2563eb] hover:from-[#7dd3fc] hover:to-[#38bdf8] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-[0_0_20px_rgba(56,189,248,0.35)]"
            >
              <LogIn className="w-4 h-4" />
              {isSignUp ? 'Create Account & Start' : 'Sign In'}
            </button>
          </form>
        </div>

        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => setIsSignUp(!isSignUp)}
            className="text-xs text-[#38bdf8] hover:underline cursor-pointer"
          >
            {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
          </button>
        </div>
      </div>
    </div>
  );
};
