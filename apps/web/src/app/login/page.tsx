'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { OwnProfileDTO } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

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
    <div className="mx-auto max-w-md">
      <div className="card">
        <h1 className="text-xl font-semibold">Log in</h1>
        <p className="mt-1 text-sm text-[#5d5b63]">
          Sign in or reset access with a one-time code sent to your college email.
        </p>

        {step === 'email' ? (
          <form onSubmit={requestCode} className="mt-5 space-y-4">
            <div>
              <label className="label" htmlFor="login-email">College email</label>
              <input id="login-email" type="email" className="input" required placeholder="you@nitp.ac.in" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? 'Sending code…' : 'Send sign-in code'}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="mt-5 space-y-4">
            {info && <p className="rounded-lg bg-[#fdf2f4] p-2.5 text-xs text-[#a93048]">{info}</p>}
            <div>
              <label className="label" htmlFor="login-otp">6-digit code</label>
              <input
                id="login-otp"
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
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
            <button type="button" onClick={() => { setStep('email'); setError(''); }} className="btn-secondary w-full">
              Use a different email
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-[#5d5b63]">
          New here? <Link href="/signup" className="font-medium text-[#c83e59] hover:underline">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
