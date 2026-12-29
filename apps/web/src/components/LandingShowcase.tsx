'use client';

import { useState } from 'react';
import {
  ANON_CHAT_RETENTION_DAYS,
  CRUSH_CHANGES_PER_DAY,
  MAX_CRUSHES,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MINUTES,
  SHARING_PRESET_FIELDS,
  URGENT_REPORT_SLA_HOURS,
  type ProfileFieldName,
  type SharingPreset,
} from '@campus-crush/shared';
import {
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MaskIcon,
  RoseIcon,
  ShieldIcon,
} from './Icons';

const FIELD_META: { key: ProfileFieldName; label: string; sample: string }[] = [
  { key: 'photoUrl', label: 'Photo', sample: 'Portrait' },
  { key: 'branch', label: 'Branch', sample: 'CSE' },
  { key: 'year', label: 'Year', sample: '3rd yr' },
  { key: 'interests', label: 'Interests', sample: 'Chess, Indie' },
  { key: 'bio', label: 'Bio', sample: 'Coffee & late labs' },
  { key: 'phone', label: 'Phone', sample: '+91 ••••• 4821' },
  { key: 'socialLinks', label: 'Socials', sample: '@ananya.r' },
  { key: 'gender', label: 'Gender', sample: 'Woman' },
];

const PRESET_INFO: {
  id: SharingPreset;
  label: string;
  desc: string;
  activeClass: string;
}[] = [
  {
    id: 'ACQUAINTANCE',
    label: 'Acquaintance',
    desc: 'Name & campus only',
    activeClass: 'border-[#171614] bg-[#171614] text-white',
  },
  {
    id: 'FRIEND',
    label: 'Friend',
    desc: 'Campus life & bio',
    activeClass: 'border-[#1f4259] bg-[#1f4259] text-white',
  },
  {
    id: 'CLOSE_FRIEND',
    label: 'Close friend',
    desc: 'Full profile unlocked',
    activeClass: 'border-[#14533c] bg-[#14533c] text-white',
  },
];

function detectPreset(fields: ProfileFieldName[]): SharingPreset | 'CUSTOM' {
  const sorted = [...fields].sort().join(',');
  for (const preset of ['ACQUAINTANCE', 'FRIEND', 'CLOSE_FRIEND'] as const) {
    if ([...SHARING_PRESET_FIELDS[preset]].sort().join(',') === sorted) {
      return preset;
    }
  }
  return 'CUSTOM';
}

