'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { OwnProfileDTO } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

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
    <div className="mx-auto max-w-md">
      <div className="card">
        <h1 className="text-xl font-semibold">Create your student account</h1>
        <p className="mt-1 text-sm text-[#5d5b63]">
          {step === 'form'
            ? 'Use your approved college email. Campus is assigned automatically.'
            : `Enter the 6-digit code sent to ${email}${campusLabel ? ` (${campusLabel})` : ''}.`}
        </p>

        {step === 'form' ? (
          <form onSubmit={requestCode} className="mt-5 space-y-4">
            <div>
              <label className="label" htmlFor="name">Full name</label>
              <input id="name" className="input" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="email">College email</label>
              <input id="email" type="email" className="input" required placeholder="you@nitp.ac.in" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="dob">Date of birth (18+ required)</label>
              <input id="dob" type="date" className="input" required value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
              <p className="mt-1 text-[11px] text-[#5d5b63]">
                Self-declared age check for development; verification method will be reviewed before public launch.
              </p>
            </div>
            <label className="flex items-start gap-2 text-xs text-[#4a4850]">
              <input type="checkbox" required checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} className="mt-0.5" />
              <span>I accept the <Link href="/terms" className="underline">Terms of Service</Link>.</span>
            </label>
            <label className="flex items-start gap-2 text-xs text-[#4a4850]">
              <input type="checkbox" required checked={acceptPrivacy} onChange={(e) => setAcceptPrivacy(e.target.checked)} className="mt-0.5" />
              <span>I have read the <Link href="/privacy" className="underline">Privacy Notice</Link> and consent to my data being processed to operate my account.</span>
            </label>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? 'Sending code…' : 'Send verification code'}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="mt-5 space-y-4">
            {info && <p className="rounded-lg bg-[#fdf2f4] p-2.5 text-xs text-[#a93048]">{info}</p>}
            <div>
              <label className="label" htmlFor="otp">6-digit code</label>
              <input
                id="otp"
                className="input text-center text-lg tracking-widest"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? 'Verifying…' : 'Verify & create account'}
            </button>
            <button type="button" onClick={() => { setStep('form'); setError(''); }} className="btn-secondary w-full">
              Back
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-[#5d5b63]">
          Already registered? <Link href="/login" className="font-medium text-[#c83e59] hover:underline">Log in</Link>
        </p>
      </div>
    </div>
  );
}
