import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, RefreshCw } from 'lucide-react';
import { signInWithEmail, signInWithGoogle, logout, getFirebaseAuthErrorMessage } from '../../utils/firebase';
import { YieldMaxLogo } from '../YieldMaxLogo';
import { ADMIN_EMAIL } from '../../constants/admin';

interface AdminLoginProps {
  onBack: () => void;
  onSuccess: () => void;
}

export default function AdminLogin({ onBack, onSuccess }: AdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finishLogin = async (signIn: () => Promise<{ email: string | null }>) => {
    setLoading(true);
    setError(null);
    try {
      const user = await signIn();
      if (user.email !== ADMIN_EMAIL) {
        await logout();
        setError('This account is not authorized for admin access.');
        return;
      }
      onSuccess();
    } catch (err: unknown) {
      setError(getFirebaseAuthErrorMessage(err, 'Sign-in failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-100">
      <div className="min-h-full flex flex-col px-4 py-6 sm:px-6 sm:py-10">
        <button
          type="button"
          onClick={onBack}
          className="self-start mb-6 flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to site
        </button>

        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-sm">
            <div className="text-center mb-6">
              <YieldMaxLogo className="h-9 w-9 mx-auto mb-3" />
              <h1 className="text-lg font-bold text-slate-900">Admin sign in</h1>
              <p className="text-xs text-slate-500 mt-1">Operations console · {ADMIN_EMAIL}</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-4">
              {error && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!email.trim() || !password) return;
                  finishLogin(() => signInWithEmail(email.trim(), password));
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={ADMIN_EMAIL}
                    className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#A81C24]/20 focus:border-[#A81C24]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 pr-10 focus:outline-none focus:ring-2 focus:ring-[#A81C24]/20 focus:border-[#A81C24]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full text-sm font-semibold bg-[#A81C24] hover:bg-[#8f151c] text-white rounded-lg py-2.5 flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                  Sign in
                </button>
              </form>

              <div className="flex items-center gap-2 text-[10px] text-slate-400 uppercase">
                <div className="flex-1 h-px bg-slate-200" />
                or
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => finishLogin(signInWithGoogle)}
                className="w-full text-sm font-medium border border-slate-200 rounded-lg py-2.5 hover:bg-slate-50 disabled:opacity-60"
              >
                Continue with Google
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