export function PrivacyLayerDemo() {
  const [visible, setVisible] = useState<ProfileFieldName[]>([...SHARING_PRESET_FIELDS.FRIEND]);
  const activePreset = detectPreset(visible);

  function applyPreset(preset: SharingPreset) {
    setVisible([...SHARING_PRESET_FIELDS[preset]]);
  }

  function toggleField(field: ProfileFieldName) {
    setVisible((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  }

  const badgeStyles: Record<SharingPreset | 'CUSTOM', string> = {
    ACQUAINTANCE: 'border-[#e2ddd4] bg-[#f5f3ee] text-[#4a4741]',
    FRIEND: 'border-[#c3d3df] bg-[#e6ecf0] text-[#1f4259]',
    CLOSE_FRIEND: 'border-[#c3ddd0] bg-[#e8f2ec] text-[#14533c]',
    CUSTOM: 'border-[#e2d2ba] bg-[#f2ebe0] text-[#6d4512]',
  };

  return (
    <div className="rounded-3xl border border-[#e2ddd4] bg-white p-5 shadow-[0_18px_48px_-24px_rgba(23,22,20,0.18)] sm:p-6">
      {/* Header simulating real friend card */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ece8e0] pb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#c3ddd0] bg-[#e8f2ec] font-display text-sm font-bold text-[#14533c]">
            AR
          </span>
          <div>
            <p className="font-display text-sm font-bold text-[#171614]">Ananya Rao</p>
            <p className="text-[11px] text-[#6e6a61]">What she sees on your profile</p>
          </div>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider ${badgeStyles[activePreset]}`}
        >
          {activePreset.replace('_', ' ')}
        </span>
      </div>

      {/* Preset Selector */}
      <div className="mt-4">
        <p className="mb-2 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#6e6a61]">
          Try switching presets
        </p>
        <div className="grid grid-cols-3 gap-2">
          {PRESET_INFO.map((p) => {
            const isActive = activePreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`rounded-xl border px-2.5 py-2 text-left transition-all duration-150 active:scale-[0.98] ${
                  isActive
                    ? p.activeClass
                    : 'border-[#e2ddd4] bg-[#faf9f6] text-[#171614] hover:border-[#cbc4b8] hover:bg-white'
                }`}
              >
                <p className="truncate text-[11px] font-semibold sm:text-xs">{p.label}</p>
                <p
                  className={`mt-0.5 hidden text-[10px] sm:block ${
                    isActive ? 'text-white/75' : 'text-[#6e6a61]'
                  }`}
                >
                  {p.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive 8-Field Grid */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {FIELD_META.map(({ key, label, sample }) => {
          const shown = visible.includes(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggleField(key)}
              className={`group flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all duration-150 ${
                shown
                  ? 'border-[#c3ddd0] bg-[#e8f2ec]/65 text-[#114230]'
                  : 'border-[#ece8e0] bg-[#faf9f6] text-[#969187] hover:border-[#d6d0c4]'
              }`}
            >
              <div className="min-w-0">
                <p className={`text-xs font-semibold ${shown ? 'text-[#114230]' : 'text-[#6e6a61]'}`}>
                  {label}
                </p>
                <p className="truncate font-mono text-[10px] opacity-85">
                  {shown ? sample : 'Hidden'}
                </p>
              </div>
              {shown ? (
                <EyeIcon className="h-3.5 w-3.5 shrink-0 text-[#14533c]" />
              ) : (
                <EyeOffIcon className="h-3.5 w-3.5 shrink-0 text-[#b0aaa0]" />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[#ece8e0] pt-3 font-mono text-[10px] text-[#6e6a61]">
        <span>
          {visible.length}/{FIELD_META.length} optional fields visible
        </span>
        <span className="text-[#14533c]">Tap any field to customize</span>
      </div>
    </div>
  );
}

export function AnonRevealDemo() {
  const [step, setStep] = useState<'HIDDEN' | 'WAITING' | 'REVEALED'>('HIDDEN');

  function handleReveal() {
    if (step === 'HIDDEN') {
      setStep('WAITING');
      setTimeout(() => {
        setStep((curr) => (curr === 'WAITING' ? 'REVEALED' : curr));
      }, 650);
    } else {
      setStep('HIDDEN');
    }
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-[#2f363c] bg-[#1d2226] text-white shadow-[0_22px_50px_-24px_rgba(23,22,20,0.45)]">
      {/* Darkroom top bar */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#171b1f] px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          {step === 'REVEALED' ? (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[#c3ddd0]/40 bg-[#14533c] font-display text-xs font-bold text-white">
              KV
            </span>
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-[#e4e9ed]">
              <MaskIcon className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold">
              {step === 'REVEALED' ? 'Kabir Verma' : 'Stranger #04'}
            </p>
            <p className="flex items-center gap-1.5 font-mono text-[10px] text-[#9ba5ad]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  step === 'REVEALED'
                    ? 'bg-[#4fb88d]'
                    : step === 'WAITING'
                    ? 'animate-pulse bg-amber-300'
                    : 'bg-[#7d8891]'
                }`}
              />
              {step === 'REVEALED'
                ? 'Mutual reveal unlocked'
                : step === 'WAITING'
                ? 'Waiting for partner…'
                : 'Identities hidden'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReveal}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
            step === 'REVEALED'
              ? 'border border-white/15 bg-white/10 text-[#d5dce0] hover:bg-white/20'
              : step === 'WAITING'
              ? 'bg-amber-400/20 text-amber-200 border border-amber-300/30'
              : 'bg-[#14533c] text-white hover:bg-[#196649]'
          }`}
        >
          <EyeIcon className="h-3.5 w-3.5" />
          <span>{step === 'REVEALED' ? 'Replay' : step === 'WAITING' ? 'Matching…' : 'Tap Reveal'}</span>
        </button>
      </div>

      {/* Chat Thread */}
      <div className="space-y-3 p-4 sm:p-5">
        <div className="mx-auto w-fit rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[10px] text-[#9ba5ad]">
          Auto-deletes {ANON_CHAT_RETENTION_DAYS} days after chat ends
        </div>

        <div className="flex flex-col items-start">
          <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-white/10 bg-white/8 px-3.5 py-2.5 text-xs leading-relaxed text-[#e6ebef] sm:text-[13px]">
            Still stuck in the reading room prepping for circuits?
          </div>
          <span className="mt-1 px-1 font-mono text-[9px] text-[#7e8890]">
            {step === 'REVEALED' ? 'Kabir' : 'Stranger'} · 11:42 PM
          </span>
        </div>

        <div className="flex flex-col items-end">
          <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#171614] sm:text-[13px]">
            Sadly yes 😅 coffee machine just gave up too.
          </div>
          <span className="mt-1 px-1 font-mono text-[9px] text-[#7e8890]">You · 11:43 PM</span>
        </div>

        <div className="flex flex-col items-start">
          <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-white/10 bg-white/8 px-3.5 py-2.5 text-xs leading-relaxed text-[#e6ebef] sm:text-[13px]">
            Haha same! Text me at{' '}
            <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
              [number masked]
            </span>{' '}
            Wait nvm, forgot it filters numbers automatically.
          </div>
        </div>

        {step === 'REVEALED' && (
          <div className="animate-rise flex items-center gap-2.5 rounded-2xl border border-[#4fb88d]/30 bg-[#14533c]/40 px-3.5 py-2.5 text-xs text-[#d6f3e6]">
            <ShieldIcon className="h-4 w-4 shrink-0 text-[#6dd3a6]" />
            <span>
              Both tapped reveal — you&apos;re chatting with <strong>Kabir Verma</strong>.
            </span>
          </div>
        )}
      </div>

      {/* Bottom status bar */}
      <div className="flex items-center justify-between border-t border-white/10 bg-[#171b1f] px-4 py-2.5 font-mono text-[10px] text-[#9ba5ad] sm:px-5">
        <span>Text only · PII filtered</span>
        <span>Instant block &amp; report</span>
      </div>
    </div>
  );
}

export function SecretCrushDemo() {
  const [mutual, setMutual] = useState(false);

  const slots = [
    { num: '01', name: 'Meera Iyer', filled: true, matched: mutual },
    { num: '02', name: 'Rohan Desai', filled: true, matched: false },
    { num: '03', name: 'Locked pick', filled: true, matched: false },
    { num: '04', name: 'Open private slot', filled: false, matched: false },
    { num: '05', name: 'Open private slot', filled: false, matched: false },
  ];

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#efc8d2] bg-gradient-to-br from-[#fdf1f4] via-[#fff7f9] to-[#f8e1e7] p-5 shadow-[0_20px_48px_-24px_rgba(184,47,82,0.28)] sm:p-6">
      <div className="pointer-events-none absolute -top-10 -right-10 text-[#b82f52] opacity-[0.08]">
        <RoseIcon className="h-48 w-48" />
      </div>

      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#efc8d2] bg-white text-[#b82f52]">
              <RoseIcon className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-sm font-bold text-[#5e1629]">Your private vault</p>
              <p className="font-mono text-[10px] text-[#8f4c5d]">
                3/{MAX_CRUSHES} slots · {CRUSH_CHANGES_PER_DAY} edits/day max
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMutual((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider transition-all active:scale-95 ${
              mutual
                ? 'border-[#b82f52] bg-[#b82f52] text-white'
                : 'border-[#efc8d2] bg-white text-[#7d1f37] hover:bg-[#fce6ec]'
            }`}
          >
            <RoseIcon className="h-3 w-3" />
            <span>{mutual ? 'Mutual match!' : 'Simulate match'}</span>
          </button>
        </div>

        {/* 5 Slots */}
        <div className="mt-4 space-y-2">
          {slots.map((s) => (
            <div
              key={s.num}
              className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition-all duration-200 ${
                s.matched
                  ? 'border-[#b82f52]/50 bg-white shadow-[0_10px_24px_-14px_rgba(184,47,82,0.4)]'
                  : s.filled
                  ? 'border-[#efc8d2] bg-white/85'
                  : 'border-dashed border-[#eabccb] bg-white/40 text-[#b07e8d]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    s.matched ? 'text-[#b82f52]' : s.filled ? 'text-[#9d4b61]' : 'text-[#be92a0]'
                  }`}
                >
                  {s.num}
                </span>
                {s.filled ? (
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border font-display text-[10px] font-bold ${
                      s.matched
                        ? 'border-[#b82f52] bg-[#b82f52] text-white'
                        : 'border-[#efc8d2] bg-[#fce6ec] text-[#b82f52]'
                    }`}
                  >
                    {s.num === '03' ? <LockIcon className="h-3 w-3" /> : s.name.split(' ').map((w) => w[0]).join('')}
                  </span>
                ) : (
                  <RoseIcon className="h-4 w-4 opacity-50" />
                )}
                <div className="min-w-0">
                  <p
                    className={`truncate text-xs font-semibold ${
                      s.matched ? 'text-[#5e1629]' : s.filled ? 'text-[#6e2438]' : 'text-[#b07e8d]'
                    }`}
                  >
                    {s.name}
                  </p>
                  {s.matched && (
                    <p className="animate-rise font-mono text-[10px] text-[#b82f52]">
                      They picked you too ✨
                    </p>
                  )}
                </div>
              </div>

              {s.matched ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#fdf1f4] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#b82f52]">
                  <CheckIcon className="h-3 w-3" />
                  Matched
                </span>
              ) : s.filled ? (
                <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-[#9f6a79]">
                  <LockIcon className="h-3 w-3" />
                  Silent
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const FAQ_ITEMS = [
  {
    q: 'Can someone tell if I added them to my Secret Crush list?',
    a: `Never. Your ${MAX_CRUSHES} slots are stored privately and never notify the other student. The only time either person learns about a pick is when both accounts have independently added each other — and daily edits are capped at ${CRUSH_CHANGES_PER_DAY} to stop guessing games.`,
  },
  {
    q: 'If anonymous chat hides identities, how is it kept safe?',
    a: `You stay anonymous to your chat partner until you both press Reveal. Internally, sessions are linked to verified student accounts strictly for safety moderation, phone numbers and abusive words are automatically filtered, and logs auto-delete ${ANON_CHAT_RETENTION_DAYS} days after a chat ends unless under active review or legal hold.`,
  },
  {
    q: 'Who can see my phone number, bio, or social links?',
    a: 'Nobody by default. Only your display name and campus are shown initially. Every optional field — photo, branch, year, interests, bio, phone, socials, and gender — stays locked until you choose a preset or custom toggle for each individual friend. You can also opt out of search completely.',
  },
  {
    q: 'How do you verify someone is actually from my college?',
    a: `Signup requires an email address from an approved campus domain and confirming you are 18+. Every login uses a password-free 6-digit one-time code stored hashed, expiring in ${OTP_TTL_MINUTES} minutes with a maximum of ${OTP_MAX_ATTEMPTS} attempts.`,
  },
  {
    q: 'Is Mutual affiliated with my university, and can I delete my data?',
    a: `No — Mutual is an independent student project, not affiliated with any institute. You can permanently delete your account and personal data at any time from your Profile page. Urgent safety reports are prioritized for review within ${URGENT_REPORT_SLA_HOURS} hours.`,
  },
];

export function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="divide-y divide-[#e2ddd4] overflow-hidden rounded-3xl border border-[#e2ddd4] bg-white">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#faf9f6] sm:px-6 sm:py-5"
            >
              <span className="font-display text-sm font-semibold text-[#171614] sm:text-base">
                {item.q}
              </span>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-medium transition-all duration-200 ${
                  isOpen
                    ? 'rotate-45 border-[#14533c] bg-[#14533c] text-white'
                    : 'border-[#e2ddd4] bg-[#f5f3ee] text-[#4a4741]'
                }`}
                aria-hidden="true"
              >
                +
              </span>
            </button>
            {isOpen && (
              <div className="animate-rise px-5 pb-5 text-sm leading-relaxed text-[#4a4741] sm:px-6 sm:pb-6">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
