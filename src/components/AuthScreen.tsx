import React, { useState } from 'react';
import { ChevronLeft, Loader2, Lock, Mail } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { NATIVE_OAUTH_REDIRECT, supabase } from '../services/supabase';
import { Language } from '../types';

interface AuthScreenProps {
  language: Language;
  initialMode?: 'login' | 'signup';
  loginOnly?: boolean;
  postOnboarding?: boolean;
  onBack?: () => void;
}

function formatAuthError(raw: string, isTr: boolean): string {
  if (!isTr) return raw;
  const msg = raw.toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'E-posta veya şifre hatalı.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Lütfen önce e-postanıza gelen doğrulama bağlantısına tıklayın.';
  }
  if (msg.includes('user already registered')) {
    return 'Bu e-posta adresi zaten kayıtlı. Lütfen giriş yapın.';
  }
  if (msg.includes('password should be at least')) {
    return 'Şifre en az 6 karakter olmalıdır.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Çok fazla deneme yaptınız. Lütfen biraz bekleyip tekrar deneyin.';
  }
  return raw;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  language,
  initialMode = 'login',
  loginOnly = false,
  postOnboarding = false,
  onBack,
}) => {
  const isTr = language === 'tr';
  const [mode, setMode] = useState<'login' | 'signup'>(loginOnly ? 'login' : initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: Capacitor.isNativePlatform()
              ? NATIVE_OAUTH_REDIRECT
              : window.location.origin,
          },
        });
        if (err) throw err;
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setError(
            isTr
              ? 'Bu e-posta adresi zaten kayıtlı. Lütfen "Giriş Yap" sekmesinden giriş yapın.'
              : 'This email is already registered. Please sign in instead.'
          );
          return;
        }
        if (!data.session) {
          setInfo(
            isTr
              ? 'Kayıt başarılı! E-postanıza gelen doğrulama bağlantısına tıkladıktan sonra giriş yapabilirsiniz.'
              : 'Account created! Please check your email to confirm, then sign in.'
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kimlik doğrulama hatası';
      setError(formatAuthError(msg, isTr));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!supabase) return;
    if (!email.trim()) {
      setError(
        isTr
          ? 'Şifre sıfırlamak için önce e-posta adresinizi girin.'
          : 'Enter your email address first.'
      );
      return;
    }
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: Capacitor.isNativePlatform()
          ? NATIVE_OAUTH_REDIRECT
          : window.location.origin,
      });
      if (err) throw err;
      setInfo(
        isTr
          ? 'Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.'
          : 'Password reset link sent to your email.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Şifre sıfırlama hatası';
      setError(formatAuthError(msg, isTr));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!supabase) return;
    setError('');
    setLoading(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const { data, error: err } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: NATIVE_OAUTH_REDIRECT,
            skipBrowserRedirect: true,
          },
        });
        if (err) throw err;
        if (data?.url) {
          await Browser.open({ url: data.url });
        }
        setLoading(false);
      } else {
        const { error: err } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: window.location.origin,
          },
        });
        if (err) throw err;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google giriş hatası';
      setError(formatAuthError(msg, isTr));
      setLoading(false);
    }
  };

  const isNative = Capacitor.isNativePlatform();
  return (
    <div
      className={
        isNative
          ? 'min-h-screen w-full bg-white dark:bg-[#0D0F12]'
          : 'min-h-screen w-full bg-neutral-100 dark:bg-neutral-950 flex items-center justify-center sm:p-4'
      }
    >
      <div
        className={
          isNative
            ? 'w-full min-h-screen bg-white dark:bg-[#0D0F12] text-neutral-900 dark:text-neutral-50 flex flex-col justify-between p-6'
            : 'w-full max-w-[430px] min-h-screen sm:min-h-[844px] sm:rounded-[40px] bg-white dark:bg-[#0D0F12] text-neutral-900 dark:text-neutral-50 shadow-2xl sm:border border-neutral-200 dark:border-neutral-800 flex flex-col justify-between p-6'
        }
      >
        <div style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="w-10 h-10 mb-4 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center hover:bg-neutral-200 dark:hover:bg-neutral-700 transition"
              aria-label={isTr ? 'Geri' : 'Back'}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <div className="flex items-center gap-2.5 mb-6">
            <img src="/icon.svg" alt="KiloVer" className="w-11 h-11 rounded-2xl shadow-sm" />
            <div>
              <span className="text-2xl font-extrabold tracking-tight block leading-none text-neutral-900 dark:text-white">
                Kilo<span className="text-emerald-500">Ver</span>
              </span>
              <span className="text-xs text-neutral-400">
                {isTr ? 'AI Kalori Analizi' : 'AI Calorie Analysis'}
              </span>
            </div>
          </div>

          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight mb-2">
            {mode === 'login'
              ? isTr
                ? 'Tekrar hoş geldin'
                : 'Welcome back'
              : postOnboarding
                ? isTr
                  ? 'Planını kaydetmek için hesabını oluştur'
                  : 'Create an account to save your plan'
                : isTr
                  ? 'Hesabını oluştur'
                  : 'Create your account'}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-6">
            {mode === 'signup' && postOnboarding
              ? isTr
                ? 'Az önce hazırladığın kişisel kalori ve makro planın hesabına otomatik kaydedilecek.'
                : 'Your personalized calorie and macro plan will automatically sync to your account.'
              : isTr
                ? 'Verilerin tüm cihazlarında güvenle senkronize edilsin.'
                : 'Keep your meals, macros, and weight synced across devices.'}
          </p>

          {!loginOnly && (
            <div className="grid grid-cols-2 bg-neutral-100 dark:bg-neutral-900 p-1 rounded-2xl mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfo('');
                }}
                className={`py-2.5 rounded-xl text-xs font-bold transition ${
                  mode === 'login'
                    ? 'bg-white dark:bg-neutral-800 shadow-sm'
                    : 'text-neutral-500'
                }`}
              >
                {isTr ? 'Giriş Yap' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError('');
                  setInfo('');
                }}
                className={`py-2.5 rounded-xl text-xs font-bold transition ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-neutral-800 shadow-sm'
                    : 'text-neutral-500'
                }`}
              >
                {isTr ? 'Kayıt Ol' : 'Sign Up'}
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="relative">
              <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isTr ? 'E-posta adresin' : 'Email address'}
                className="w-full pl-10 pr-4 py-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isTr ? 'Şifren (en az 6 karakter)' : 'Password (min 6 chars)'}
                className="w-full pl-10 pr-4 py-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
              />
            </div>

            {mode === 'login' && (
              <div className="flex justify-end -mt-1">
                <button
                  type="button"
                  onClick={() => void handleForgotPassword()}
                  disabled={loading}
                  className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  {isTr ? 'Şifremi unuttum?' : 'Forgot password?'}
                </button>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-semibold">
                {error}
              </div>
            )}
            {info && (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-sm flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 transition"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {mode === 'login'
                  ? isTr
                    ? 'Giriş Yap'
                    : 'Sign In'
                  : isTr
                    ? 'Kayıt Ol'
                    : 'Create Account'}
              </span>
            </button>
          </form>

          <div className="flex items-center gap-3 my-4">
            <div className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
            <span className="text-[11px] font-semibold text-neutral-400">
              {isTr ? 'veya' : 'or'}
            </span>
            <div className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full py-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 font-bold text-sm flex items-center justify-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            <span>{isTr ? 'Google ile Devam Et' : 'Continue with Google'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
