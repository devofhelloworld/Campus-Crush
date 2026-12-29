'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { OTP_MAX_ATTEMPTS, OTP_TTL_MINUTES, type OwnProfileDTO } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  InfoIcon,
  LockIcon,
  MutualMark,
  ShieldIcon,
} from '@/components/Icons';

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();

  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const res = await api<{ message: string }>('/api/auth/login/request-code', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setInfo(res.message);
      setStep('otp');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send sign-in code.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api<{ user: OwnProfileDTO }>('/api/auth/verify-code', {
        method: 'POST',
        body: JSON.stringify({ email, purpose: 'LOGIN', code }),
      });
      setUser(res.user);
      router.push('/home');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not verify code.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl items-stretch gap-6 py-4 sm:py-10 lg:grid-cols-[0.95fr_1.05fr]">
      {/* Desktop Editorial Side Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden rounded-3xl border border-[#2a2825] bg-[#171614] p-8 text-white shadow-[0_24px_56px_-28px_rgba(23,22,20,0.5)] lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-[#14533c]/40 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#b82f52]/20 blur-3xl"
        />
        <svg
          viewBox="0 0 280 220"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute right-2 bottom-2 w-60 opacity-[0.09]"
        >
          <circle cx="105" cy="115" r="76" stroke="white" strokeWidth="1.5" />
          <circle cx="185" cy="115" r="76" stroke="#6dd3a6" strokeWidth="1.5" />
          <path d="M145 50.6a76 76 0 0 1 0 128.8 76 76 0 0 1 0-128.8Z" fill="#6dd3a6" fillOpacity="0.25" />
        </svg>

        <div className="relative space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#d5dce0]">
            <LockIcon className="h-3.5 w-3.5 text-[#6dd3a6]" />
            <span>Password-free access</span>
          </span>

          <h2 className="text-3xl font-bold leading-[1.08] tracking-[-0.03em]">
            Back to your quiet corner of campus.
          </h2>

          <p className="text-sm leading-relaxed text-[#bdb7ac]">
            No passwords to leak or reset. Every sign-in uses a fresh 6-digit code sent directly to
            your verified college email.
          </p>
        </div>

        <div className="relative space-y-3 border-t border-white/12 pt-5">
          {[
            `Codes expire in ${OTP_TTL_MINUTES} minutes (max ${OTP_MAX_ATTEMPTS} tries)`,
            'Stored strictly hashed — never plain text',
            'Your friend layers, anon chats & crush vault stay synced',
          ].map((line) => (
            <div key={line} className="flex items-start gap-2.5 text-xs text-[#d5d0c7]">
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#14533c] text-[#6dd3a6]">
                <CheckIcon className="h-2.5 w-2.5" />
              </span>
              <span>{line}</span>
            </div>
          ))}
        </div>
      </aside>

      {/* Form Card */}
      <div className="animate-rise card flex flex-col justify-between space-y-6 p-6 sm:p-8 lg:p-10">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <MutualMark className="h-6 w-8" />
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-[#6e6a61]">
              <span className={step === 'email' ? 'font-semibold text-[#14533c]' : 'text-[#14533c]'}>
                01 Email
              </span>
              <span>/</span>
              <span className={step === 'otp' ? 'font-semibold text-[#14533c]' : ''}>02 Code</span>
            </div>
          </div>

          {/* Step progress hairline */}
          <div className="h-1 w-full overflow-hidden rounded-full bg-[#ece8e0]" aria-hidden="true">
            <div
              className={`h-full rounded-full bg-[#14533c] transition-all duration-300 ${
                step === 'email' ? 'w-1/2' : 'w-full'
              }`}
            />
          </div>

          <div className="pt-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#171614] sm:text-3xl">
              {step === 'email' ? 'Welcome back' : 'Check your inbox'}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#6e6a61]">
              {step === 'email'
                ? 'Enter your approved college email to receive a one-time sign-in code.'
                : `Enter the 6-digit code sent to ${email}.`}
            </p>
          </div>

          {step === 'email' ? (
            <form onSubmit={requestCode} className="space-y-4 pt-2">
              <div>
                <label className="label" htmlFor="login-email">College email</label>
                <input
                  id="login-email"
                  type="email"
                  className="input py-3"
                  required
                  autoComplete="email"
                  placeholder="you@nitp.ac.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {error && <p className="alert-error">{error}</p>}
              <button type="submit" disabled={busy} className="btn-primary w-full py-3">
                <span>{busy ? 'Sending code…' : 'Send sign-in code'}</span>
                {!busy && <ArrowRightIcon className="h-4 w-4" />}
              </button>
            </form>
          ) : (
            <form onSubmit={verifyCode} className="space-y-4 pt-2">
              {info && (
                <p className="alert-success">
                  <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{info}</span>
                </p>
              )}
              <div>
                <label className="label" htmlFor="login-otp">6-digit verification code</label>
                <input
                  id="login-otp"
                  className="input py-3 text-center font-mono text-2xl font-semibold tracking-[0.45em]"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  placeholder="••••••"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                />
              </div>
              {error && <p className="alert-error">{error}</p>}
              <button type="submit" disabled={busy || code.length !== 6} className="btn-pine w-full py-3">
                {busy ? 'Signing in…' : 'Verify & sign in'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setCode('');
                  setError('');
                }}
                className="btn-secondary w-full"
              >
                <ArrowLeftIcon className="h-4 w-4" />
                <span>Use a different email</span>
              </button>
            </form>
          )}
        </div>

        <div className="space-y-3 border-t border-[#ece8e0] pt-4">
          <p className="flex items-center justify-center gap-1.5 font-mono text-[10px] text-[#6e6a61]">
            <ShieldIcon className="h-3.5 w-3.5 text-[#14533c]" />
            <span>Codes expire in {OTP_TTL_MINUTES} minutes and are stored hashed</span>
          </p>
          <p className="text-center text-xs text-[#6e6a61]">
            New to Mutual?{' '}
            <Link href="/signup" className="font-semibold text-[#14533c] hover:underline">
              Create your student account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
