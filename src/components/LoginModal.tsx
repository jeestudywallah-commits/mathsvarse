import React, { useState } from 'react';
import { LogIn, Mail, Lock, Sparkles, AlertCircle, X } from 'lucide-react';
import { signInWithEmail, signUpWithEmail } from '../lib/firebase';

interface LoginModalProps {
  onSuccess: () => void;
  onClose?: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ onSuccess, onClose }) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
      <div className="relative w-full max-w-md rounded-2xl bg-[#08162c] border border-[#38bdf8]/40 shadow-[0_24px_64px_rgba(2,8,23,0.95)] p-6 sm:p-8 space-y-6">
        {onClose && (
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 cursor-pointer transition-colors"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-[#38bdf8] to-[#2563eb] text-slate-950 shadow-[0_0_24px_rgba(56,189,248,0.5)]">
            <Sparkles className="w-7 h-7" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            {isSignUp ? 'Create MathVerse Account' : 'Sign In to MathVerse'}
          </h2>
          <p className="text-xs text-slate-300 max-w-xs mx-auto">
            Sign in to sync your vehicle garage blueprints and lap records across devices.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span className="break-all">{error}</span>
          </div>
        )}

        <form onSubmit={handleEmailSubmit} className="space-y-4">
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
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#2563eb] hover:from-[#7dd3fc] hover:to-[#38bdf8] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-[0_0_20px_rgba(56,189,248,0.35)]"
          >
            <LogIn className="w-4 h-4" />
            {isSignUp ? 'Create Account & Start' : 'Sign In with Email'}
          </button>
        </form>

        <div className="flex flex-col items-center gap-2 text-center pt-1">
          <button
            type="button"
            onClick={() => setIsSignUp(!isSignUp)}
            className="text-xs text-[#38bdf8] hover:underline cursor-pointer"
          >
            {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer pt-1"
            >
              Continue as Guest (No login needed)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
