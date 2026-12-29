'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MINIMUM_AGE_YEARS,
  OTP_TTL_MINUTES,
  type OwnProfileDTO,
} from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  InfoIcon,
  MutualMark,
  ShieldIcon,
} from '@/components/Icons';

export default function SignupPage() {
  const router = useRouter();
  const { setUser } = useAuth();

  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [code, setCode] = useState('');
  const [campusLabel, setCampusLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const res = await api<{ message: string; campus: { name: string } }>('/api/auth/signup/request-code', {
        method: 'POST',
        body: JSON.stringify({ email, name, dateOfBirth, acceptTerms, acceptPrivacy }),
      });
      setCampusLabel(res.campus.name);
      setInfo(res.message);
      setStep('otp');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send verification code.');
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
        body: JSON.stringify({ email, purpose: 'SIGNUP', code }),
      });
      setUser(res.user);
      router.push('/home');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl items-stretch gap-6 py-4 sm:py-8 lg:grid-cols-[0.9fr_1.1fr]">
      {/* Desktop Editorial Privacy-First Preview Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden rounded-3xl border border-[#c3ddd0] bg-gradient-to-br from-[#e8f2ec] via-[#f2f7f4] to-[#e1eee7] p-8 text-[#114230] lg:flex">
        <svg
          viewBox="0 0 280 280"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -bottom-10 w-72 opacity-45"
        >
          <path
            d="M36 270V120C36 62.6 82.6 16 140 16C197.4 16 244 62.6 244 120V270"
            stroke="#14533c"
            strokeOpacity="0.22"
            strokeWidth="1.5"
            strokeDasharray="5 5"
          />
          <circle cx="115" cy="145" r="70" stroke="#14533c" strokeOpacity="0.2" strokeWidth="1.5" />
          <circle cx="165" cy="145" r="70" stroke="#14533c" strokeOpacity="0.14" strokeWidth="1.5" />
        </svg>

        <div className="relative space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#c3ddd0] bg-white/80 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#14533c]">
            <ShieldIcon className="h-3.5 w-3.5" />
            <span>Verified {MINIMUM_AGE_YEARS}+ campus</span>
          </span>

          <h2 className="text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-[#171614]">
            Start locked down. Share only what feels right.
          </h2>

          {/* Mini live preview of default new profile */}
          <div className="rounded-2xl border border-[#c3ddd0] bg-white/95 p-4 shadow-[0_14px_34px_-18px_rgba(20,83,60,0.28)]">
            <div className="flex items-center gap-3 border-b border-[#ece8e0] pb-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#c3ddd0] bg-[#e8f2ec] font-display text-xs font-bold text-[#14533c]">
                {name.trim()
                  ? name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase())
                      .join('')
                  : 'YO'}
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-[#171614]">
                  {name.trim() || 'Your Name'}
                </p>
                <p className="font-mono text-[10px] text-[#6e6a61]">Default new profile</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px]">
              <span className="flex items-center justify-between rounded-lg bg-[#e8f2ec]/70 px-2.5 py-1.5 font-medium text-[#114230]">
                Name <EyeIcon className="h-3 w-3" />
              </span>
              <span className="flex items-center justify-between rounded-lg bg-[#f5f3ee] px-2.5 py-1.5 text-[#8a8378]">
                Phone <EyeOffIcon className="h-3 w-3" />
              </span>
              <span className="flex items-center justify-between rounded-lg bg-[#f5f3ee] px-2.5 py-1.5 text-[#8a8378]">
                Bio <EyeOffIcon className="h-3 w-3" />
              </span>
              <span className="flex items-center justify-between rounded-lg bg-[#f5f3ee] px-2.5 py-1.5 text-[#8a8378]">
                Socials <EyeOffIcon className="h-3 w-3" />
              </span>
            </div>
          </div>
        </div>

        <div className="relative space-y-2.5 pt-6 text-xs text-[#2d4a3d]">
          {[
            'Campus assigned automatically from your college domain',
            `Password-free ${OTP_TTL_MINUTES}-minute OTP login`,
            'Delete your account & data anytime from Profile',
          ].map((item) => (
            <div key={item} className="flex items-start gap-2">
              <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14533c]" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </aside>

      {/* Signup Card */}
      <div className="animate-rise card space-y-6 p-6 sm:p-8">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <MutualMark className="h-6 w-8" />
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-[#6e6a61]">
              <span className={step === 'form' ? 'font-semibold text-[#14533c]' : 'text-[#14533c]'}>
                01 Details
              </span>
              <span>/</span>
              <span className={step === 'otp' ? 'font-semibold text-[#14533c]' : ''}>02 Verify</span>
            </div>
          </div>

          <div className="h-1 w-full overflow-hidden rounded-full bg-[#ece8e0]" aria-hidden="true">
            <div
              className={`h-full rounded-full bg-[#14533c] transition-all duration-300 ${
                step === 'form' ? 'w-1/2' : 'w-full'
              }`}
            />
          </div>

          <div className="pt-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#171614] sm:text-3xl">
              {step === 'form' ? 'Join your campus' : 'Verify your email'}
            </h1>
            <p className="mt-1 text-sm text-[#6e6a61]">
              {step === 'form'
                ? 'Use your approved college email. Campus is assigned automatically.'
                : `Enter the 6-digit code sent to ${email}${campusLabel ? ` (${campusLabel})` : ''}.`}
            </p>
          </div>
        </div>

        {step === 'form' ? (
          <form onSubmit={requestCode} className="space-y-4">
            <div>
              <label className="label" htmlFor="name">Full name</label>
              <input
                id="name"
                className="input"
                required
                minLength={2}
                maxLength={80}
                placeholder="Your display name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="email">College email</label>
              <input
                id="email"
                type="email"
                className="input"
                required
                placeholder="you@nitp.ac.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="dob">Date of birth ({MINIMUM_AGE_YEARS}+ required)</label>
              <input
                id="dob"
                type="date"
                className="input"
                required
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#6e6a61]">
                Self-declared age check for development; verification method will be reviewed before
                public launch.
              </p>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-[#ece8e0] bg-[#f9f8f5] p-3.5">
              <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[#4a4741]">
                <input
                  type="checkbox"
                  required
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#cbc4b8] accent-[#14533c]"
                />
                <span>
                  I accept the{' '}
                  <Link href="/terms" className="font-medium text-[#171614] underline underline-offset-2">
                    Terms of Service
                  </Link>
                  .
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[#4a4741]">
                <input
                  type="checkbox"
                  required
                  checked={acceptPrivacy}
                  onChange={(e) => setAcceptPrivacy(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#cbc4b8] accent-[#14533c]"
                />
                <span>
                  I have read the{' '}
                  <Link href="/privacy" className="font-medium text-[#171614] underline underline-offset-2">
                    Privacy Notice
                  </Link>{' '}
                  and consent to my data being processed to operate my account.
                </span>
              </label>
            </div>

            {error && <p className="alert-error">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full py-3">
              <span>{busy ? 'Sending code…' : 'Send verification code'}</span>
              {!busy && <ArrowRightIcon className="h-4 w-4" />}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="space-y-4">
            {info && (
              <p className="alert-success">
                <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{info}</span>
              </p>
            )}
            <div>
              <label className="label" htmlFor="otp">6-digit code</label>
              <input
                id="otp"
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
              {busy ? 'Verifying…' : 'Verify & create account'}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('form');
                setCode('');
                setError('');
              }}
              className="btn-secondary w-full"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              <span>Back to details</span>
            </button>
          </form>
        )}

        <div className="space-y-3 border-t border-[#ece8e0] pt-4">
          <p className="flex items-center justify-center gap-1.5 font-mono text-[10px] text-[#6e6a61]">
            <ShieldIcon className="h-3.5 w-3.5 text-[#14533c]" />
            <span>Only your name is public by default</span>
          </p>
          <p className="text-center text-xs text-[#6e6a61]">
            Already registered?{' '}
            <Link href="/login" className="font-semibold text-[#14533c] hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
